#!/usr/bin/env node
// PreToolUse on Bash and PowerShell: blocks `git commit` while the default branch
// is checked out, and `git push` that would update the default branch. Changes go
// through a feature branch and a pull request instead (decision of 2026-12-18).
//
// Allowed on purpose:
//   - the first commit of a new repository (the branch does not exist yet);
//   - repositories that opt out with `git config claude.allowDefaultBranch true`;
//   - the private vaults named by HEALTH_VAULT and FINANCE_VAULT, whose skills
//     commit and push to main by design.
// Any parsing or git failure lets the command through: this guard must never
// block work it does not understand.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function git(dir, args) {
  try {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

// Drop the bodies of bash heredocs (<<EOF ... EOF) and PowerShell here-strings
// (@' ... '@), so the lines of a commit message are not read as commands.
function stripHeredocs(command) {
  const out = [];
  let end = null; // line that closes the current body
  for (const line of command.split('\n')) {
    if (end !== null) {
      if (end instanceof RegExp ? end.test(line) : line.trim() === end) end = null;
      continue;
    }
    out.push(line);
    const here = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (here) { end = here[2]; continue; }
    const ps = line.match(/@(['"])\s*$/);
    if (ps) end = new RegExp(`^${ps[1]}@`);
  }
  return out.join('\n');
}

// Split a shell line into segments on && || ; | and newlines, keeping quotes.
function splitSegments(command) {
  command = stripHeredocs(command);
  const segments = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      cur += c;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === '\n' || c === ';' || c === '|' || (c === '&' && command[i + 1] === '&')) {
      if (c === '&' || (c === '|' && command[i + 1] === '|')) i++;
      segments.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  segments.push(cur);
  return segments.map((s) => s.trim()).filter(Boolean);
}

function tokenize(segment) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(segment)) !== null) tokens.push(m[1] ?? m[2] ?? m[3]);
  return tokens;
}

function resolveDir(base, p) {
  if (!p) return base;
  if (/^[A-Za-z]:[\\/]/.test(p) || p.startsWith('/') || p.startsWith('\\')) {
    // Git Bash style /c/Users/... -> C:/Users/...
    const msys = p.match(/^\/([a-zA-Z])\/(.*)$/);
    return msys ? `${msys[1].toUpperCase()}:/${msys[2]}` : p;
  }
  if (p.startsWith('~')) return path.join(process.env.HOME || process.env.USERPROFILE || '', p.slice(1));
  return path.resolve(base, p);
}

// Parse `git [global options] <subcommand> [args]`. Returns null if not git.
function parseGit(tokens, dir) {
  // Skip env assignments like FOO=bar git push
  let i = 0;
  // and PowerShell's call operator: & git push, & "C:\...\git.exe" push
  while (i < tokens.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]) || tokens[i] === '&')) i++;
  const exe = (tokens[i] || '').replace(/\\/g, '/').split('/').pop().toLowerCase();
  if (exe !== 'git' && exe !== 'git.exe') return null;
  i++;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const t = tokens[i];
    if (t === '-C') { dir = resolveDir(dir, tokens[i + 1]); i += 2; continue; }
    if (t === '-c' || t === '--git-dir' || t === '--work-tree' || t === '--namespace') { i += 2; continue; }
    i++;
  }
  if (i >= tokens.length) return null;
  return { sub: tokens[i], args: tokens.slice(i + 1), dir };
}

function defaultBranch(dir) {
  const ref = git(dir, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
  if (ref) return ref.replace(/^refs\/remotes\/origin\//, '');
  const init = git(dir, ['config', '--get', 'init.defaultBranch']);
  for (const name of [init, 'main', 'master'].filter(Boolean)) {
    if (git(dir, ['rev-parse', '--verify', '--quiet', `refs/heads/${name}`]) !== null) return name;
  }
  return init || 'main';
}

function sameDir(a, b) {
  if (!a || !b) return false;
  // realpath expands 8.3 short names, symlinks and junctions, so an alias of the
  // folder matches the long path git reports.
  const real = (p) => {
    try { return fs.realpathSync.native(p); } catch { return path.resolve(p); }
  };
  const norm = (p) => real(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  return norm(a) === norm(b);
}

function exempt(dir) {
  const top = git(dir, ['rev-parse', '--show-toplevel']);
  if (top === null) return true; // not a git repository: nothing to guard
  if ((git(dir, ['config', '--local', '--get', 'claude.allowDefaultBranch']) || '').toLowerCase() === 'true') return true;
  return [process.env.HEALTH_VAULT, process.env.FINANCE_VAULT].some((v) => sameDir(v, top));
}

// Options of `git push` that take a separate value (`--opt value`).
const PUSH_VALUE_OPTS = new Set(['--repo', '--receive-pack', '--exec', '-o', '--push-option']);

function pushTargets(args, current) {
  const positional = [];
  let all = false;
  let del = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--all' || a === '--mirror' || a === '--branches') { all = true; continue; }
    if (a === '--delete' || a === '-d') { del = true; continue; }
    if (a === '--tags' || a === '--follow-tags') continue;
    if (a.startsWith('-')) {
      if (PUSH_VALUE_OPTS.has(a)) i++;
      continue;
    }
    positional.push(a);
  }
  if (all) return { all: true, refs: [] };
  const refspecs = positional.slice(1); // first positional is the remote
  if (refspecs.length === 0) return { all: false, refs: current ? [current] : [] };
  const refs = [];
  const deletes = [];
  for (const spec of refspecs) {
    const s = spec.replace(/^\+/, '');
    if (del) { deletes.push(s); continue; } // --delete <branch>
    if (s.startsWith(':')) { deletes.push(s.slice(1)); continue; } // `:branch` deletes too
    const dst = s.includes(':') ? s.split(':').pop() : s;
    const name = dst === 'HEAD' ? current : dst;
    if (name) refs.push(name.replace(/^refs\/heads\//, ''));
  }
  return { all: false, refs, deletes };
}

function check(command, cwd) {
  let dir = cwd;
  for (const segment of splitSegments(command)) {
    const tokens = tokenize(segment);
    if (tokens.length === 0) continue;
    const head = tokens[0].toLowerCase();
    if (['cd', 'set-location', 'sl', 'chdir', 'pushd', 'push-location'].includes(head)) {
      const target = tokens.slice(1).find((t) => !t.startsWith('-'));
      if (target) dir = resolveDir(dir, target);
      continue;
    }
    const g = parseGit(tokens, dir);
    if (!g || (g.sub !== 'commit' && g.sub !== 'push')) continue;
    if (exempt(g.dir)) continue;

    const def = defaultBranch(g.dir);
    const current = git(g.dir, ['symbolic-ref', '--quiet', '--short', 'HEAD']);

    if (g.sub === 'commit') {
      if (current !== def) continue;
      const born = git(g.dir, ['rev-parse', '--verify', '--quiet', 'HEAD']) !== null;
      if (!born) continue; // first commit of a new repository
      return `git commit on the default branch "${def}" is blocked. ` +
        `Create a branch for this change first (git switch -c <type>/<short-name>), commit there, ` +
        `push the branch and open a pull request.`;
    }

    const t = pushTargets(g.args, current);
    if (t.all) {
      return `git push --all/--mirror would update the default branch "${def}". Push only the feature branch.`;
    }
    if (t.refs.includes(def)) {
      return `git push to the default branch "${def}" is blocked. ` +
        `Push a feature branch instead (git push -u origin <branch>) and open a pull request ` +
        `(gh pr create); it merges after CI is green and a fresh reviewer (dev-workflow:pr-reviewer) has reviewed the diff.`;
    }
    if ((t.deletes || []).some((d) => d.replace(/^refs\/heads\//, '') === def)) {
      return `Deleting the default branch "${def}" is blocked.`;
    }
  }
  return null;
}

let raw = '';
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  const command = input && input.tool_input && input.tool_input.command;
  if (typeof command !== 'string' || !/\bgit\b/.test(command)) process.exit(0);
  let reason = null;
  try {
    reason = check(command, input.cwd || process.cwd());
  } catch {
    process.exit(0);
  }
  if (!reason) process.exit(0);
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason +
        ' (dev-workflow plugin. A repository that must commit to its default branch can opt out with ' +
        '`git config claude.allowDefaultBranch true`; ask the user before doing that.)',
    },
  }));
});
