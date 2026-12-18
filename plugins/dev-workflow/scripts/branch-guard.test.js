// Tests for branch-guard.js. Run: node --test plugins/dev-workflow/scripts/
// Builds throwaway repositories in the OS temp folder and pipes hook input into the script.

const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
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
  const env2 = { ...process.env, HEALTH_VAULT: '', FINANCE_VAULT: '', ...env };
  const out = execFileSync('node', [SCRIPT], {
    input: JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } }),
    encoding: 'utf8',
    env: env2,
  });
  return out ? 'deny' : 'allow';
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
  ];
  for (const [cmd, want, cwd] of cases) {
    await t.test(cmd, () => assert.strictEqual(decide(cmd, cwd), want));
  }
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
    env: { ...process.env, HEALTH_VAULT: '', FINANCE_VAULT: '' },
  });
  assert.match(out, /dev-workflow:pr-reviewer/);
});

test('on a feature branch', async (t) => {
  sh(['switch', '-q', '-c', 'feat/x']);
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
  ];
  for (const [cmd, want] of cases) {
    await t.test(cmd.split('\n')[0], () => assert.strictEqual(decide(cmd), want));
  }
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
