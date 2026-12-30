// Which pages did a web-researcher run really open, and does its report say so for the others?
// Used by report-check.js (the hook) and collect-research-reports.js.

"use strict";

const fs = require("fs");

const URL = /https?:\/\/[^\s)<>\]"'`|\\]+/g;
const FAILED = /^\s*(?:The server returned HTTP|REDIRECT DETECTED)/;
// A bot check, a cookie notice or an error page in place of the page. Only a short answer can be one.
const WALL = /captcha|browser (?:verification|check)|checking your browser|cookies must be enabled|enable (?:\S+ )?cookies|security check|page not found|40[134] (?:forbidden|unauthorized|not found)|access denied|just a moment/i;
const WALL_LENGTH = 1000;
const FETCHES = /\b(?:curl|wget|iwr|Invoke-WebRequest|Invoke-RestMethod|urllib|requests|fetch|git clone|gh)\b/;
const REPO = /[\w.-]+\/[\w.-]+/;

// The same page under its usual addresses: raw and rendered, abstract and PDF, old and new PMC.
function normalize(url) {
  return url
    .replace(/[)<>\]"'`|\\].*$/, "") // where URL stops reading an address in a text
    .replace(/[.,;:]+$/, "")
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/#.*$/, "")
    .replace(/[?&]utm_[^&]*/g, "")
    .toLowerCase()
    .replace(/\/(?:index\.html?)?$/, "")
    .replace(/\.(?:md|git)$/, "")
    .replace(/^raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/(?:refs\/heads\/)?/, "github.com/$1/blob/")
    .replace(/^api\.github\.com\/repos\//, "github.com/")
    .replace(/^(?:export\.)?arxiv\.org\/(?:abs|pdf|html)\/(\d+\.\d+).*$/, "arxiv.org/$1")
    .replace(/^ncbi\.nlm\.nih\.gov\/pmc\//, "pmc.ncbi.nlm.nih.gov/")
    .replace(/^(?:ncbi\.nlm\.nih\.gov\/pubmed|europepmc\.org\/(?:article|abstract)\/med)\//, "pubmed.ncbi.nlm.nih.gov/");
}

const textOf = (content) => (typeof content === "string" ? content : (content ?? []).map((c) => c.text ?? "").join("\n"));
const isWall = (text) => text.length < WALL_LENGTH && WALL.test(text);

// The public APIs give the abstract of a paper; a report cites the paper's usual address.
function papersFromApi(url, text) {
  if (!/ebi\.ac\.uk\/europepmc\/webservices\/|eutils\.ncbi\.nlm\.nih\.gov\//i.test(url)) return [];
  const all = `${decodeURIComponent(url.replace(/%(?![\da-f]{2})/gi, "%25"))}\n${text}`;
  return [
    ...[...all.matchAll(/\b\d{6,8}\b/g)].map((m) => `pubmed.ncbi.nlm.nih.gov/${m[0]}`),
    ...[...all.matchAll(/\bPMC\d+\b/gi)].map((m) => `pmc.ncbi.nlm.nih.gov/articles/${m[0].toLowerCase()}`),
    ...[...all.matchAll(/\b10\.\d{4,9}\/[^\s"'<>)\],;*]+/g)].map((m) => normalize(`https://doi.org/${m[0]}`)),
  ];
}

// "https://a.org/p/$i.html" in a loop: the page counts when the command holds the missing part.
function matchesLoop({ url, command }, page) {
  const parts = normalize(url.replace(/\$(?:\{\w+\}|\w+)/g, "\u0000")).split("\u0000");
  const found = page.match(new RegExp(`^${parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`));
  return Boolean(found) && found.slice(1).every((part) => command.includes(part));
}

// Returns a function that says whether an address was opened in the run of this transcript.
function openedIn(file) {
  const calls = new Map();
  const pages = new Set();
  const repos = new Set(); // read through GitHub's API, so any page of the repository counts
  const loops = [];
  const redirects = new Map();

  const add = (url, text) => {
    const page = normalize(url);
    pages.add(page);
    papersFromApi(url, text).forEach((p) => pages.add(p));
    const readme = page.match(/^(github\.com\/[^/]+\/[^/]+)\/blob\/[^/]+\/readme$/);
    if (readme) pages.add(readme[1]);
    const repo = url.match(/^https?:\/\/api\.github\.com\/repos\/([^/$]+\/[^/?#$]+)/i);
    if (repo) repos.add(repo[1].toLowerCase());
  };

  const readFetch = (url, text) => {
    const target = text.startsWith("REDIRECT") && (text.match(URL) ?? []).find((u) => normalize(u) !== normalize(url));
    if (target) redirects.set(normalize(url), normalize(target));
    else if (!FAILED.test(text) && !isWall(text)) add(url, text);
  };

  const readBash = (command, text, failed) => {
    if (!FETCHES.test(command)) return;
    const urls = command.match(URL) ?? [];
    // One failed command of several fails the whole call, although the others printed their pages.
    if (failed && (urls.length < 2 || text.length < WALL_LENGTH)) return;
    if (urls.length === 1 && isWall(text)) return;
    for (const url of urls) {
      if (url.includes("$")) loops.push({ url, command: command.toLowerCase() });
      else add(url, text);
    }
    if (/\bgh\s/.test(command)) {
      for (const m of command.matchAll(/(?:\brepos\/|\s(?:-R|--repo)[ =]|\bgh repo view )([\w.-]+\/[\w.-]+)/g)) repos.add(m[1].toLowerCase());
    }
    if (/\brepos\/["']?\$/.test(command)) {
      for (const word of command.split(/[\s"';()]+/)) if (word.match(REPO)?.[0] === word) repos.add(word.toLowerCase());
    }
  };

  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    let content;
    try {
      content = JSON.parse(line).message.content;
    } catch {
      continue;
    }
    if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c.type === "tool_use") calls.set(c.id, c);
      if (c.type !== "tool_result") continue;
      const call = calls.get(c.tool_use_id);
      const text = textOf(c.content);
      if (call?.name === "WebFetch" && call.input?.url && !c.is_error) readFetch(call.input.url, text);
      if (call?.name === "Bash") readBash(String(call.input?.command ?? ""), text, Boolean(c.is_error));
    }
  }

  return (url) => {
    const page = normalize(url);
    const repo = page.match(/^github\.com\/([^/]+\/[^/?]+)/)?.[1];
    return pages.has(page) || pages.has(redirects.get(page)) || repos.has(repo) || loops.some((l) => matchesLoop(l, page));
  };
}

// A mark is a word of its own between separators: ", snippet)", "| snippet |", "Tier 1. `snippet`."
const mark = (word) => new RegExp(`(?:^|[,;:.|(\\-–—)\\]]\\s*|^\\s*)[*\`]*(?:${word})[*\`]*\\s*(?:$|[,;:.|)\\-–—]|only\\b)`, "i");
const SNIPPET = mark("snippet");
const READ = mark("opened|abstract");
const SAID = /\b(?:could|did)(?: not|n[’']t) open\b/i;

// Cited addresses that were never opened although the report doesn't say so, or says the opposite.
// The mark stands after its link and before the next one; on a line with one link it can stand
// anywhere. "Not verified" is where unopened pages belong, so that section needs no mark.
function unmarkedSources(report, opened) {
  const said = new Map();
  for (const line of report.replace(/^#+\s*Not verified\b[\s\S]*?(?=^#|$(?![\s\S]))/gim, "").split("\n")) {
    const links = [...line.matchAll(URL)];
    const alone = new Set(links.map((l) => normalize(l[0]))).size === 1;
    links.forEach((m, i) => {
      const url = m[0].replace(/[.,;:]+$/, "");
      const near = line.slice(m.index + m[0].length, links[i + 1]?.index);
      const text = alone ? line.replace(URL, " ") : near;
      const now = said.get(url) ?? { snippet: false, read: false };
      said.set(url, { snippet: now.snippet || SNIPPET.test(text) || (alone && SAID.test(line)), read: now.read || READ.test(text) });
    });
  }
  return [...said].filter(([url, s]) => (!s.snippet || s.read) && !opened(url)).map(([url]) => url);
}

module.exports = { openedIn, unmarkedSources, normalize };
