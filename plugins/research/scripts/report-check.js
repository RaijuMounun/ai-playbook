#!/usr/bin/env node
// SubagentStop hook for research:web-researcher. It checks two things the model gets wrong by
// itself, and keeps the agent running with the exact facts so that it corrects its own report:
//
// 1. The word budget of the brief. The model can't count its own words reliably (three
//    prompt-only fixes failed, see evals/web-researcher/HISTORY.md). At most two requests.
// 2. Cited pages it never opened, when the report doesn't say so. At most one request.
//
// After that the report goes through as it is. The collector grades with the same helpers.

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { wordBudget, sourcesAreFree, budgetedText, countWords, parseTranscript } = require("./collect-research-reports.js");
const { openedIn, unmarkedSources } = require("./opened-pages.js");

const MAX_REQUESTS = { budget: 2, sources: 1 };

// True while the agent may still be sent back for this reason, and counts the request.
function mayAsk(agentId, kind) {
  const file = path.join(os.tmpdir(), `web-researcher-${kind}-${String(agentId).replace(/[^\w-]/g, "")}.txt`);
  let n = 0;
  try {
    n = parseInt(fs.readFileSync(file, "utf8"), 10) || 0;
  } catch {}
  if (n >= MAX_REQUESTS[kind]) return false;
  fs.writeFileSync(file, String(n + 1));
  return true;
}

function budgetProblem(brief, report) {
  const budget = wordBudget(brief);
  const words = countWords(budgetedText(brief, report));
  if (!budget || words <= budget) return null;
  const scope = sourcesAreFree(brief) ? " outside the Sources list" : "";
  return (
    `Your report is ${words} words${scope}; the brief allows at most ${budget}. Cut about ${words - Math.floor(budget * 0.95)} words. ` +
    `Cut the weakest or least decision-relevant findings first, then shorten the remaining bullets. ` +
    `Keep every source you still cite.`
  );
}

function sourcesProblem(transcript, report) {
  let urls;
  try {
    urls = unmarkedSources(report, openedIn(transcript));
  } catch (err) {
    process.stderr.write(`report-check: ${err.message}\n`); // the word budget is still checked
    return null;
  }
  if (!urls.length) return null;
  return (
    `You never opened these cited pages, and the report doesn't say so:\n${urls.map((u) => `- ${u}`).join("\n")}\n` +
    `If a claim that matters rests on one, open it now, or use another source that opens ` +
    `(not Reddit, and no way around a site that refused). ` +
    `If you read the page at another address, cite that address. ` +
    `Otherwise write "snippet" after its link, in Findings and in Sources.`
  );
}

function decide(input) {
  if (!input.agent_transcript_path || !fs.existsSync(input.agent_transcript_path)) return null;
  const run = parseTranscript(input.agent_transcript_path);
  // The report may be handed back by a tool call, and the last message is then only a closing line.
  const last = input.last_assistant_message || "";
  const closingLine = run.handedBack && countWords(last) * 2 < countWords(run.report);
  const report = closingLine ? run.report : last || run.report;
  const problems = [
    ["sources", sourcesProblem(input.agent_transcript_path, report)],
    ["budget", budgetProblem(run.brief, report)],
  ].filter(([kind, text]) => text && mayAsk(input.agent_id, kind));
  if (!problems.length) return null;
  return { decision: "block", reason: `${problems.map(([, text]) => text).join("\n\n")}\n\nReturn the whole report again, same sections.` };
}

let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  try {
    const result = decide(JSON.parse(raw));
    if (result) process.stdout.write(JSON.stringify(result));
  } catch (err) {
    // Never trap the agent because of a bug here.
    process.stderr.write(`report-check: ${err.message}\n`);
  }
  process.exit(0);
});
