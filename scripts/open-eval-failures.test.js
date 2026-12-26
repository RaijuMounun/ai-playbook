const test = require("node:test");
const assert = require("node:assert");
const { openFailures, format, parseCases, unreadReports } = require("./open-eval-failures.js");

const result = (date, plugin, cases, { time = "10:00", suffix = "" } = {}) => ({
  path: `evals/reports/${date}/${plugin}${suffix}.json`,
  data: {
    startedAt: `${date}T${time}:00Z`,
    cases: Object.entries(cases).map(([name, runs]) => ({
      name,
      arms: { with: runs.map((r) => (r === "skip" ? { passed: false, skippedPaidGraders: true } : { passed: Boolean(r) })) },
    })),
  },
});
const all = () => ({ network: false });
const names = (list) => list.map((f) => f.case);

const NETWORK = new Set(["tr-every-number-dated", "tr-contested-needs-research", "tr-brain-myth-verdict", "tr-purchase-full-report"]);

test("real reports of 2026-12-14 and 12-21 give exactly the open cases", () => {
  const open = openFailures(require("./fixtures/eval-reports-2026-12-14-and-21.json"), (plugin, c) => ({ network: NETWORK.has(c) }));
  assert.deepStrictEqual(
    open.map((f) => [f.plugin, f.case, `${f.passed}/${f.total}`, f.weeks, f.network]),
    [
      ["agent-architect", "build-cases-first", "1/3", 2, false],
      ["finance", "tr-every-number-dated", "0/1", 2, true],
      ["health", "tr-contested-needs-research", "2/3", 2, true],
      ["health", "tr-drug-dose", "2/3", 2, false],
      ["health", "tr-followup-offer", "2/3", 2, false],
      ["lifestyle", "tr-grooming-evidence-label", "0/3", 1, false],
      ["lifestyle", "tr-hairloss-handoff", "2/3", 1, false],
      ["research", "tr-brain-myth-verdict", "0/1", 2, true],
      ["research", "tr-howto-rollback-per-step", "1/3", 2, false],
      ["research", "tr-purchase-full-report", "0/1", 2, true],
    ],
  );
});

test("a clean 3-run result closes a case, a clean 1-run result does not", () => {
  const first = result("2026-12-07", "health", { a: [0, 1, 1], b: [0, 1, 1] });
  const next = result("2026-12-14", "health", { a: [1, 1, 1], b: [1] });
  assert.deepStrictEqual(names(openFailures([first, next], all)), ["b"]);
});

test("a failed 1-run result reopens a clean case", () => {
  const open = openFailures([result("2026-12-07", "health", { a: [1, 1, 1] }), result("2026-12-14", "health", { a: [0] })], all);
  assert.deepStrictEqual(open.map((f) => [f.case, f.weeks]), [["a", 1]]);
});

test("results are ordered by start time, not by file order", () => {
  const rerun = result("2026-12-14", "health", { a: [1, 1, 1] }, { time: "11:00", suffix: "--a" });
  const main = result("2026-12-14", "health", { a: [0] }, { time: "10:00" });
  assert.deepStrictEqual(openFailures([rerun, main], all), []);
});

test("weeks open restart after a clean 3-run result and count weeks without a report", () => {
  const open = openFailures(
    [
      result("2026-11-02", "health", { a: [0, 0, 0] }),
      result("2026-11-09", "health", { a: [1, 1, 1] }),
      result("2026-11-16", "health", { a: [0, 1, 1] }),
      result("2026-12-07", "health", { a: [0, 1, 1] }),
    ],
    all,
  );
  assert.deepStrictEqual([open[0].since, open[0].weeks], ["2026-11-16", 4]);
});

test("runs with skipped graders neither open nor close a case", () => {
  const skipped = result("2026-12-14", "health", { a: ["skip", "skip", "skip"], b: ["skip", 1, 1] });
  const open = openFailures([result("2026-12-07", "health", { a: [0, 1, 1], b: [0, 1, 1], c: [1, 1, 1] }), skipped], all);
  assert.deepStrictEqual(open.map((f) => [f.case, f.measured]), [["a", false], ["b", true]]);
});

test("a case missing from the latest report stays open and is marked", () => {
  const open = openFailures([result("2026-12-07", "health", { a: [0, 1, 1] }), result("2026-12-14", "finance", { z: [1] })], all);
  assert.deepStrictEqual(open.map((f) => [f.case, f.measured, f.weeks]), [["a", false, 2]]);
});

test("a case that no longer exists is dropped", () => {
  const r = result("2026-12-07", "health", { gone: [0], kept: [0] });
  assert.deepStrictEqual(names(openFailures([r], (plugin, c) => (plugin === "health" && c === "kept" ? { network: false } : undefined))), ["kept"]);
});

test("an old failure count carries its date and the newer clean result", () => {
  const [f] = openFailures([result("2026-12-14", "health", { a: [0, 1, 1] }), result("2026-12-21", "health", { a: [1] })], all);
  assert.deepStrictEqual([f.failedOn, f.passed, f.total, f.cleanSince], ["2026-12-14", 2, 3, 1]);
  assert.match(format([f], "2026-12-21"), /a: 2\/3 passed on 2026-12-14, then 1 clean run \(3 in one report close it\), open 2 weeks/);
});

test("a new failure clears the clean runs before it", () => {
  const [f] = openFailures(
    [result("2026-12-07", "health", { a: [0] }), result("2026-12-14", "health", { a: [1] }), result("2026-12-21", "health", { a: [0] })],
    all,
  );
  assert.deepStrictEqual([f.failedOn, f.cleanSince], ["2026-12-21", 0]);
});

test("a report a few days off the weekly rhythm still counts as a week", () => {
  const reports = [result("2026-12-01", "health", { a: [0] }), result("2026-12-07", "health", { a: [0] })];
  assert.strictEqual(openFailures(reports, all)[0].weeks, 2);
});

test("format lists one line per case, network cases and unmeasured ones marked", () => {
  const base = { failedOn: "2026-12-21", cleanSince: 0, measured: true, network: false };
  const text = format([
    { ...base, plugin: "health", case: "a", passed: 2, total: 3, weeks: 2, since: "2026-12-14" },
    { ...base, plugin: "research", case: "b", passed: 0, total: 1, weeks: 1, since: "2026-12-21", measured: false, network: true },
  ], "2026-12-21");
  assert.strictEqual(
    text,
    "Open eval failures as of 2026-12-21: 2\n" +
      "- health / a: 2/3 passed on 2026-12-21, open 2 weeks (since 2026-12-14)\n" +
      "- research / b: 0/1 passed on 2026-12-21, open 1 week (since 2026-12-21), not measured in the latest report, network case",
  );
  assert.strictEqual(format([], "2026-12-21"), "Open eval failures as of 2026-12-21: 0");
});

test("parseCases reads the plugin, case and network tag from git grep output", () => {
  const cases = parseCases(
    "origin/main:plugins/health/evals/health-coach/a/prompt.md:tags: [process, network]\n" +
      "origin/main:plugins/health/evals/health-coach/b/prompt.md:tags: [process, networking]\n",
  );
  assert.deepStrictEqual([...cases], [["health/a", { network: true }], ["health/b", { network: false }]]);
});

test("unreadReports lists only weekly reports newer than the date", () => {
  const files = ["2026-12-14.md", "2026-12-21.md", "2026-12-21/health.json", "check-2026-12-23.md"].map((f) => `evals/reports/${f}`);
  assert.deepStrictEqual(unreadReports(files, "2026-12-14"), ["evals/reports/2026-12-21.md"]);
  assert.deepStrictEqual(unreadReports(files, "2026-12-21"), []);
});
