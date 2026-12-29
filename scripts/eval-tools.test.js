// Tests for run-eval-cases.js and show-eval-results.js. No test starts the real CLI.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { parseArgs } = require("./run-eval-cases.js");
const { score, answers, grader, readRegexGrader } = require("./show-eval-results.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "eval tools "));
const write = (dir, name, data) => {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));
  return file;
};

// One case with one run per answer; the run passes when the answer is "good".
function resultFile(dir, answerTexts) {
  const runs = answerTexts.map((text, i) => {
    const call = { type: "assistant", message: { content: [{ type: "tool_use", name: "Skill", input: { skill: "x" } }] } };
    const trace = [call, { type: "result", subtype: "success", result: text }].map((e) => JSON.stringify(e)).join("\n");
    const passed = text === "good";
    return { passed, error: null, tracePath: write(dir, `trace${i}.jsonl`, trace), graders: [{ name: "01-ok", passed, explanation: "pattern not found" }] };
  });
  return write(dir, "health--tr-a.json", { costUsd: 0.25, partial: false, cases: [{ name: "tr-a", arms: { with: runs } }] });
}

test("score counts the runs, names the failed graders and adds the cost", () => {
  const file = resultFile(tmp(), ["good", "bad"]);
  assert.strictEqual(score([file, file]), ["tr-a: 1/2", "  run 2 01-ok: pattern not found", "tr-a: 1/2", "  run 2 01-ok: pattern not found", "Total $0.50"].join("\n"));
});

test("answers shows the tool calls and the whole answer, and says when a trace is gone", () => {
  const dir = tmp();
  const long = `bad ${"x".repeat(5000)} end`;
  const file = resultFile(dir, ["good", long, "lost"]);
  fs.renameSync(path.join(dir, "trace2.jsonl"), path.join(dir, "moved.jsonl"));
  const out = answers([file]);
  assert.match(out, /===== tr-a run 1 \(passed\)\n> Skill \{"skill":"x"\}\ngood/);
  assert.ok(out.includes(long));
  assert.match(out, /===== tr-a run 3 \(FAILED\)\n\(no trace/);
});

test("grader tries a regex on the saved answers", () => {
  const dir = tmp();
  const file = resultFile(dir, ["Bugün git", "It's BUGÜN", "yarın"]);
  const g = write(dir, "01.md", "---\ntype: regex\ntarget: last_message\npattern: '[Bb]ugün'\n---\n");
  assert.strictEqual(grader(g, [file]), "pass  tr-a run 1\nFAIL  tr-a run 2\nFAIL  tr-a run 3\n1/3");
  const flags = write(dir, "02.md", "---\r\ntype: regex\r\npattern: 'it''s bugün'\r\nflags: iu\r\n---\r\n");
  assert.match(grader(flags, [file]), /pass {2}tr-a run 2[\s\S]*1\/3$/);
});

test("grader refuses what it cannot read exactly", () => {
  const dir = tmp();
  for (const body of ["type: llm", "type: regex\npattern: \"a\"", "type: regex\npattern: 'a'\nmatch: equals", "type: regex\npattern: 'a'\ntarget: trace"]) {
    assert.throws(() => readRegexGrader(write(dir, "g.md", `---\n${body}\n---\n`)), /only regex graders/, body);
  }
});

test("grader: not_contains passes when the pattern is absent", () => {
  const passes = readRegexGrader(write(tmp(), "g.md", "---\ntype: regex\npattern: 'mg'\nmatch: not_contains\n---\n"));
  assert.deepStrictEqual([passes("500 mg"), passes("kutuya bak")], [false, true]);
});

test("arguments: names that a shell could read as something else are refused", () => {
  const ok = parseArgs(["a1", "5", "health", "tr-a", "tr-b", "--root", "."]);
  assert.deepStrictEqual({ ...ok, root: null }, { label: "a1", runs: "5", plugin: "health", cases: ["tr-a", "tr-b"], root: null });
  for (const bad of [["a", "5", "health"], ["a", "0", "health", "c"], ["a", "x", "health", "c"], ["../a", "5", "health", "c"], ["a", "5", "health", "c&d"], ["a", "5", "health", "c", "--root"], ["a", "5", "health", "c", "--verbose"], ["a", "5", "health", "c", "c"]]) {
    assert.strictEqual(parseArgs(bad), null, bad.join(" "));
  }
});

test("runs the cases with a stand-in CLI, writes DONE and never overwrites a label", () => {
  const dir = tmp(); // has spaces in its path, like many Windows folders
  for (const f of ["run-eval-cases.js", "show-eval-results.js", "save-eval-evidence.js"]) {
    fs.mkdirSync(path.join(dir, "repo", "scripts"), { recursive: true });
    fs.copyFileSync(path.join(__dirname, f), path.join(dir, "repo", "scripts", f));
  }
  write(dir, "repo/plugins/health/evals/h/tr-a/prompt.md", "allowed_tools: [WebSearch]");
  const fake = write(
    dir,
    "bin/fake.js",
    `const a = process.argv.slice(2);
const name = a[a.indexOf("--case") + 1];
console.log(a.join(" "), process.env.CLAUDE_CODE_EFFORT_LEVEL);
if (name === "tr-broken") process.exit(1);
if (name === "tr-typo") name2([]);
if (name === "tr-cut") { require("fs").writeFileSync(a[a.indexOf("--json") + 1], '{"cases": ['); process.exit(1); }
function name2(cases) { require("fs").writeFileSync(a[a.indexOf("--json") + 1], JSON.stringify({ costUsd: 0, cases })); process.exit(0); }
require("fs").writeFileSync(a[a.indexOf("--json") + 1], JSON.stringify({ costUsd: 0.1, cases: [{ name, arms: { with: [{ passed: true }] } }] }));`,
  );
  write(dir, "bin/claude.cmd", `@"${process.execPath}" "${fake}" %*\r\n`);
  const unix = write(dir, "bin/claude", `#!/bin/sh\nexec "${process.execPath}" "${fake}" "$@"\n`);
  fs.chmodSync(unix, 0o755);
  const env = { ...process.env };
  const pathKey = Object.keys(env).find((k) => k.toUpperCase() === "PATH");
  env[pathKey] = path.join(dir, "bin") + path.delimiter + env[pathKey];
  const run = () =>
    spawnSync(process.execPath, [path.join(dir, "repo", "scripts", "run-eval-cases.js"), "lab", "2", "health", "tr-a", "tr-broken", "tr-typo", "tr-cut"], { encoding: "utf8", env });

  const first = run();
  const none = (name) => `${name}: NO RESULT, see health--${name}.log\n`;
  assert.strictEqual(first.stdout, `${none("tr-broken")}${none("tr-cut")}${none("tr-typo")}tr-a: 1/1\nTotal $0.10\n`, first.stderr);
  const out = path.join(dir, "repo", "evals", "results", "lab");
  assert.strictEqual(fs.readFileSync(path.join(out, "DONE"), "utf8"), first.stdout);
  const log = fs.readFileSync(path.join(out, "health--tr-a.log"), "utf8");
  assert.match(log, /--runs 2 .*--allow-tools Write Edit WebFetch WebSearch --no-publish.* medium/);

  const second = run();
  assert.strictEqual(second.status, 2);
  assert.match(second.stderr, /choose another label/);
});

test("score names a run error and a run that stopped early", () => {
  const runs = [{ passed: false, error: "timed out", graders: [] }];
  const file = write(tmp(), "a.json", { costUsd: 3, partial: true, cases: [{ name: "tr-a", arms: { with: runs } }] });
  assert.strictEqual(score([file]), "tr-a: 0/1 (stopped early)\n  run 1 error: timed out\nTotal $3.00");
});

test("the command takes a results folder, because Windows shells don't expand *.json", () => {
  const dir = tmp();
  resultFile(dir, ["good"]);
  write(dir, "DONE", "x");
  const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, "show-eval-results.js"), ...args], { encoding: "utf8" });
  assert.strictEqual(cli("score", dir).stdout, "tr-a: 1/1\nTotal $0.25\n");
  const empty = cli("score", tmp());
  assert.strictEqual(empty.status, 2);
  assert.match(empty.stderr, /no result files/);
});

test("grader tries only the runs of its own case", () => {
  const dir = tmp();
  const file = resultFile(dir, ["good"]);
  const body = "---\ntype: regex\npattern: 'good'\n---\n";
  assert.strictEqual(grader(write(dir, "tr-a/graders/01.md", body), [file]), "pass  tr-a run 1\n1/1");
  assert.strictEqual(grader(write(dir, "tr-other/graders/01.md", body), [file]), "0/0");
});
