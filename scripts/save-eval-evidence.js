#!/usr/bin/env node
// Saves why eval runs failed: for each failed run in a `claude plugin eval --json` file, one Markdown
// file with the failing graders, the tool calls and the final answer, read from the run's trace.
// The run must use --keep-temp, or the traces are gone.
//
// Usage: node scripts/save-eval-evidence.js <out-dir> <result.json>...
const fs = require("node:fs");
const path = require("node:path");

const MAX_INPUT = 300;

function readTrace(file) {
  const events = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return []; // blank line, or a last line cut off by a timeout
      }
    });
  const init = events.find((e) => e.subtype === "init") ?? {};
  const calls = [];
  let lastText = "";
  for (const e of events) {
    if (e.type !== "assistant") continue;
    for (const block of e.message?.content ?? []) {
      if (block.type === "tool_use") {
        const input = JSON.stringify(block.input ?? {});
        calls.push({
          name: block.name,
          input: input.length > MAX_INPUT ? input.slice(0, MAX_INPUT) + "…" : input,
          subagent: Boolean(e.parent_tool_use_id),
        });
      } else if (block.type === "text" && !e.parent_tool_use_id) {
        lastText = block.text;
      }
    }
  }
  const end = events.findLast((e) => e.type === "result");
  return {
    model: init.model,
    version: init.claude_code_version,
    calls,
    finished: Boolean(end?.result),
    // A run stopped by its turn cap ends with a subtype such as error_max_turns and no result text.
    stopReason: end ? (end.subtype === "success" ? null : end.subtype) : "no result event",
    answer: end?.result || lastText,
  };
}

function render(title, run, maxTurns) {
  const lines = [`# ${title}`, ""];
  if (run.error) lines.push(`Run error: ${run.error}`, "");
  lines.push("## Failing graders", "");
  for (const g of run.graders ?? []) {
    if (g.passed) continue;
    const skipped = /^skipped\b/.test(g.explanation ?? "");
    lines.push(`- ${g.name}: ${skipped ? `not graded (${g.explanation})` : g.explanation}`);
  }
  lines.push("");
  if (!run.tracePath || !fs.existsSync(run.tracePath)) {
    lines.push("Trace not available (was the eval run with --keep-temp?).", "");
    return lines.join("\n");
  }
  const trace = readTrace(run.tracePath);
  if (trace.stopReason) lines.push(`Stopped early: ${trace.stopReason} (${run.turns} turns, cap ${maxTurns}).`, "");
  lines.push(`Model ${trace.model}, Claude Code ${trace.version}, ${run.turns} turns.`, "", "## Tool calls", "");
  if (!trace.calls.length) lines.push("None.");
  for (const c of trace.calls) lines.push(`${c.subagent ? "  - (subagent)" : "-"} ${c.name} ${c.input}`);
  lines.push("", trace.finished ? "## Final answer" : "## Last message (no final answer)", "", trace.answer || "(empty)", "");
  return lines.join("\n");
}

function saveEvidence(resultFile, outDir) {
  const suite = path.basename(resultFile, ".json");
  const written = [];
  for (const c of JSON.parse(fs.readFileSync(resultFile, "utf8")).cases) {
    (c.arms?.with ?? []).forEach((run, i) => {
      if (run.passed) return;
      fs.mkdirSync(outDir, { recursive: true });
      const file = path.join(outDir, `${suite}--${c.name}--run${i + 1}.md`);
      fs.writeFileSync(file, render(`${suite} / ${c.name}, run ${i + 1}`, run, c.maxTurns));
      written.push(file);
    });
  }
  return written;
}

if (require.main === module) {
  const [outDir, ...files] = process.argv.slice(2);
  if (!files.length) {
    console.error("Usage: node scripts/save-eval-evidence.js <out-dir> <result.json>...");
    process.exit(2);
  }
  const written = files.flatMap((f) => {
    try {
      return saveEvidence(f, outDir);
    } catch (e) {
      console.error(`Could not read ${f}: ${e.message}`);
      process.exitCode = 1;
      return [];
    }
  });
  console.log(`${written.length} failed runs saved to ${outDir}`);
}

module.exports = { saveEvidence, readTrace };
