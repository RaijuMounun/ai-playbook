const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { save, interimReport, hitLimit, MARKER } = require("./save-weekly-results.js");

const DATE = "2027-01-04";
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" });

function result(name, score, extra = {}) {
  const passed = score === 1;
  return {
    costUsd: 1.5,
    durationSeconds: 600,
    partial: false,
    aggregates: { casesPassed: passed ? 1 : 0, casesTotal: 1 },
    cases: [{ name, aggregates: { score }, arms: { with: [{ passed, turns: 1, graders: [{ name: "01", passed, explanation: "why" }] }] } }],
    ...extra,
  };
}

// A bare origin and a clone of it, as in the cloud run.
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "weekly-test-"));
  const origin = path.join(dir, "origin.git");
  const repo = path.join(dir, "repo");
  git(dir, "init", "--quiet", "--bare", "-b", "main", origin);
  git(dir, "clone", "--quiet", origin, repo);
  git(repo, "config", "user.name", "Test");
  git(repo, "config", "user.email", "test@example.com");
  git(repo, "checkout", "--quiet", "-B", "main");
  fs.writeFileSync(path.join(repo, "README.md"), "x\n");
  git(repo, "add", ".");
  git(repo, "commit", "--quiet", "-m", "start");
  git(repo, "push", "--quiet", "origin", "main");
  const write = (name, data) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));
    return file;
  };
  const call = (files, worktree = path.join(dir, "wt")) => save({ repo, worktree, date: DATE, sha: "abc1234", files, retryMs: 1 });
  const pushed = (file) => git(origin, "show", `eval-reports:evals/reports/${file}`);
  return { dir, origin, repo, write, call, pushed };
}

test("creates the branch and pushes the results, the evidence and an interim report", () => {
  const s = setup();
  assert.deepStrictEqual(s.call([s.write("health.json", result("tr-a", 0.5))]), { skipped: [], limited: false, pushed: true });
  assert.strictEqual(JSON.parse(s.pushed(`${DATE}/health.json`)).costUsd, 1.5);
  assert.match(s.pushed(`${DATE}/failures/health--tr-a--run1.md`), /why/);
  const md = s.pushed(`${DATE}.md`);
  assert.match(md, /Run on `main` at `abc1234`/);
  assert.match(md, /\| health \| 0\/1 \| \$1\.50 \| 10 \| no \|/);
  assert.match(md, /- health \/ tr-a: 0\.50/);
});

test("a later call adds to the report, and the main checkout stays on main", () => {
  const s = setup();
  const health = s.write("health.json", result("tr-a", 1));
  s.call([health]);
  s.call([health, s.write("finance.json", result("tr-b", 1, { partial: true }))]);
  const md = s.pushed(`${DATE}.md`);
  assert.match(md, /\| health \| 1\/1/);
  assert.match(md, /\| finance \| 1\/1 .* yes \|/);
  assert.match(md, /None\./);
  assert.strictEqual(git(s.repo, "branch", "--show-current").trim(), "main");
  assert.strictEqual(git(s.repo, "status", "--porcelain").trim(), "");
});

test("keeps older reports when the branch already exists on the remote", () => {
  const s = setup();
  git(s.repo, "checkout", "--quiet", "-b", "eval-reports");
  fs.mkdirSync(path.join(s.repo, "evals", "reports"), { recursive: true });
  fs.writeFileSync(path.join(s.repo, "evals", "reports", "2026-12-21.md"), "old\n");
  git(s.repo, "add", ".");
  git(s.repo, "commit", "--quiet", "-m", "old report");
  git(s.repo, "push", "--quiet", "origin", "eval-reports");
  git(s.repo, "checkout", "--quiet", "main");
  git(s.repo, "branch", "--quiet", "-D", "eval-reports");
  git(s.repo, "update-ref", "-d", "refs/remotes/origin/eval-reports");
  s.call([s.write("health.json", result("tr-a", 1))]);
  assert.strictEqual(s.pushed("2026-12-21.md"), "old\n");
  assert.match(s.pushed(`${DATE}.md`), /health/);
});

test("a missing or cut-off result is named and does not stop the others", () => {
  const s = setup();
  const { skipped } = s.call([path.join(s.dir, "none.json"), s.write("cut.json", '{"cases": ['), s.write("health.json", result("tr-a", 1))]);
  assert.strictEqual(skipped.length, 2);
  assert.match(skipped[0], /none\.json/);
  assert.match(skipped[1], /cut\.json/);
  assert.match(s.pushed(`${DATE}.md`), /\| health \|/);
});

test("does not overwrite the final report", () => {
  const s = setup();
  const health = s.write("health.json", result("tr-a", 1));
  s.call([health]);
  fs.writeFileSync(path.join(s.dir, "wt", "evals", "reports", `${DATE}.md`), "# Final\n");
  s.call([health]);
  assert.strictEqual(s.pushed(`${DATE}.md`), "# Final\n");
});

test("the next call pushes a commit whose push failed", () => {
  const s = setup();
  const health = s.write("health.json", result("tr-a", 1));
  git(s.repo, "remote", "set-url", "--push", "origin", path.join(s.dir, "gone.git"));
  assert.strictEqual(s.call([health]).pushed, false);
  git(s.repo, "remote", "set-url", "--push", "origin", s.origin);
  s.call([health]);
  assert.match(s.pushed(`${DATE}.md`), /health/);
});

test("the interim report carries the marker", () => {
  assert.ok(interimReport(DATE, "abc1234", []).includes(MARKER));
});

test("leaves out the cases that the usage limit stopped, and says so", () => {
  const s = setup();
  const trace = s.write("trace.jsonl", `${JSON.stringify({ type: "result", result: "You've hit your 5-hour limit · resets 3pm (UTC)" })}\n`);
  const data = result("tr-good", 1);
  const byAnswer = result("tr-limit", 0).cases[0];
  byAnswer.arms.with[0].tracePath = trace;
  const byError = result("tr-error", 0).cases[0];
  byError.arms.with[0].error = "You've hit your weekly limit";
  data.cases.push(byAnswer, byError, result("tr-real", 0).cases[0]);

  assert.strictEqual(s.call([s.write("health.json", data)]).limited, true);

  const saved = JSON.parse(s.pushed(`${DATE}/health.json`));
  assert.deepStrictEqual(saved.cases.map((c) => c.name), ["tr-good", "tr-real"]);
  assert.match(s.pushed(`${DATE}.md`), /\| health \| 1\/2 .* yes \|/);
});

test("a plugin stopped before any case finished gets no row", () => {
  const s = setup();
  s.call([s.write("health.json", result("tr-a", 1))]);
  const data = result("tr-b", 0);
  data.cases[0].arms.with[0].error = "You've hit your 5-hour limit";
  assert.strictEqual(s.call([s.write("finance.json", data)]).limited, true);
  assert.doesNotMatch(s.pushed(`${DATE}.md`), /finance/);
});

test("recognises every form of the usage limit message", () => {
  const limits = ["You've hit your limit · resets 3pm (UTC)", "You've hit your monthly spend limit", "You’ve hit your 5-hour limit"];
  for (const message of limits) {
    assert.strictEqual(hitLimit({ passed: false, error: message }), true, message);
  }
  assert.strictEqual(hitLimit({ passed: false, error: "timed out" }), false);
});

test("a limit that stops the judge is not a failure of the case", () => {
  const judge = (explanation) => ({ passed: false, error: null, graders: [{ name: "02", passed: false, explanation }] });
  assert.strictEqual(hitLimit(judge("grader threw: judge call failed: You've hit your 5-hour limit")), true);
  assert.strictEqual(hitLimit(judge("judge votes: FAIL FAIL PASS")), false);
});

test("the command exits with 3 at the usage limit, also when the push fails", () => {
  const s = setup();
  const scripts = path.join(s.repo, "scripts");
  fs.mkdirSync(scripts);
  for (const f of ["save-weekly-results.js", "save-eval-evidence.js"]) fs.copyFileSync(path.join(__dirname, f), path.join(scripts, f));
  const tmp = path.join(s.dir, "tmp");
  fs.mkdirSync(tmp);
  const cli = (file) =>
    spawnSync(process.execPath, [path.join(scripts, "save-weekly-results.js"), DATE, "abc1234", file], {
      encoding: "utf8",
      env: { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp, SAVE_RETRY_MS: "1" },
    }).status;
  const data = result("tr-b", 0);
  data.cases[0].arms.with[0].error = "You've hit your 5-hour limit";
  const limited = s.write("finance.json", data);

  assert.strictEqual(cli(s.write("health.json", result("tr-a", 1))), 0);
  assert.strictEqual(cli(path.join(s.dir, "none.json")), 1);
  assert.strictEqual(cli(limited), 3);
  git(s.repo, "remote", "set-url", "--push", "origin", path.join(s.dir, "gone.git"));
  assert.strictEqual(cli(limited), 3);
  assert.strictEqual(cli(s.write("health.json", result("tr-a", 1))), 1);
});
