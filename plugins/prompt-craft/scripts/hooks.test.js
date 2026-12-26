// Tests for check-brief.js and session-policy.js. Run: node --test plugins/prompt-craft/scripts/

const { test } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const path = require('path');

function run(script, input = '') {
  const r = spawnSync('node', [path.join(__dirname, script)], { input, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
}

const SECTIONS = {
  objective: 'Find the cause of the bug.',
  context: 'The repo is a plugin marketplace.',
  done_when: 'The cause is named with a line.',
  output_format: 'Three sentences, reply only.',
};
const brief = (over = {}) =>
  Object.entries({ ...SECTIONS, ...over })
    .filter(([, body]) => body !== null)
    .map(([tag, body]) => `<${tag}>\n${body}\n</${tag}>`)
    .join('\n');

function reason(prompt) {
  const out = run('check-brief.js', JSON.stringify({ tool_input: { prompt } }));
  if (!out) return null;
  const hook = JSON.parse(out).hookSpecificOutput;
  assert.strictEqual(hook.hookEventName, 'PreToolUse');
  assert.strictEqual(hook.permissionDecision, 'deny');
  return hook.permissionDecisionReason;
}

test('check-brief allows a brief with all four sections', () => {
  assert.strictEqual(reason(brief()), null);
});

for (const tag of Object.keys(SECTIONS)) {
  test(`check-brief names <${tag}> when it is missing, and only that one`, () => {
    assert.ok(reason(brief({ [tag]: null })).includes(`(missing: <${tag}>)`));
  });
}

test('check-brief needs 10 characters in a section, spaces around it not counted', () => {
  assert.ok(reason(brief({ context: '  123456789  ' })).includes('(too thin: <context>)'));
  assert.strictEqual(reason(brief({ context: '1234567890' })), null);
});

test('check-brief reports missing and thin sections together', () => {
  assert.ok(reason(brief({ objective: null, context: 'x' })).includes('(missing: <objective>; too thin: <context>)'));
});

test('check-brief rejects an unclosed section', () => {
  assert.ok(reason(brief().replace('</output_format>', '')).includes('<output_format>'));
});

test('check-brief lets malformed input through', () => {
  for (const raw of ['', 'not json', 'null', '[]', '{}', '{"tool_input":null}', '{"tool_input":{"prompt":5}}']) {
    assert.strictEqual(run('check-brief.js', raw), '', raw);
  }
});

test('session-policy names the skill and every section check-brief requires', () => {
  const hook = JSON.parse(run('session-policy.js')).hookSpecificOutput;
  assert.strictEqual(hook.hookEventName, 'SessionStart');
  for (const text of ['prompt-craft', ...Object.keys(SECTIONS).map((t) => `<${t}>`)]) {
    assert.ok(hook.additionalContext.includes(text), text);
  }
});
