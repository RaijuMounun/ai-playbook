#!/usr/bin/env node
// Saves the weekly eval results that exist so far to the eval-reports branch and pushes them.
// The weekly run calls it in the shell after every plugin, so a usage limit, which also stops
// the model that writes the final report, cannot lose the plugins that finished.
//
// Usage: node scripts/save-weekly-results.js <YYYY-MM-DD> <short sha of the measured commit> <result.json>...
//
// Cases that ran into the usage limit are left out: their failures say nothing about the skill.
// Exit code 3 means that this happened, so the run should stop.
//
// It works in its own worktree: the checkout that the evals read stays on main.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { saveEvidence, readTrace } = require("./save-eval-evidence.js");

const BRANCH = "eval-reports";
const MARKER = "Interim report: written by scripts/save-weekly-results.js, no analysis yet.";

const LIMIT = /You['’]ve hit your (?:[\w'’-]+ )*?(?:limit|budget)/i;

function hitLimit(run) {
  if (run.passed) return false;
  if (LIMIT.test(run.error ?? "")) return true;
  // The limit can also stop the judge after the run itself finished.
  if ((run.graders ?? []).some((g) => /^grader threw:/.test(g.explanation ?? "") && LIMIT.test(g.explanation))) return true;
  return Boolean(run.tracePath) && fs.existsSync(run.tracePath) && LIMIT.test(readTrace(run.tracePath).answer);
}

function withoutLimited(data) {
  const cases = data.cases.filter((c) => !(c.arms?.with ?? []).some(hitLimit));
  if (cases.length === data.cases.length) return data;
  const casesPassed = cases.filter((c) => c.aggregates.score === 1).length;
  return { ...data, partial: true, cases, aggregates: { casesTotal: cases.length, casesPassed } };
}

function interimReport(date, sha, results) {
  const lines = [
    `# Weekly eval report ${date}`,
    "",
    `Run on \`main\` at \`${sha}\``,
    "",
    MARKER,
    "",
    "| Result file | Passed | Cost | Minutes | Stopped early |",
    "| :- | :- | :- | :- | :- |",
  ];
  for (const { name, data } of results) {
    const { casesPassed, casesTotal } = data.aggregates;
    lines.push(
      `| ${name} | ${casesPassed}/${casesTotal} | $${data.costUsd.toFixed(2)} | ${Math.round(data.durationSeconds / 60)} | ${data.partial ? "yes" : "no"} |`,
    );
  }
  const failing = results.flatMap(({ name, data }) =>
    data.cases.filter((c) => c.aggregates.score < 1).map((c) => `- ${name} / ${c.name}: ${c.aggregates.score.toFixed(2)}`),
  );
  lines.push("", "## Cases below 1.0", "", ...(failing.length ? failing : ["None."]), "");
  return lines.join("\n");
}

function openWorktree(git, dir) {
  if (fs.existsSync(path.join(dir, ".git"))) return;
  git("worktree", "prune");
  const exists = git("ls-remote", "--heads", "origin", BRANCH).trim() !== "";
  if (exists) git("fetch", "--quiet", "origin", `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`);
  git("worktree", "add", "--quiet", "-B", BRANCH, dir, exists ? `origin/${BRANCH}` : "HEAD");
}

// The last call has no later one to push for it, so a failed push is tried again here.
function push(git, retryMs) {
  for (let attempt = 1; ; attempt++) {
    try {
      git("push", "--quiet", "-u", "origin", BRANCH);
      return true;
    } catch {
      if (attempt === 3) return false;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, retryMs * attempt);
    }
  }
}

function save({ repo, worktree, date, sha, files, retryMs = 5000 }) {
  const run = (cwd) => (...a) => execFileSync("git", a, { cwd, encoding: "utf8" });
  openWorktree(run(repo), worktree);
  const reports = path.join(worktree, "evals", "reports");
  const dayDir = path.join(reports, date);
  fs.mkdirSync(dayDir, { recursive: true });

  const skipped = [];
  let limited = false;
  for (const file of files) {
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      const kept = withoutLimited(data);
      if (kept !== data) limited = true;
      if (!kept.cases.length) continue;
      const target = path.join(dayDir, path.basename(file));
      fs.writeFileSync(target, `${JSON.stringify(kept, null, 1)}\n`);
      saveEvidence(target, path.join(dayDir, "failures"));
    } catch (e) {
      skipped.push(`${file}: ${e.message}`); // a plugin that never started leaves no file or half a file
    }
  }

  const report = path.join(reports, `${date}.md`);
  if (!fs.existsSync(report) || fs.readFileSync(report, "utf8").includes(MARKER)) {
    const results = fs
      .readdirSync(dayDir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => ({ name: path.basename(f, ".json"), data: JSON.parse(fs.readFileSync(path.join(dayDir, f), "utf8")) }));
    fs.writeFileSync(report, interimReport(date, sha, results));
  }

  const git = run(worktree);
  git("add", "evals/reports");
  if (git("status", "--porcelain", "evals/reports").trim()) git("commit", "--quiet", "-m", `Interim eval results ${date}`);
  const pushed = push(git, retryMs); // also sends a commit whose push failed last time
  return { skipped, limited, pushed };
}

if (require.main === module) {
  const [date, sha, ...files] = process.argv.slice(2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !sha || !files.length) {
    console.error("Usage: node scripts/save-weekly-results.js <YYYY-MM-DD> <short sha> <result.json>...");
    process.exit(2);
  }
  const worktree = path.join(os.tmpdir(), "eval-reports");
  const retryMs = Number(process.env.SAVE_RETRY_MS) || undefined;
  const { skipped, limited, pushed } = save({ repo: path.join(__dirname, ".."), worktree, date, sha, files, retryMs });
  for (const s of skipped) console.error(`Not saved: ${s}`);
  if (skipped.length || !pushed) process.exitCode = 1;
  if (limited) {
    console.error("The usage limit was reached: the cases it stopped were left out.");
    process.exitCode = 3;
  }
  console.log(`Results ${pushed ? "pushed" : "committed but NOT pushed"} to ${BRANCH}; worktree: ${worktree}`);
}

module.exports = { save, interimReport, hitLimit, MARKER };
