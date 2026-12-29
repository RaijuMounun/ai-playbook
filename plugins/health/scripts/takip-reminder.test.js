// Tests for takip-reminder.js. Run: node --test plugins/health/scripts/

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const AHEAD_DAYS = 0;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'health-takip-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
// The tests and the hook each read the clock, so don't start in the last minute of a day.
before(async () => {
  const now = new Date();
  const left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
  if (left < 60000) await new Promise((resolve) => setTimeout(resolve, left + 100));
});

const pad = (n) => String(n).padStart(2, '0');
// Local date, counted from today; noon keeps a clock change from moving the day.
function day(offset) {
  const d = new Date();
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}
function month(offset) {
  const d = new Date();
  const t = new Date(d.getFullYear(), d.getMonth() + offset, 1, 12);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;
}

function raw(input, cwd = root) {
  const r = spawnSync('node', [path.join(__dirname, 'takip-reminder.js')], { input, cwd, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
}
let n = 0;
function vault(lines, { marker = '02_Tahliller', eol = '\n' } = {}) {
  const dir = path.join(root, `v${++n}`);
  fs.mkdirSync(path.join(dir, marker), { recursive: true });
  if (lines) fs.writeFileSync(path.join(dir, 'Takip.md'), lines.join(eol));
  return dir;
}
function remind(lines, options) {
  const out = raw(JSON.stringify({ cwd: vault(lines, options) }));
  return out ? JSON.parse(out) : null;
}

test('lists overdue items and items up to the last day of the window, not later ones', () => {
  const r = remind([`- [ ] ${day(-1)} · dün`, `- [ ] ${day(AHEAD_DAYS)} · sınır`, `- [ ] ${day(AHEAD_DAYS + 1)} · sonra`]);
  const text = r.hookSpecificOutput.additionalContext;
  assert.strictEqual(r.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.ok(r.systemMessage.includes('2 item(s)'));
  assert.ok(text.includes('dün') && text.includes('sınır') && !text.includes('sonra'));
});

test('an item with only a month is due from that month on', () => {
  const text = remind([`- [ ] ${month(-1)} · geçen ay`, `- [ ] ${month(0)} · bu ay`, `- [ ] ${month(1)} · gelecek ay`])
    .hookSpecificOutput.additionalContext;
  assert.ok(text.includes('geçen ay') && text.includes('bu ay') && !text.includes('gelecek ay'));
});

test('is silent for ticked, undated and future items', () => {
  assert.strictEqual(remind([`- [x] ${day(-1)} · bitti`, '- [ ] tarihsiz · iş', `- [ ] ${day(AHEAD_DAYS + 1)} · sonra`]), null);
});

test('tells the session to leave the items out of an urgent answer', () => {
  const text = remind([`- [ ] ${day(-1)} · iş`]).hookSpecificOutput.additionalContext;
  assert.match(text, /emergency or a red flag, leave them out/);
});

test('reads a file with Windows line endings', () => {
  const r = remind([`- [ ] ${day(-1)} · bir`, `- [ ] ${day(-2)} · iki`], { eol: '\r\n' });
  assert.ok(r.systemMessage.includes('2 item(s)'));
  assert.ok(!r.hookSpecificOutput.additionalContext.includes('\r'));
});

test('is silent outside this vault', () => {
  const item = [`- [ ] ${day(-1)} · iş`];
  assert.strictEqual(remind(item, { marker: '02_Portfoy' }), null);
  assert.strictEqual(remind(null), null);
  // The finance vault has 01_Profil/ and Takip.md too.
  const finance = vault(item, { marker: '02_Portfoy' });
  fs.mkdirSync(path.join(finance, '01_Profil'));
  assert.strictEqual(raw(JSON.stringify({ cwd: finance })), '');
});

test('malformed input falls back to the working directory and never crashes', () => {
  const due = vault([`- [ ] ${day(-1)} · iş`]);
  for (const input of ['', 'not json', 'null', '{}', '{"cwd":5}', '{"cwd":{}}']) {
    assert.strictEqual(raw(input), '', input);
    assert.ok(raw(input, due).includes('iş'), input);
  }
});

test('a Takip.md that cannot be read is ignored', () => {
  const dir = vault(null);
  fs.mkdirSync(path.join(dir, 'Takip.md'));
  assert.strictEqual(raw(JSON.stringify({ cwd: dir })), '');
});
