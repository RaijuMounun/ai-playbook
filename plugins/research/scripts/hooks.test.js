// Tests for research-policy.js and report-check.js. Run: node --test plugins/research/scripts/

const { test, after } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-hooks-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

function run(args, input = '') {
  // The block counter lives in the temp folder, so point that at ours.
  const env = { ...process.env, TEMP: root, TMP: root, TMPDIR: root };
  const r = spawnSync('node', [path.join(__dirname, args[0]), ...args.slice(1)], { input, encoding: 'utf8', env });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
}
const guard = (input) => run(['research-policy.js', 'guard'], typeof input === 'string' ? input : JSON.stringify(input));

test('guard blocks WebSearch in the main thread and points to the researcher', () => {
  const hook = JSON.parse(guard({ tool_name: 'WebSearch', tool_input: { query: 'x' } })).hookSpecificOutput;
  assert.strictEqual(hook.hookEventName, 'PreToolUse');
  assert.strictEqual(hook.permissionDecision, 'deny');
  assert.ok(hook.permissionDecisionReason.includes('research:web-researcher'));
});

test('guard allows WebSearch inside a subagent', () => {
  assert.strictEqual(guard({ tool_name: 'WebSearch', agent_id: 'a1' }), '');
});

test('guard lets malformed input through', () => {
  for (const raw of ['', 'not json', 'null']) assert.strictEqual(guard(raw), '', raw);
});

test('session states the policy, and an unknown mode says nothing', () => {
  const hook = JSON.parse(run(['research-policy.js', 'session'])).hookSpecificOutput;
  assert.strictEqual(hook.hookEventName, 'SessionStart');
  assert.ok(hook.additionalContext.includes('WebSearch is blocked in the main thread'));
  assert.strictEqual(run(['research-policy.js']), '');
});

let n = 0;
function transcript(brief, report) {
  const file = path.join(root, `t${++n}.jsonl`);
  const lines = [
    { type: 'user', message: { content: brief } },
    { type: 'assistant', message: { content: [{ type: 'text', text: report }] } },
  ];
  fs.writeFileSync(file, lines.map((l) => JSON.stringify(l)).join('\n'));
  return file;
}
const words = (count) => Array(count).fill('word').join(' ');
function budget(brief, report, extra = {}) {
  const input = { agent_id: `agent-${++n}`, agent_transcript_path: transcript(brief, report), ...extra };
  const out = run(['report-check.js'], JSON.stringify(input));
  return out ? JSON.parse(out) : null;
}
const BRIEF = '<output_format>At most 10 words.</output_format>';

test('a report at the budget passes, one word more is sent back with the count', () => {
  assert.strictEqual(budget(BRIEF, words(10)), null);
  const r = budget(BRIEF, words(11));
  assert.strictEqual(r.decision, 'block');
  assert.ok(r.reason.includes('is 11 words; the brief allows at most 10. Cut about 2 words'));
});

test('the cut aims a little below the budget, because the agent misses its own count by a few words', () => {
  const brief = '<output_format>At most 900 words.</output_format>';
  assert.ok(budget(brief, words(905)).reason.includes('Cut about 50 words'));
  assert.strictEqual(budget(brief, words(900)), null);
});

test('the last message of the hook input counts, not an older text in the transcript', () => {
  assert.strictEqual(budget(BRIEF, words(50), { last_assistant_message: words(5) }), null);
  assert.strictEqual(budget(BRIEF, words(5), { last_assistant_message: words(50) }).decision, 'block');
});

test('the Sources list is free only when the brief says so', () => {
  const report = `${words(9)}\n\n## Sources\n${words(20)}`;
  assert.strictEqual(budget(BRIEF, report).decision, 'block');
  const free = '<output_format>At most 10 words outside the Sources list.</output_format>';
  assert.strictEqual(budget(free, report), null);
  assert.ok(budget(free, `${words(11)}\n\n## Sources\nx`).reason.includes('11 words outside the Sources list'));
  const broken = '<output_format>At most about 10 words outside the\n  Sources list.</output_format>';
  assert.strictEqual(budget(broken, report), null);
  assert.ok(budget(broken, `${words(11)}\n\n## Sources\nx`).reason.includes('11 words outside the Sources list'));
});

test('an agent is sent back twice, then its report goes through; another agent has its own count', () => {
  const long = () => budget(BRIEF, words(50), { agent_id: 'same' });
  assert.strictEqual(long().decision, 'block');
  assert.strictEqual(long().decision, 'block');
  assert.strictEqual(long(), null);
  assert.strictEqual(budget(BRIEF, words(50), { agent_id: 'other' }).decision, 'block');
});

test('a cited page that was never opened is sent back once, by name', () => {
  const format = '<output_format>Short.</output_format>';
  const ask = () => budget(format, '- Claim [A](https://a.org/x) (opened)', { agent_id: 'cites' });
  const r = ask();
  assert.strictEqual(r.decision, 'block');
  assert.ok(r.reason.includes('- https://a.org/x\n') && r.reason.includes('"snippet"'));
  assert.strictEqual(ask(), null);
  assert.strictEqual(budget(format, '- Claim [A](https://a.org/x) (snippet)'), null);
});

test('a short closing line does not hide the report that was handed back', () => {
  const file = path.join(root, 'handback.jsonl');
  const report = `${words(30)} https://a.org/x`;
  fs.writeFileSync(file, [
    { type: 'user', message: { content: '<output_format>Short.</output_format>' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SubagentHandback', input: { message: report } }] } },
  ].map((l) => JSON.stringify(l)).join('\n'));
  const ask = (last, id) => run(['report-check.js'], JSON.stringify({ agent_id: id, agent_transcript_path: file, last_assistant_message: last }));
  assert.ok(ask('Report handed back.', 'h1').includes('https://a.org/x'));
  assert.strictEqual(ask(`${words(30)} https://a.org/x (snippet)`, 'h2'), '', 'a corrected report counts instead of the old one');
});

test('both problems come in one message, and each keeps its own count', () => {
  const ask = () => budget(BRIEF, `${words(50)} https://a.org/x`, { agent_id: 'both' });
  const first = ask().reason;
  assert.ok(first.includes('https://a.org/x') && first.includes('the brief allows at most 10'));
  const second = ask().reason;
  assert.ok(!second.includes('https://a.org/x') && second.includes('the brief allows at most 10'));
  assert.strictEqual(ask(), null);
});

test('no budget, no transcript or malformed input never holds the agent', () => {
  assert.strictEqual(budget('<output_format>Short.</output_format>', words(500)), null);
  assert.strictEqual(budget(BRIEF, words(50), { agent_transcript_path: path.join(root, 'none.jsonl') }), null);
  for (const raw of ['', 'not json', 'null', '{}']) assert.strictEqual(run(['report-check.js'], raw), '', raw);
});
