// Tests for branch-guard.js. Run: node --test plugins/dev-workflow/scripts/*.test.js
// Builds throwaway repositories in the OS temp folder and pipes hook input into the script.

const { test } = require('node:test');
const assert = require('node:assert');
const { execFile, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, 'branch-guard.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'branch-guard-'));
const repo = path.join(root, 'repo');
const remote = path.join(root, 'remote.git');

function sh(args, cwd = repo) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

function decide(command, cwd = repo, env = {}) {
  const env2 = { ...process.env, HEALTH_VAULT: '', FINANCE_VAULT: '', CAREER_VAULT: '', ...env };
  const out = execFileSync('node', [SCRIPT], {
    input: JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } }),
    encoding: 'utf8',
    env: env2,
  });
  return out ? 'deny' : 'allow';
}

// The cases only read the repository, so they run four at a time.
async function checkAll(t, cases) {
  const queue = [...cases];
  const env = { ...process.env, HEALTH_VAULT: '', FINANCE_VAULT: '', CAREER_VAULT: '' };
  const run = (command, cwd, tool) => new Promise((resolve, reject) => {
    const child = execFile('node', [SCRIPT], { encoding: 'utf8', env }, (err, out) => (
      err ? reject(err) : resolve(out ? 'deny' : 'allow')));
    child.stdin.end(JSON.stringify({ tool_name: tool, cwd, tool_input: { command } }));
  });
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const [cmd, want, cwd = repo, tool = 'Bash'] = queue.shift();
      const got = await run(cmd, cwd, tool);
      await t.test(cmd.split('\n')[0], () => assert.strictEqual(got, want));
    }
  }));
}

execFileSync('git', ['init', '-q', '--bare', remote]);
execFileSync('git', ['init', '-q', '-b', 'main', repo]);
sh(['config', 'user.email', 't@t']);
sh(['config', 'user.name', 't']);

test('first commit of a new repository is allowed', () => {
  assert.strictEqual(decide('git commit -m init'), 'allow');
});

test('on the default branch', async (t) => {
  sh(['commit', '-q', '--allow-empty', '-m', 'init']);
  sh(['remote', 'add', 'origin', remote]);
  sh(['push', '-q', '-u', 'origin', 'main']);
  sh(['remote', 'set-head', 'origin', 'main']);
  sh(['branch', 'old']);
  fs.writeFileSync(path.join(repo, 'gone.txt'), 'g');
  sh(['add', 'gone.txt']);
  sh(['commit', '-q', '-m', 'gone']);
  fs.rmSync(path.join(repo, 'gone.txt'));
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a');
  const cases = [
    ['git add . && git commit -m x', 'deny'],
    ['git push', 'deny'],
    ['git push origin main', 'deny'],
    ['git push origin HEAD:main', 'deny'],
    [`git -C "${repo}" commit -m x`, 'deny', root],
    ['cd repo && git commit -m x', 'deny', root],
    ['Set-Location repo; git push origin main', 'deny', root],
    ['& git commit -m x', 'deny'],
    ['& "git.exe" push origin main', 'deny'],
    ['git status; git log --oneline', 'allow'],
    ['ls -la', 'allow'],
    // The command leaves the default branch before it commits or pushes.
    ['git switch -c fix/a && git add . && git commit -m x', 'allow'],
    ['git switch -q -c fix/a && git push -u origin HEAD', 'allow'],
    ['git switch --create fix/a\ngit commit -m x', 'allow'],
    ['git switch --create=fix/a && git commit -m x', 'allow'],
    ['git switch -C old && git commit -m x', 'allow'],
    ['git checkout -b fix/a && git commit -m x', 'allow'],
    ['git checkout -B old && git commit -m x', 'allow'],
    ['git checkout old && git commit -m x', 'allow'],
    ['git fetch && git checkout from-remote && git commit -m x', 'allow'],
    ['git switch --detach && git commit -m x', 'allow'],
    ['git checkout --orphan pages && git commit -m x', 'allow'],
    // It stays on the default branch: these restore files, or the switch fails.
    ['git checkout -- a.txt && git commit -m x', 'deny'],
    ['git checkout old -- a.txt && git commit -m x', 'deny'],
    ['git checkout a.txt && git commit -m x', 'deny'],
    ['git switch -c old; git commit -m x', 'deny'],
    ['git checkout -b old; git commit -m x', 'deny'],
    ['git switch -c fix/a && git switch - && git commit -m x', 'deny'],
    ['git checkout HEAD && git commit -m x', 'deny'],
    ['git switch no-such-branch; git commit -m x', 'deny'],
    ['git switch -c fix/a && git switch main; git commit -m x', 'deny'],
    // With && the commit runs only if the switch worked.
    ['git branch -D old && git switch -c old && git commit -m x', 'allow'],
    ['git switch -qc fix/a; git commit -m x', 'allow'],
    ['git switch -t origin/fix/a && git commit -m x', 'allow'],
    ['git checkout HEAD~0; git commit -m x', 'allow'],
    ['git switch old \\\n && git commit -m x', 'allow'],
    ['git switch old `\n; git commit -m x', 'allow', repo, 'PowerShell'],
    // Restoring a deleted file is not a switch.
    ['git checkout gone.txt && git commit -m x', 'deny'],
    ["git checkout '*.txt' && git commit -m x", 'deny'],
    ['git checkout --ours gone.txt && git commit -m x', 'deny'],
    // After || a command runs only if the one before it failed.
    ['git switch -c fix/a || git commit -m x', 'deny'],
    ['git switch -c old || git switch old; git commit -m x', 'allow'],
    ['git switch fix/a || git switch -c fix/a; git commit -m x', 'allow'],
    ['git switch -c fix/a || exit 1; git commit -m x', 'allow'],
    ['git switch -c fix/a ||\n git commit -m x', 'deny'],
    ['git checkout old -- && git commit -m x', 'allow'],
    ['git switch --create old; git commit -m x', 'deny'],
    ['git switch --force-create old; git commit -m x', 'allow'],
    ['git switch -t origin/fix/a; git commit -m x', 'allow'],
    ['git switch --track origin/fix/a; git commit -m x', 'allow'],
    ['git checkout -p old && git commit -m x', 'deny'],
    ['git checkout --patch old && git commit -m x', 'deny'],
    ['git checkout --pathspec-from-file=list old && git commit -m x', 'deny'],
    ["# don't\ngit push origin main", 'deny'],
    ['git push -o "a \\"b c\\" d" origin', 'deny'],
    // Branches made or deleted earlier in the command.
    ['git branch fix/a\ngit switch fix/a\ngit commit -m x', 'allow'],
    ['git switch -c fix/a\ngit switch main\ngit switch fix/a\ngit commit -m x', 'allow'],
    ['git branch -D old; git switch -c old; git commit -m x', 'allow'],
    ['git branch --list fix/a; git switch fix/a; git commit -m x', 'deny'],
    // A redirection, a background sign or a comment is not a refspec.
    ['git push origin 2>&1', 'deny'],
    ['git push -u origin 2>&1 | tail -3', 'deny'],
    ['git push origin > log.txt', 'deny'],
    ['git push origin >log.txt 2>/dev/null', 'deny'],
    ['git push origin *> $null', 'deny'],
    ['git push origin main>log.txt', 'deny'],
    ['git push origin > "$TMP"/log.txt', 'deny'],
    ['git push origin &', 'deny'],
    ['git status ; ; git push origin main', 'deny'],
    ["$m = @'\nmsg\n'@\ngit commit -m $m", 'deny', repo, 'PowerShell'],
    ["git commit --dry-run -m @'\nmsg\n'@; git push origin main", 'deny', repo, 'PowerShell'],
    ['git push origin # done', 'deny'],
    ["git status # don't stop here\ngit push origin main", 'deny'],
    ['echo hi & git push origin main', 'deny'],
    ['$out = & git push origin main', 'deny'],
    ['git status # then git push origin main', 'allow'],
    ['git push origin fix2>log.txt', 'allow'],
    ['git push origin @', 'deny'],
  ];
  await checkAll(t, cases);
});

test('opt-out is read from the repository only', () => {
  sh(['config', 'claude.allowDefaultBranch', 'true']);
  assert.strictEqual(decide('git commit -m x'), 'allow');
  sh(['config', '--unset', 'claude.allowDefaultBranch']);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'branch-guard-home-'));
  fs.writeFileSync(path.join(home, '.gitconfig'), '[claude]\n\tallowDefaultBranch = true\n');
  assert.strictEqual(decide('git commit -m x', repo, { HOME: home, USERPROFILE: home }), 'deny');
});

test('vault named by HEALTH_VAULT is exempt', () => {
  assert.strictEqual(decide('git commit -m x && git push', repo, { HEALTH_VAULT: repo }), 'allow');
});

test('vault named by CAREER_VAULT is exempt', () => {
  assert.strictEqual(decide('git commit -m x && git push', repo, { CAREER_VAULT: repo }), 'allow');
});

test('vault named through another path to the same folder is exempt', () => {
  // A junction (a symlink on Linux) stands in for any alias of the folder: an 8.3 short
  // name, a symlink, a junction. git reports the real path, so the env value must be
  // compared after resolving it.
  const link = path.join(root, 'vault-link');
  if (!fs.existsSync(link)) fs.symlinkSync(repo, link, 'junction');
  assert.strictEqual(decide('git commit -m x', repo, { FINANCE_VAULT: link }), 'allow');
});

test('push denial names the fresh reviewer', () => {
  const out = execFileSync('node', [SCRIPT], {
    input: JSON.stringify({ tool_name: 'Bash', cwd: repo, tool_input: { command: 'git push origin main' } }),
    encoding: 'utf8',
    env: { ...process.env, HEALTH_VAULT: '', FINANCE_VAULT: '', CAREER_VAULT: '' },
  });
  assert.match(out, /dev-workflow:pr-reviewer/);
});

test('on a feature branch', async (t) => {
  sh(['switch', '-q', '-c', 'feat/x']);
  const other = path.join(root, 'other');
  execFileSync('git', ['init', '-q', '-b', 'main', other]);
  const cases = [
    ['git commit -m x', 'allow'],
    ['git push -u origin feat/x', 'allow'],
    ['git push', 'allow'],
    ['git push origin feat/x:main', 'deny'],
    ['git push --force origin +HEAD:main', 'deny'],
    ['git push --all origin', 'deny'],
    ['git push origin --delete feat/old', 'allow'],
    ['git push origin --delete main', 'deny'],
    ['git push origin :main', 'deny'],
    ['git push origin :feat/old', 'allow'],
    ['gh pr create --fill', 'allow'],
    ['git commit -m "fix push to main"', 'allow'],
    ["git commit -F - <<'EOF'\nsubject\n\ngit push origin main is now blocked\nEOF", 'allow'],
    ["cat <<EOF > notes.txt\ncd ..\nEOF\ngit push origin main", 'deny'],
    // The command goes to the default branch before it commits or pushes.
    ['git switch main && git commit -m x', 'deny'],
    ['git checkout main && git commit -m x', 'deny'],
    ['git switch main && git merge feat/x && git push', 'deny'],
    ['git checkout -q main; git merge feat/x; git push origin HEAD', 'deny'],
    ['git switch - && git commit -m x', 'deny'],
    ['git checkout - && git commit -m x', 'deny'],
    [`git -C "${repo}" switch main && git commit -m x`, 'deny'],
    ['git switch main && git pull && git switch -c fix/b && git commit -m x', 'allow'],
    ['git switch main && git pull', 'allow'],
    ['git switch old || git switch main; git commit -m x', 'allow'],
    ['git switch main \\\n && git commit -m x', 'deny'],
    // An escaped quote does not end the string, so the # after it is no comment.
    ['git commit -m "Say \\"see #12\\"" && git push origin main', 'deny'],
    ['git commit -m "Say `"see #12`""; git push origin main', 'deny', repo, 'PowerShell'],
    ['git -C "C:\\none\\" status; git push origin main', 'deny', repo, 'PowerShell'],
    ["echo 'a\\'; git push origin main", 'deny'],
    ['echo it\\\'s; git push origin main', 'deny'],
    ['git switch main; git switch -; git commit -m x', 'allow'],
    ['git commit -m "a > b # c" && git push origin main', 'deny'],
    ['git checkout main -- a.txt && git commit -m x', 'allow'],
    ['git push -u origin feat/x 2>&1 | tail -3', 'allow'],
    ['git push origin 2>&1', 'allow'],
    // Another repository's switch does not count for this one.
    [`git -C "${other}" switch main && git commit -m x`, 'allow'],
  ];
  await checkAll(t, cases);
});

test('outside a repository nothing is blocked', () => {
  assert.strictEqual(decide('git commit -m x', root), 'allow');
});

test('malformed input passes', () => {
  const out = execFileSync('node', [SCRIPT], { input: 'garbage', encoding: 'utf8' });
  assert.strictEqual(out, '');
});

test('a master repository is guarded too', () => {
  const m = path.join(root, 'm');
  execFileSync('git', ['init', '-q', '-b', 'master', m]);
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'i'], { cwd: m });
  assert.strictEqual(decide('git commit -m x', m), 'deny');
});

process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
