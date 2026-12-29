#!/usr/bin/env node
// Reads the results of `claude plugin eval --json`. See evals/README.md.
//
// Usage:
//   node scripts/show-eval-results.js score <results>...
//       passed runs per case, every failed grader with its reason, and the total cost
//   node scripts/show-eval-results.js answers <results>...
//       the tool calls and the full final answer of every run
//   node scripts/show-eval-results.js grader <grader.md> <results>...
//       tries a regex grader on the saved final answers of its case, without a paid run
// <results> is a result file or a folder of them, such as evals/results/<label>.
const fs = require("node:fs");
const path = require("node:path");
const { readTrace } = require("./save-eval-evidence.js");

// Folders are read here because PowerShell and cmd pass *.json on as it is.
function resultFiles(args) {
  const files = args.flatMap((a) =>
    fs.statSync(a).isDirectory() ? fs.readdirSync(a).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(a, f)) : [a],
  );
  if (!files.length) {
    console.error(`${args.join(", ")}: no result files (*.json) there`);
    process.exit(2);
  }
  return files;
}

function runsOf(file) {
  return JSON.parse(fs.readFileSync(file, "utf8")).cases.flatMap((c) =>
    (c.arms?.with ?? []).map((run, i) => ({ name: c.name, label: `${c.name} run ${i + 1}`, run })),
  );
}

function score(files) {
  let cost = 0;
  const lines = [];
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    cost += data.costUsd;
    for (const c of data.cases) {
      const runs = c.arms?.with ?? [];
      lines.push(`${c.name}: ${runs.filter((r) => r.passed).length}/${runs.length}${data.partial ? " (stopped early)" : ""}`);
      runs.forEach((r, i) => {
        if (r.error) lines.push(`  run ${i + 1} error: ${r.error}`);
        for (const g of r.graders ?? []) if (!g.passed) lines.push(`  run ${i + 1} ${g.name}: ${g.explanation}`);
      });
    }
  }
  return [...lines, `Total $${cost.toFixed(2)}`].join("\n");
}

function traceOf(run) {
  return run.tracePath && fs.existsSync(run.tracePath) ? readTrace(run.tracePath) : null;
}

function answers(files) {
  return files
    .flatMap(runsOf)
    .map(({ label, run }) => {
      const trace = traceOf(run);
      const calls = (trace?.calls ?? []).map((c) => `> ${c.name} ${c.input}`);
      const answer = trace ? trace.answer : "(no trace: run with --keep-temp, or the temp folder is gone)";
      return [`===== ${label} (${run.passed ? "passed" : "FAILED"})`, ...calls, answer].join("\n");
    })
    .join("\n\n");
}

// Reads only what this repo's regex graders use, and refuses the rest rather than guess.
function readRegexGrader(file) {
  const text = fs.readFileSync(file, "utf8");
  const field = (name) => text.match(new RegExp(`^${name}:[ \\t]*(.*?)[ \\t]*\\r?$`, "m"))?.[1];
  const quoted = field("pattern")?.match(/^'(.*)'$/);
  const match = field("match") ?? "contains";
  const supported =
    field("type") === "regex" && quoted && ["contains", "not_contains"].includes(match) && (field("target") ?? "last_message") === "last_message";
  if (!supported) throw new Error(`${file}: only regex graders on last_message with a single-quoted pattern, match contains or not_contains`);
  const pattern = new RegExp(quoted[1].replaceAll("''", "'"), field("flags")?.replace(/^['"]|['"]$/g, "") ?? "");
  return (text) => (text.search(pattern) !== -1) === (match === "contains");
}

function grader(graderFile, files) {
  const passes = readRegexGrader(graderFile);
  let passed = 0;
  let checked = 0;
  const folder = path.dirname(path.resolve(graderFile)); // .../<case>/graders
  const ownCase = path.basename(folder) === "graders" ? path.basename(path.dirname(folder)) : null;
  const runs = files.flatMap(runsOf).filter(({ name }) => !ownCase || name === ownCase);
  const lines = runs.map(({ label, run }) => {
    const trace = traceOf(run);
    if (!trace) return `no trace  ${label}`;
    checked += 1;
    const ok = passes(trace.answer);
    if (ok) passed += 1;
    return `${ok ? "pass" : "FAIL"}  ${label}`;
  });
  return [...lines, `${passed}/${checked}`].join("\n");
}

if (require.main === module) {
  const [command, ...rest] = process.argv.slice(2);
  const commands = { score: () => score(resultFiles(rest)), answers: () => answers(resultFiles(rest)), grader: () => grader(rest[0], resultFiles(rest.slice(1))) };
  if (!Object.hasOwn(commands, command ?? "") || rest.length < (command === "grader" ? 2 : 1)) {
    console.error("Usage: node scripts/show-eval-results.js score|answers <file or folder>... | grader <grader.md> <file or folder>...");
    process.exit(2);
  }
  console.log(commands[command]());
}

module.exports = { score, answers, grader, readRegexGrader };
