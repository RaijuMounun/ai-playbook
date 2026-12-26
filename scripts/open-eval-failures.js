#!/usr/bin/env node
// Lists the eval cases that are still failing, from the weekly reports on the eval-reports branch.
//
// Usage: node scripts/open-eval-failures.js [--after YYYY-MM-DD]
//   --after also lists the reports newer than that date (the ones not relayed to the user yet).
//
// A case opens when any run fails, and closes only on a clean result of CLEAN_RUNS or more runs:
// one clean run says little about a case that fails one time in three.
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const CLEAN_RUNS = 3;
const REPORTS = "evals/reports";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const reportDate = (file) => path.posix.basename(path.posix.dirname(file));
// health--tr-drug-dose.json is a rerun of one case of the health suite.
const pluginOf = (file) => path.posix.basename(file, ".json").split("--")[0];

// lookup(plugin, case) returns { network } for a case that still exists, otherwise undefined.
function openFailures(results, lookup) {
  const ordered = [...results].sort((a, b) => Date.parse(a.data.startedAt) - Date.parse(b.data.startedAt));
  const latest = ordered.map((r) => reportDate(r.path)).sort().at(-1);
  const state = new Map();
  for (const { path: file, data } of ordered) {
    const plugin = pluginOf(file);
    const date = reportDate(file);
    for (const c of data.cases) {
      const runs = (c.arms?.with ?? []).filter((r) => !r.skippedPaidGraders);
      if (!runs.length) continue;
      const key = `${plugin}/${c.name}`;
      const s = state.get(key) ?? { plugin, case: c.name, since: null, cleanSince: 0 };
      state.set(key, s);
      s.lastMeasured = date;
      const passed = runs.filter((r) => r.passed).length;
      if (passed < runs.length) {
        s.since ??= date;
        s.passed = passed;
        s.total = runs.length;
        s.failedOn = date;
        s.cleanSince = 0;
      } else if (runs.length >= CLEAN_RUNS) {
        s.since = null;
      } else {
        s.cleanSince += runs.length;
      }
    }
  }
  return [...state.values()]
    .filter((s) => s.since && lookup(s.plugin, s.case))
    .map((s) => ({
      plugin: s.plugin,
      case: s.case,
      passed: s.passed,
      total: s.total,
      failedOn: s.failedOn,
      cleanSince: s.cleanSince,
      since: s.since,
      weeks: Math.round((Date.parse(latest) - Date.parse(s.since)) / WEEK_MS) + 1,
      measured: s.lastMeasured === latest,
      network: lookup(s.plugin, s.case).network,
    }))
    .sort((a, b) => a.plugin.localeCompare(b.plugin) || a.case.localeCompare(b.case));
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function format(open, latest) {
  const lines = [`Open eval failures as of ${latest}: ${open.length}`];
  for (const f of open) {
    lines.push(
      `- ${f.plugin} / ${f.case}: ${f.passed}/${f.total} passed on ${f.failedOn}` +
        (f.cleanSince ? `, then ${plural(f.cleanSince, "clean run")} (${CLEAN_RUNS} in one report close it)` : "") +
        `, open ${plural(f.weeks, "week")} (since ${f.since})` +
        (f.measured ? "" : ", not measured in the latest report") +
        (f.network ? ", network case" : ""),
    );
  }
  return lines.join("\n");
}

// Input: `git grep "^tags:"` over the prompt files. Output: "plugin/case" -> { network }.
function parseCases(grepOutput) {
  return new Map(
    grepOutput
      .split("\n")
      .map((line) => line.match(/^origin\/main:plugins\/([^/]+)\/evals\/[^/]+\/([^/]+)\/prompt\.md:(.*)$/))
      .filter(Boolean)
      .map(([, plugin, name, tags]) => [`${plugin}/${name}`, { network: /\bnetwork\b/.test(tags) }]),
  );
}

function unreadReports(files, after) {
  return files.filter((f) => /\/\d{4}-\d{2}-\d{2}\.md$/.test(f) && path.posix.basename(f, ".md") > after);
}

function main(args) {
  const after = args[0] === "--after" ? args[1] : null;
  if (args.length && !/^\d{4}-\d{2}-\d{2}$/.test(after ?? "")) {
    console.error("Usage: node scripts/open-eval-failures.js [--after YYYY-MM-DD]");
    process.exit(2);
  }
  const git = (...a) =>
    execFileSync("git", a, { cwd: path.join(__dirname, ".."), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  git("fetch", "--quiet", "origin", "main", "eval-reports");
  const files = git("ls-tree", "-r", "--name-only", "origin/eval-reports", `${REPORTS}/`).split("\n");
  const results = files
    .filter((f) => /\/\d{4}-\d{2}-\d{2}\/[^/]+\.json$/.test(f))
    .map((f) => ({ path: f, data: JSON.parse(git("show", `origin/eval-reports:${f}`)) }));
  // The report JSON leaves out a case's tags, so they come from the prompt files on main.
  const cases = parseCases(git("grep", "-E", "^tags:", "origin/main", "--", "plugins/*/evals/*/prompt.md"));
  const latest = results.map((r) => reportDate(r.path)).sort().at(-1);
  console.log(format(openFailures(results, (plugin, name) => cases.get(`${plugin}/${name}`)), latest));
  if (after) {
    console.log(`Reports after ${after}: ${unreadReports(files, after).join(", ") || "none"}`);
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { openFailures, format, parseCases, unreadReports };
