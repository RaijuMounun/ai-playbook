// Run: node --test plugins/career/scripts/linkedin.test.js
// LinkedIn profile text: format, evidence check, limits, and text to paste.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseLinkedin } = require('./linkedin-format.js');
const { check } = require('./check.js');
const { linkedinText } = require('./text.js');

// Made-up person and company.
const PROFILE = `# Profil
- K1 Ad soyad: Ayşe Örnek
- K2 E-posta: ayse@example.com
- K5 Bağlantılar: https://github.com/ayse-ornek
- B1 C++: orta, P1
- B2 C: temel
- D1 İngilizce / English: B2
### I1 · Yazılım Stajyeri / Software Intern, Örnek Yazılım
- Tarih: 2025-07 – 2025-09
- I1.1 Sipariş ekranı için 12 test yazdı
### I2 · Garson, Deneme Kafe
- Tarih: 2024-06 – 2024-09
- I2.1 Servis yaptı
### P1 · Foto Kutusu
- Tarih: 2026-03 – 2026-06
- P1.1 Görüntü hattını Rust ile yazdı, 3 kişi kullandı
### A1 · Oyun kulübü
- Tarih: 2024-10 – devam
- A1.1 4 etkinlik düzenledi
`;
const NOTES = `# Notlar
## Kaynaklar
- N1 kişi, 2026-12-30: Uzaktan yarı zamanlı yazılım işi arıyorum
`;
const TEXT = `# Ayşe Örnek <!-- K1 -->

## Headline
Computer science student | Rust | Looking for remote part-time work <!-- P1.1 N1 -->

## About
I write image tools in Rust. <!-- P1.1 -->
3 people used the first one. <!-- P1.1 -->

I am looking for remote part-time work. <!-- N1 -->

## Experience
### Software Intern | Örnek Yazılım | Jul 2025 – Sep 2025 <!-- I1 -->
I worked on the order screen: <!-- I1.1 -->
- Wrote 12 tests <!-- I1.1 -->
- Fixed the order screen <!-- I1.1 -->

### Garson | Deneme Kafe | 2024 <!-- I2 -->

## Projects
### Foto Kutusu | Personal project | Mar 2026 – Jun 2026 <!-- P1 -->
Wrote the image pipeline in Rust. <!-- P1.1 -->

## Volunteering
### Organiser | Oyun kulübü | Oct 2024 – present <!-- A1 -->
- Organised 4 events <!-- A1.1 -->

## Skills
- C++ <!-- B1 -->
- C (Programming Language) <!-- B2 -->
- English <!-- D1 -->
`;
const errorsOf = (text) => parseLinkedin(text).errors.map((e) => `${e.line}: ${e.message}`);
const findings = (text, notes = NOTES) => check(text, PROFILE, { kind: 'linkedin', notes }).findings.map((f) => f.message);
const swap = (from, to) => { assert.ok(TEXT.includes(from), from); return TEXT.replace(from, to); };

test('the sample text has no findings', () => {
  assert.deepStrictEqual(errorsOf(TEXT), []);
  assert.deepStrictEqual(findings(TEXT), []);
});

test('the exact text to paste, field by field', () => {
  assert.strictEqual(linkedinText(TEXT), `=== Headline (67 of 220 characters) ===
Computer science student | Rust | Looking for remote part-time work

=== About (98 of 2600 characters) ===
I write image tools in Rust. 3 people used the first one.

I am looking for remote part-time work.

=== Experience: Software Intern | Örnek Yazılım | Jul 2025 – Sep 2025 (71 of 2000 characters) ===
I worked on the order screen:
- Wrote 12 tests
- Fixed the order screen

=== Experience: Garson | Deneme Kafe | 2024 (no description) ===

=== Projects: Foto Kutusu | Personal project | Mar 2026 – Jun 2026 (33 of 2000 characters) ===
Wrote the image pipeline in Rust.

=== Volunteering: Organiser | Oyun kulübü | Oct 2024 – present (20 of 2000 characters) ===
- Organised 4 events

=== Skills (add one by one) ===
C++
C (Programming Language)
English
`);
  assert.throws(() => linkedinText(swap('## About', '## Summary')), /format errors/);
});

test('a project or a club cannot stand under Experience', () => {
  const line = '- Wrote 12 tests <!-- I1.1 -->';
  for (const ids of ['P1', 'P1.1 I1.1', 'I1 P1', 'A1.1', 'I1.1 A1']) assert.match(errorsOf(swap(line, `- Wrote 12 tests <!-- ${ids} -->`)).join(), /^15: .*Experience/, ids);
  for (const ids of ['P1', 'I1 P1', 'A1']) assert.match(errorsOf(swap('Sep 2025 <!-- I1 -->', `Sep 2025 <!-- ${ids} -->`)).join(), /13: .*Experience/, ids);
  for (const ids of ['K1', 'N1', 'B1']) assert.match(errorsOf(swap(line, `- Wrote 12 tests <!-- ${ids} -->`)).join(), /^15: .*Experience/, ids);
  assert.deepStrictEqual(errorsOf(swap(line, '- Wrote 12 tests <!-- I1.1 B1 -->')), []);
});

test('a line under a job cites that job, not another one', () => {
  assert.match(errorsOf(swap('- Wrote 12 tests <!-- I1.1 -->', '- Served tables <!-- I2.1 -->')).join(), /^15: .*the job it stands under/);
});

test('each limit passes at its exact length and fails one character later', () => {
  const fill = (n) => 'x'.repeat(n);
  const headline = (n) => swap('Computer science student | Rust | Looking for remote part-time work', fill(n));
  assert.deepStrictEqual(errorsOf(headline(220)), []);
  assert.match(errorsOf(headline(221)).join(), /^3: .*221 characters.*220/);
  // With the first paragraph (57), the empty line (2) and the rest.
  const about = (n) => swap('I am looking for remote part-time work.', fill(n - 59));
  assert.deepStrictEqual(errorsOf(about(2600)), []);
  assert.match(errorsOf(about(2601)).join(), /^6: .*2601 characters.*2600/);
  // Bullet marks and line breaks count: 29 + 1 + 16 + 1 + 2 = 49 before the filler.
  const job = (n) => swap('Fixed the order screen', fill(n - 49));
  assert.deepStrictEqual(errorsOf(job(2000)), []);
  assert.match(errorsOf(job(2001)).join(), /^13: .*2001 characters.*2000/);
  const project = (n) => swap('Wrote the image pipeline in Rust.', fill(n));
  assert.deepStrictEqual(errorsOf(project(2000)), []);
  assert.match(errorsOf(project(2001)).join(), /2001 characters/);
  const club = (n) => swap('- Organised 4 events', `- ${fill(n - 2)}`);
  assert.deepStrictEqual(errorsOf(club(2000)), []);
  assert.match(errorsOf(club(2001)).join(), /2001 characters/);
});

test('sections: known names, once, not empty, entries only where they belong', () => {
  assert.match(errorsOf(swap('## About', '## Summary')).join(), /6: .*Headline, About, Experience, Projects, Volunteering, Skills/);
  assert.match(errorsOf(`${TEXT}\n## About\nAgain. <!-- P1.1 -->\n`).join(), /only once/);
  assert.match(errorsOf(`# Ayşe Örnek <!-- K1 -->\n## About\n## Headline\nStudent <!-- P1 -->\n`).join(), /^2: .*empty/);
  assert.match(errorsOf(`# Ayşe Örnek <!-- K1 -->\n## About\n`).join(), /^2: .*empty/);
  assert.match(errorsOf('# Ayşe Örnek <!-- K1 -->\n').join(), /no section/);
  assert.match(errorsOf(swap('## About\n', '## About\n### Me <!-- P1 -->\n')).join(), /^7: .*only under/);
  assert.match(errorsOf(swap('## Experience\n', '## Experience\nI tested. <!-- I1.1 -->\n')).join(), /^13: .*under an entry/);
  assert.deepStrictEqual(errorsOf('# Ayşe Örnek <!-- K1 -->\n## About\nI write tools. <!-- P1.1 -->\n'), []);
});

test('the headline is one plain line, and skills are single bullets', () => {
  assert.match(errorsOf(swap('\n## About', 'Second line <!-- P1 -->\n\n## About')).join(), /^5: .*one line/);
  assert.match(errorsOf(swap('Computer science', '- Computer science')).join(), /^4: .*one line/);
  assert.match(errorsOf(swap('- C++ <!-- B1 -->', 'C++ <!-- B1 -->')).join(), /one skill/);
  assert.match(errorsOf(swap('- C++ <!-- B1 -->', '- C++, C <!-- B1 B2 -->')).join(), /one skill/);
  assert.match(errorsOf(swap('- C++ <!-- B1 -->', '- Languages: C++ <!-- B1 -->')).join(), /one skill/);
});

test('no bold, link, contact line or uncited line', () => {
  assert.match(errorsOf(swap('- Wrote 12', '- **Wrote** 12')).join(), /15: .*bold/);
  assert.match(errorsOf(swap('- Wrote 12 tests', '- Wrote [12 tests](https://github.com/ayse-ornek)')).join(), /15: .*link/);
  assert.match(errorsOf(swap('### Foto Kutusu', '### **Foto Kutusu**')).join(), /bold/);
  assert.match(errorsOf(swap('<!-- K1 -->\n', '<!-- K1 -->\nayse@example.com <!-- K2 -->\n')).join(), /^2: .*before the first/);
  assert.match(errorsOf(swap('- Wrote 12 tests <!-- I1.1 -->', '- Wrote 12 tests')).join(), /no entry ID/);
  assert.match(errorsOf(swap('- Wrote 12 tests <!-- I1.1 -->', '- Wrote 12 tests <!-- - -->')).join(), /not an entry ID/);
  assert.match(errorsOf(swap('Wrote 12 tests', 'Wrote [kaç?] tests')).join(), /unfilled blank/);
});

test('claims need a source, as in a CV', () => {
  assert.deepStrictEqual(findings(swap('Wrote 12', 'Wrote 120')), ['not in the cited entries: 120']);
  assert.deepStrictEqual(findings(swap('3 people', '5 people')), ['not in the cited entries: 5']);
  assert.deepStrictEqual(findings(swap('Jul 2025', 'Jan 2025')), ['not in the cited entries: jan 2025']);
  assert.deepStrictEqual(findings(swap('<!-- P1.1 N1 -->', '<!-- P9 N1 -->')), ['P9 is not in the profile']);
  assert.deepStrictEqual(findings(swap('# Ayşe Örnek', '# Ayşe Başka')), ['the name differs from the profile']);
  assert.deepStrictEqual(findings(swap('<!-- K1 -->', '<!-- N1 -->')), ['the name and the contact line cite only K entries, not N1']);
  assert.deepStrictEqual(findings(swap('I write image tools in Rust.', 'See https://evil.example/x for tools.')), ['link is not in the profile: https://evil.example/x']);
});

test('skills are in the cited entries, whatever entry that is, and brackets add no level', () => {
  assert.deepStrictEqual(findings(swap('- C++ <!-- B1 -->', '- Java <!-- B1 -->')), ['skill is not in the cited entries: Java']);
  assert.deepStrictEqual(findings(swap('- C++ <!-- B1 -->', '- Go <!-- P1.1 -->')), ['skill is not in the cited entries: Go']);
  assert.deepStrictEqual(findings(swap('- C++ <!-- B1 -->', '- Rust <!-- P1.1 -->')), []);
  assert.deepStrictEqual(findings(swap('- C++ <!-- B1 -->', '- C++ (expert) <!-- B1 -->')), ['skill is not in the cited entries: expert']);
  assert.deepStrictEqual(findings(swap('- C++ <!-- B1 -->', '- C++ (orta) <!-- B1 -->')), []);
});

test('what the person said is a source, an ad is not', () => {
  assert.deepStrictEqual(findings(TEXT, ''), ['N1 is not in the notes', 'N1 is not in the notes']);
  assert.deepStrictEqual([...new Set(findings(TEXT, NOTES.replace('kişi, 2026-12-30:', '')))], ['N1 has no origin: start it with "kişi, <date>:"']);
  assert.deepStrictEqual([...new Set(findings(TEXT, NOTES.replace('kişi, 2026-12-30:', 'ilan:')))], ['N1 comes from an ad, which says nothing about the person']);
  assert.deepStrictEqual(findings(swap('I am looking for remote part-time work.', 'I have 30 projects.')), ['not in the cited entries: 30']);
});

test('the review list shows every line, and marks a line with two sentences', () => {
  const { review } = check(swap('- Wrote 12 tests', '- Wrote 12 tests. Led the team'), PROFILE, { kind: 'linkedin', notes: NOTES });
  assert.match(review.find((r) => r.line === 15).source, /^\(more than one sentence\?\)/);
  assert.strictEqual(review.filter((r) => /more than one/.test(r.source)).length, 1);
  assert.strictEqual(review.length, TEXT.split('\n').filter(Boolean).length);
});

test('CLI: check and text take a LinkedIn text, render does not', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-linkedin-'));
  const file = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };
  const run = (script, ...args) => spawnSync(process.execPath, [path.join(__dirname, script), ...args, '--kind', 'linkedin'], { encoding: 'utf8' });
  try {
    const [text, profile, notes] = [file('linkedin-en.md', TEXT), file('Profil.md', PROFILE), file('notlar.md', NOTES)];
    const good = run('check.js', text, profile, notes);
    assert.strictEqual(good.status, 0, good.stdout + good.stderr);
    assert.strictEqual(run('check.js', text, profile).status, 1); // N1 has no notes file
    const out = run('text.js', text);
    assert.strictEqual(out.status, 0, out.stderr);
    assert.strictEqual(out.stdout, linkedinText(TEXT));
    assert.strictEqual(run('text.js', file('bad.md', 'x')).status, 1);
    assert.strictEqual(run('render.js', text, '--lang', 'en').status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Rules that no test held: each of these failed to notice its rule being removed.
test('a job without its own entry is reported once, not again on its lines', () => {
  assert.deepStrictEqual(errorsOf(swap('Sep 2025 <!-- I1 -->', 'Sep 2025 <!-- P1 -->')).length, 1);
});

test('two skills with a semicolon, and text after a bullet', () => {
  assert.match(errorsOf(swap('- C++ <!-- B1 -->', '- C++; C <!-- B1 B2 -->')).join(), /one skill/);
  const { fields } = parseLinkedin(swap('- Fixed the order screen', 'Fixed the order screen'));
  assert.strictEqual(fields.find((f) => f.section === 'Experience').text, 'I worked on the order screen:\n- Wrote 12 tests\nFixed the order screen');
});

test('an entry does not reach into the next section', () => {
  assert.match(errorsOf(swap('## Projects\n', '## Projects\nI wrote tools. <!-- P1.1 -->\n')).join(), /^21: .*under an entry/);
});

test('errors come in line order', () => {
  const lines = parseLinkedin(swap('- C++ <!-- B1 -->', '- **C++** <!-- B1 -->').replace('Computer science student', 'x'.repeat(230))).errors.map((e) => e.line);
  assert.deepStrictEqual(lines, [...lines].sort((a, b) => a - b));
  assert.strictEqual(lines.length, 2);
});

// ---- findings of the review of PR 14 -------------------------------------------------

test('a bullet outside Skills is a sentence, not a skill list', () => {
  assert.deepStrictEqual(findings(swap('I write image tools in Rust. <!-- P1.1 -->', '- I write small tools in C++ <!-- B1 -->')), []);
  assert.deepStrictEqual(findings(swap('Wrote the image pipeline in Rust. <!-- P1.1 -->', '- Built it with C++ <!-- B1 -->')), []);
});

test('work of another job is refused also when the line cites both jobs', () => {
  for (const ids of ['I1 I2.1', 'I2.1 I1.1']) assert.match(errorsOf(swap('- Wrote 12 tests <!-- I1.1 -->', `- Served tables <!-- ${ids} -->`)).join(), /^15: .*the job it stands under/, ids);
  assert.deepStrictEqual(errorsOf(swap('- Wrote 12 tests <!-- I1.1 -->', '- Wrote 12 tests <!-- I1 I1.1 -->')), []);
});

test('a skill comes from the profile, not from a wish in the notes', () => {
  const notes = `${NOTES}- N2 kişi, 2026-12-30: Kubernetes öğrenmek istiyorum\n`;
  const skill = (ids) => findings(swap('- C++ <!-- B1 -->', `- Kubernetes <!-- ${ids} -->`), notes);
  for (const ids of ['N2', 'B1 N2']) assert.deepStrictEqual(skill(ids), ['skill is not in the cited entries: Kubernetes'], ids);
});

test('brackets alone are no skill, and hold nothing next to "Programming Language"', () => {
  const skill = (text) => findings(swap('- C (Programming Language) <!-- B2 -->', `- ${text} <!-- B2 -->`));
  assert.deepStrictEqual(skill('(Programming Language)'), ['skill is not in the cited entries: (Programming Language)']);
  assert.deepStrictEqual(skill('C (expert programming language)'), ['skill is not in the cited entries: expert programming language']);
  assert.deepStrictEqual(skill('Programming Language'), ['skill is not in the cited entries: Programming Language']);
});

test('a paragraph line with two sentences is marked', () => {
  const { review } = check(swap('I write image tools in Rust.', 'I write image tools in Rust. I led a team.'), PROFILE, { kind: 'linkedin', notes: NOTES });
  assert.match(review.find((r) => r.line === 7).source, /^\(more than one sentence\?\)/);
});
