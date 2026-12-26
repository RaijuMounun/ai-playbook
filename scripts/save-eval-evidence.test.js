const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { saveEvidence, readTrace } = require("./save-eval-evidence.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "evidence-test-"));
const jsonl = (...events) => events.map((e) => JSON.stringify(e)).join("\n") + "\n";
const init = { type: "system", subtype: "init", model: "claude-sonnet-5-5", claude_code_version: "2.1.353" };
const call = (name, input, parent = null) => ({
  type: "assistant",
  parent_tool_use_id: parent,
  message: { content: [{ type: "tool_use", name, input }] },
});
const text = (t, parent = null) => ({
  type: "assistant",
  parent_tool_use_id: parent,
  message: { content: [{ type: "text", text: t }] },
});

function resultFile(dir, runs, caseName = "tr-case") {
  const file = path.join(dir, "health.json");
  fs.writeFileSync(file, JSON.stringify({ cases: [{ name: caseName, arms: { with: runs } }] }));
  return file;
}

test("writes the answer, tool calls and grader reasons of a failed run", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, call("Skill", { skill: "health:health-coach" }), call("WebFetch", { url: "https://a.example" }, "agent-1"), { type: "result", result: "Final answer" }));
  const run = { passed: false, turns: 3, tracePath: trace, graders: [{ name: "01-ok", passed: true, explanation: "fine" }, { name: "02-bad", passed: false, explanation: "pattern not found" }] };
  const out = path.join(dir, "out");

  const written = saveEvidence(resultFile(dir, [run]), out);

  assert.deepStrictEqual(written, [path.join(out, "health--tr-case--run1.md")]);
  const md = fs.readFileSync(written[0], "utf8");
  assert.match(md, /claude-sonnet-5-5/);
  assert.match(md, /2\.1\.353/);
  assert.match(md, /02-bad: pattern not found/);
  assert.doesNotMatch(md, /01-ok/);
  assert.match(md, /^- Skill .*health-coach/m);
  assert.match(md, /^ {2}- \(subagent\) WebFetch .*a\.example/m);
  assert.match(md, /Final answer/);
});

test("skips passed runs and keeps the original run number", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, { type: "result", result: "x" }));
  const run = (passed) => ({ passed, tracePath: trace, graders: [] });
  const written = saveEvidence(resultFile(dir, [run(true), run(false), run(true)]), path.join(dir, "out"));
  assert.deepStrictEqual(written.map((f) => path.basename(f)), ["health--tr-case--run2.md"]);
});

test("creates no folder when nothing failed", () => {
  const dir = tmp();
  const out = path.join(dir, "out");
  assert.deepStrictEqual(saveEvidence(resultFile(dir, [{ passed: true, graders: [] }]), out), []);
  assert.strictEqual(fs.existsSync(out), false);
});

test("says so when the trace is gone instead of failing", () => {
  const dir = tmp();
  const run = { passed: false, tracePath: path.join(dir, "missing.jsonl"), graders: [{ name: "g", passed: false, explanation: "why" }] };
  const [file] = saveEvidence(resultFile(dir, [run]), path.join(dir, "out"));
  const md = fs.readFileSync(file, "utf8");
  assert.match(md, /Trace not available/);
  assert.match(md, /g: why/);
});

test("reports a run error", () => {
  const dir = tmp();
  const [file] = saveEvidence(resultFile(dir, [{ passed: false, error: "timed out", graders: [] }]), path.join(dir, "out"));
  assert.match(fs.readFileSync(file, "utf8"), /timed out/);
});

test("a run without a result event falls back to the last main-thread text", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, text("first"), text("last words"), text("subagent words", "agent-1")));
  assert.strictEqual(readTrace(trace).answer, "last words");
});

test("a cut-off last line does not lose the rest of the trace", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, call("Read", { file_path: "a.md" })) + '{"type":"assist');
  assert.strictEqual(readTrace(trace).calls.length, 1);
});

test("long tool inputs are cut to 300 characters", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, call("Write", { content: "x".repeat(5000) })));
  const [c] = readTrace(trace).calls;
  assert.strictEqual(c.input.length, 301);
  assert.ok(c.input.endsWith("…"));
});

test("names the stop reason when a run hit its turn cap", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, text("Let me write the files now."), { type: "result", subtype: "error_max_turns" }));
  const file = path.join(dir, "health.json");
  fs.writeFileSync(file, JSON.stringify({ cases: [{ name: "c", maxTurns: 6, arms: { with: [{ passed: false, turns: 7, tracePath: trace, graders: [] }] } }] }));
  const md = fs.readFileSync(saveEvidence(file, path.join(dir, "out"))[0], "utf8");
  assert.match(md, /Stopped early: error_max_turns \(7 turns, cap 6\)/);
  assert.match(md, /## Last message \(no final answer\)\n\nLet me write/);
  assert.doesNotMatch(md, /## Final answer/);
});

test("the result event wins over the last text", () => {
  const dir = tmp();
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, jsonl(init, text("draft"), { type: "result", subtype: "success", result: "final" }));
  assert.strictEqual(readTrace(trace).answer, "final");
});

test("a skipped grader is not listed as failing", () => {
  const dir = tmp();
  const run = { passed: false, skippedPaidGraders: true, graders: [{ name: "judge", passed: false, explanation: "skipped: cost ceiling" }, { name: "regex", passed: false, explanation: "not found" }] };
  const md = fs.readFileSync(saveEvidence(resultFile(dir, [run]), path.join(dir, "out"))[0], "utf8");
  assert.match(md, /^- judge: not graded \(skipped: cost ceiling\)$/m);
  assert.match(md, /^- regex: not found$/m);
});

const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, "save-eval-evidence.js"), ...args], { encoding: "utf8" });

test("command line: an unreadable result file does not stop the others, and the exit code says so", () => {
  const dir = tmp();
  const bad = path.join(dir, "bad.json");
  fs.writeFileSync(bad, '{"cases": [');
  const good = resultFile(dir, [{ passed: false, graders: [] }]);
  const out = path.join(dir, "out");
  const r = cli(out, bad, good);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /bad\.json/);
  assert.match(r.stdout, /1 failed runs saved/);
  assert.deepStrictEqual(fs.readdirSync(out), ["health--tr-case--run1.md"]);
});

test("command line: exit 0 on success, 2 without result files", () => {
  const dir = tmp();
  assert.strictEqual(cli(path.join(dir, "out"), resultFile(dir, [{ passed: true, graders: [] }])).status, 0);
  assert.strictEqual(cli(path.join(dir, "out")).status, 2);
});
