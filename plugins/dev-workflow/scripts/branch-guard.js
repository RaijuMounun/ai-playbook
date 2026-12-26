#!/usr/bin/env node
// PreToolUse on Bash and PowerShell: blocks `git commit` while the default branch
// is checked out, and `git push` that would update the default branch. Changes go
// through a feature branch and a pull request instead (decision of 2026-12-18).
//
// Allowed on purpose:
//   - the first commit of a new repository (the branch does not exist yet);
//   - repositories that opt out with `git config claude.allowDefaultBranch true`;
//   - the private vaults named by HEALTH_VAULT, FINANCE_VAULT and CAREER_VAULT, whose skills
//     commit and push to main by design.
// `git switch` and `git checkout` earlier in the same command are followed, so a commit
// or push is judged on the branch it will run on, not on the one checked out now.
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
      if (end instanceof RegExp && end.test(line)) {
        out[out.length - 1] += line.slice(2); // the command goes on after '@
        end = null;
      } else if (line.trim() === end) end = null;
      continue;
    }
    const here = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (here) { end = here[2]; out.push(line); continue; }
    const ps = line.match(/@(['"])\s*$/);
    if (ps) end = new RegExp(`^${ps[1]}@`);
    out.push(ps ? line.replace(/@['"]\s*$/, "''") : line);
  }
  return out.join('\n');
}

// A redirection with its target: 2>&1, >log.txt, *> $null, &>> "a b.txt", <in.txt.
const REDIRECT = /(?:(?<=^|\s)(?:\d+|\*|&))?(?:>>?\|?|<<<|<<-?|<>?)(?:&(?:\d+|-)|&?[ \t]*(?:"[^"]*"|'[^']*'|[^\s"'<>;|&])+)/y;

// Split a shell line into segments on && || ; | & and newlines, keeping quotes and
// dropping comments and redirections. `before` and `after` are the operators around a
// segment. `escape` is the shell's escape character: \ in Bash, ` in PowerShell.
function splitSegments(command, escape) {
  command = stripHeredocs(command);
  const segments = [];
  let cur = '';
  let quote = null;
  let before = '';
  const end = (after) => {
    const text = cur.trim();
    cur = '';
    if (!text) return; // an empty line, or PowerShell's call operator: & git push
    segments.push({ text, before, after });
    before = after;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === escape && quote !== "'") {
      const next = command[++i];
      if (next === '\n') cur += ' '; // the line continues
      // tokenize() knows no escapes, so an escaped quote must not look like a real one.
      else if (next === '"' || next === "'") cur += quote ? "'" : '';
      else cur += c + (next ?? '');
      continue;
    }
    if (quote) {
      if (c === quote) quote = null;
      cur += c;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === '#' && (i === 0 || /[\s;|&]/.test(command[i - 1]))) {
      const eol = command.indexOf('\n', i);
      i = (eol < 0 ? command.length : eol) - 1;
      continue;
    }
    REDIRECT.lastIndex = i;
    const redirect = REDIRECT.exec(command);
    if (redirect) {
      i += redirect[0].length - 1;
      cur += ' ';
      continue;
    }
    const double = (c === '&' || c === '|') && command[i + 1] === c;
    if (c === '\n' || c === ';' || c === '|' || c === '&') {
      if (double) i++;
      end(double ? c + c : c);
      continue;
    }
    cur += c;
  }
  end('');
  return segments;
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
  return [process.env.HEALTH_VAULT, process.env.FINANCE_VAULT, process.env.CAREER_VAULT].some((v) => sameDir(v, top));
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
    const name = dst === 'HEAD' || dst === '@' ? current : dst;
    if (name) refs.push(name.replace(/^refs\/heads\//, ''));
  }
  return { all: false, refs, deletes };
}

// The branch that `git switch` or `git checkout` with these arguments leads to: a name,
// null for a detached HEAD, or undefined when the branch does not change. `ifOk` is true
// when the rest of the command runs only if this one succeeds; then a target that cannot
// be found yet (a branch about to be fetched) is taken at its word.
function switchTarget(sub, args, dir, state, ifOk) {
  const exists = (name) => state.branches.get(name) ?? git(dir, ['rev-parse', '--verify', '--quiet', `refs/heads/${name}`]) !== null;
  const createFlag = sub === 'switch' ? /^-[qfmt]*([cC])(.*)$/ : /^-[qfmlt]*([bB])(.*)$/;
  const positional = [];
  let create = null; // { name, force }
  let detach = false;
  let track = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') {
      if (i < args.length - 1) return undefined; // paths follow: files are restored
      break;
    }
    const long = a.match(/^--(create|force-create|orphan)(?:=(.*))?$/);
    const short = a.match(createFlag);
    if (long) create = { name: long[2] ?? args[++i], force: long[1] === 'force-create' };
    else if (short) create = { name: short[2] || args[++i], force: /[CB]/.test(short[1]) };
    else if (a === '--detach' || a === '-d') detach = true;
    else if (a === '-t' || a.startsWith('--track')) track = true;
    else if (a === '-p' || a === '--patch' || a.startsWith('--pathspec-from-file')) return undefined;
    else if (a === '-' || !a.startsWith('-')) positional.push(a);
  }
  if (create) {
    if (!create.name) return undefined;
    if (!create.force && !ifOk && exists(create.name)) return undefined;
    state.branches.set(create.name, true);
    return create.name;
  }
  if (detach) return null;
  if (positional.length !== 1) return undefined; // nothing named, or paths after a commit
  const target = positional[0];
  if (target === '-' || target === '@{-1}') return state.previous();
  if (track) return target.replace(/^(refs\/)?(remotes\/)?[^/]+\//, '');
  if (exists(target)) return target;
  if (sub === 'checkout') {
    if (target === 'HEAD' || target === '@') return undefined;
    if (git(dir, ['rev-parse', '--verify', '--quiet', `${target}^{commit}`]) !== null) return null;
    if (fs.existsSync(resolveDir(dir, target))) return undefined; // a file or folder
  }
  // A tracked path that is missing from the disk, or a pattern: files are restored.
  if (sub === 'checkout' && git(dir, ['ls-files', '--', target])) return undefined;
  if (ifOk) return target;
  // A branch that exists only on a remote is created on the first switch.
  const remotes = git(dir, ['for-each-ref', '--format=%(refname)', `refs/remotes/*/${target}`]);
  return remotes ? target : undefined;
}

// Remember the branches that `git branch` makes or deletes earlier in the command.
function noteBranches(args, state) {
  const names = args.filter((a) => !a.startsWith('-'));
  const options = args.filter((a) => a.startsWith('-'));
  if (options.some((o) => ['-d', '-D', '--delete'].includes(o))) names.forEach((n) => state.branches.set(n, false));
  else if (names.length && options.every((o) => ['-f', '--force', '-q', '--quiet'].includes(o))) state.branches.set(names[0], true);
}

function check(command, cwd, tool) {
  let dir = cwd;
  const states = new Map(); // work tree -> the branch at this point of the command
  const stateOf = (d) => {
    const top = git(d, ['rev-parse', '--show-toplevel']);
    if (!states.has(top)) {
      states.set(top, {
        current: git(d, ['symbolic-ref', '--quiet', '--short', 'HEAD']),
        previous: () => git(d, ['rev-parse', '--abbrev-ref', '@{-1}']) || undefined,
        branches: new Map(), // made (true) or deleted (false) by this command
      });
    }
    return states.get(top);
  };
  const segments = splitSegments(command, tool === 'PowerShell' ? '`' : '\\');
  // Most commands end here, before any git call.
  const guarded = ({ text }) => ['commit', 'push'].includes(parseGit(tokenize(text), dir)?.sub);
  if (!segments.some(guarded)) return null;
  let switched = null; // set when the previous segment changed the branch
  for (const { text, before, after } of segments) {
    const tokens = tokenize(text);
    const last = switched;
    switched = null;
    const head = tokens[0].toLowerCase();
    if (['cd', 'set-location', 'sl', 'chdir', 'pushd', 'push-location'].includes(head)) {
      const target = tokens.slice(1).find((t) => !t.startsWith('-'));
      if (target) dir = resolveDir(dir, target);
      continue;
    }
    const g = parseGit(tokens, dir);
    if (!g || !['commit', 'push', 'switch', 'checkout', 'branch'].includes(g.sub)) continue;
    if (exempt(g.dir)) continue;

    const state = stateOf(g.dir);
    if (g.sub === 'branch') { noteBranches(g.args, state); continue; }
    if (g.sub === 'switch' || g.sub === 'checkout') {
      if (before === '||' && last) { switched = last; continue; } // skipped: the first one worked
      const target = switchTarget(g.sub, g.args, g.dir, state, after === '&&');
      if (target !== undefined) switched = { state, from: state.current };
      if (target !== undefined && target !== state.current) {
        const left = state.current;
        state.previous = () => left;
        state.current = target;
      }
      continue;
    }

    const def = defaultBranch(g.dir);
    // `switch x || commit` commits only when the switch failed, on the branch before it.
    const current = before === '||' && last?.state === state ? last.from : state.current;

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
    reason = check(command, input.cwd || process.cwd(), input.tool_name);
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
