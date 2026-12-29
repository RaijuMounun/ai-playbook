#!/usr/bin/env node
// Runs some eval cases of one plugin side by side and prints the score. See evals/README.md.
//
// Usage: node scripts/run-eval-cases.js <label> <runs> <plugin> <case>... [--root <other checkout>]
//
// Run it in a real terminal: the CLI needs the user's install and login. Results go to
// evals/results/<label>/ (git-ignored). The file DONE appears there when all cases have ended.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { score } = require("./show-eval-results.js");

const PARALLEL_CASES = 4;
const MAX_COST_USD = 3; // per case
const NAME = /^\w[\w-]*$/; // the names go through a shell on Windows
const USAGE = "Usage: node scripts/run-eval-cases.js <label> <runs> <plugin> <case>... [--root <other checkout>]";

function parseArgs(argv) {
  const args = [...argv];
  let root = path.join(__dirname, "..");
  const at = args.indexOf("--root");
  if (at !== -1) root = args.splice(at, 2)[1];
  const [label, runs, plugin, ...cases] = args;
  const ok = root && /^[1-9]\d?$/.test(runs ?? "") && cases.length && new Set(cases).size === cases.length && [label, plugin, ...cases].every((n) => NAME.test(n));
  return ok ? { label, runs, plugin, cases, root: path.resolve(root) } : null;
}

function evalArgs({ runs, plugin, name, tools, json }) {
  return [
    "plugin", "eval", `plugins/${plugin}`, "--case", name, "--runs", runs, "-j", "3",
    "--ablation", "none", "--model", "sonnet", "--allow-tools", ...tools,
    "--no-publish", "--trust-plugin", "--keep-temp", "--max-cost-usd", String(MAX_COST_USD), "--json", json,
  ];
}

// Same grants as the weekly run, so that the scores can be compared.
function toolsFor(root, plugin) {
  const tools = ["Write", "Edit", "WebFetch"];
  const dir = path.join(root, "plugins", plugin, "evals");
  const prompts = fs.readdirSync(dir, { recursive: true }).filter((f) => path.basename(f) === "prompt.md");
  return prompts.some((f) => fs.readFileSync(path.join(dir, f), "utf8").includes("WebSearch")) ? [...tools, "WebSearch"] : tools;
}

// A mistyped case name gives a result without cases, and a killed CLI half a file.
function hasCases(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")).cases.length > 0;
  } catch {
    return false;
  }
}

function runCase(options, out, tools, name) {
  const base = path.join(out, `${options.plugin}--${name}`);
  const windows = process.platform === "win32"; // claude is a .cmd file there, which needs a shell
  const json = windows ? `"${base}.json"` : `${base}.json`;
  const log = fs.openSync(`${base}.log`, "w");
  return new Promise((resolve) => {
    const child = spawn("claude", evalArgs({ ...options, name, tools, json }), {
      cwd: options.root,
      env: { ...process.env, CLAUDE_CODE_EFFORT_LEVEL: "medium" },
      stdio: ["ignore", log, log],
      shell: windows,
    });
    child.on("error", (e) => {
      fs.writeSync(log, String(e));
      resolve(null);
    });
    child.on("close", () => resolve(hasCases(`${base}.json`) ? `${base}.json` : null));
  });
}

async function main(argv) {
  const options = parseArgs(argv);
  if (!options) {
    console.error(USAGE);
    process.exit(2);
  }
  const tools = toolsFor(options.root, options.plugin);
  const out = path.join(__dirname, "..", "evals", "results", options.label);
  if (fs.existsSync(out)) {
    console.error(`${out} exists: choose another label, so that no earlier result is overwritten.`);
    process.exit(2);
  }
  fs.mkdirSync(out, { recursive: true });
  const queue = [...options.cases];
  const files = [];
  const lines = [];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const file = await runCase(options, out, tools, name);
      if (file) files.push(file);
      else lines.push(`${name}: NO RESULT, see ${options.plugin}--${name}.log`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_CASES }, worker));
  const text = [...lines.sort(), score(files.sort())].join("\n");
  fs.writeFileSync(path.join(out, "DONE"), `${text}\n`);
  console.log(text);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { parseArgs, evalArgs, toolsFor };
