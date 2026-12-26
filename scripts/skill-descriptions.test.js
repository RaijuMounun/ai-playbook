// Claude Code cuts a skill description at 1,536 characters in the skill list, and shortens it
// further when many skills are loaded. Keep descriptions short and the trigger phrases early.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const MAX_LENGTH = 1000;
const FIRST_PHRASE_BY = 500;
// These describe their triggers without quoting what a user would type.
const NO_QUOTED_PHRASE = ['prompt-craft:prompt-craft', 'research:ai-engineering-radar'];
const plugins = path.join(__dirname, '..', 'plugins');

function findProblem(source, { needsPhrase = true } = {}) {
  const frontmatter = source.split(/^---\r?$/m)[1] || '';
  const lines = frontmatter.split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith('description:'));
  if (at === -1) return 'no description';
  if (/^\s+\S/.test(lines[at + 1] || '')) return 'write the description on one line';
  const value = lines[at].slice('description:'.length).trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!value) return 'no description';
  if (value.length > MAX_LENGTH) return `${value.length} characters, the limit is ${MAX_LENGTH}`;
  const first = value.search(/["“]/);
  if (first > FIRST_PHRASE_BY) return `first quoted phrase starts at ${first}, the limit is ${FIRST_PHRASE_BY}`;
  if (needsPhrase && first === -1) return 'no quoted trigger phrase';
  return null;
}

const skill = (...lines) => ['---', 'name: x', ...lines, '---', '', '# Body', ''].join('\n');

test('accepts a short description, plain or quoted', () => {
  assert.strictEqual(findProblem(skill('description: Does x. Use for "do x".')), null);
  assert.strictEqual(findProblem(skill("description: 'Does x. Use for \"do x\".'")), null);
  assert.strictEqual(findProblem(skill('description: Does x.'), { needsPhrase: false }), null);
});

test('accepts exactly the limits and rejects one more', () => {
  const withPhraseAt = (n) => skill(`description: ${'a'.repeat(n)}"do x"`);
  const ofLength = (n) => skill(`description: "do x"${'a'.repeat(n - 6)}`);
  assert.strictEqual(findProblem(withPhraseAt(FIRST_PHRASE_BY)), null);
  assert.match(findProblem(withPhraseAt(FIRST_PHRASE_BY + 1)), /starts at 501/);
  assert.strictEqual(findProblem(ofLength(MAX_LENGTH)), null);
  assert.match(findProblem(ofLength(MAX_LENGTH + 1)), /1001 characters/);
});

test('rejects a description that continues on the next line', () => {
  assert.match(findProblem(skill('description: Short "do x"', `  ${'a'.repeat(2000)}`)), /one line/);
  assert.match(findProblem(skill('description: >', '  Does x.')), /one line/);
});

test('rejects a missing or empty description, also when the body has one', () => {
  assert.match(findProblem(skill()), /no description/);
  assert.match(findProblem(skill('description:')), /no description/);
  assert.match(findProblem(`${skill()}description: In the body "do x"\n`), /no description/);
});

test('rejects a description without a quoted trigger phrase', () => {
  assert.match(findProblem(skill('description: Does x.')), /no quoted/);
});

const skills = fs.readdirSync(plugins).flatMap((plugin) => {
  const dir = path.join(plugins, plugin, 'skills');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .map((name) => ({ name: `${plugin}:${name}`, file: path.join(dir, name, 'SKILL.md') }))
    .filter((s) => fs.existsSync(s.file));
});

test('skills are found', () => assert.ok(skills.length > 0));

for (const { name, file } of skills) {
  test(`${name} description is short and names its triggers early`, () => {
    const needsPhrase = !NO_QUOTED_PHRASE.includes(name);
    assert.strictEqual(findProblem(fs.readFileSync(file, 'utf8'), { needsPhrase }), null);
  });
}
