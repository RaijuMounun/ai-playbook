// Run: node --test plugins/career/scripts/letter.test.js
// Cover letters: format, evidence check, text to paste, and files.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseLetter } = require('./letter-format.js');
const { check } = require('./check.js');
const { letterText } = require('./text.js');
const { build, findEdge, html } = require('./render.js');
const { readDocx } = require('./read-docx.js');
const { unzip } = require('./zip.js');

// Made-up person and company.
const PROFILE = `# Profil
- K1 Ad soyad: Ayşe Örnek
- K2 E-posta: ayse@example.com
- K3 Telefon: +90 555 000 00 00
- K5 Bağlantılar: https://github.com/ayse-ornek
### P1 · Foto Kutusu
- Tarih: 2026-03 – 2026-06
- P1.1 Görüntü hattını Rust ile yazdı, 3 kişi kullandı
`;
const NOTES = `# Notlar
Ayşe 2026-12-30 günü başvurdu.
- P1 bu satır bir profil kaydı değil
## Kaynaklar
- N1 ilan: Yazılım Stajyeri, ilan no 4821; en az 5 yıl deneyim; görüntü işleme ekibi
- N2 kişi, 2026-12-30: 2 yıldır uygulamalarını kullanıyorum
`;
const LETTER = `# Ayşe Örnek <!-- K1 -->
ayse@example.com | +90 555 000 00 00 <!-- K2 K3 -->
İzmir, 30 Aralık 2026 <!-- - -->
Örnek Yazılım A.Ş. <!-- - -->
Deneme Cad. 5, 35000 İzmir <!-- - -->

## Yazılım Stajyeri başvurusu, ilan no 4821 <!-- N1 -->
Sayın Yetkili, <!-- - -->

Görüntü işleme ekibiniz için staja başvuruyorum. <!-- N1 -->
Kendi projem [Foto Kutusu](https://github.com/ayse-ornek) için görüntü hattını Rust ile yazdım. <!-- P1.1 K5 -->
Onu 3 kişi kullandı. <!-- P1.1 -->

Uygulamalarınızı 2 yıldır kullanıyorum. <!-- N2 -->
Zaman ayırdığınız için teşekkür ederim. <!-- - -->

Saygılarımla, <!-- - -->
`;
const formatErrors = (text) => parseLetter(text).errors.map((e) => `${e.line}: ${e.message}`);
const findings = (letter, notes = NOTES) => check(letter, PROFILE, { kind: 'letter', notes }).findings.map((f) => f.message);
const swap = (from, to) => { assert.ok(LETTER.includes(from), from); return LETTER.replace(from, to); };
const edge = findEdge();
const pdfSkip = !edge ? 'Edge not found' : spawnSync('pdftotext', ['-v']).error ? 'pdftotext not found' : false;

test('the sample letter has no findings', () => {
  assert.deepStrictEqual(formatErrors(LETTER), []);
  assert.deepStrictEqual(findings(LETTER), []);
});

test('lines without an empty line between them are one paragraph', () => {
  assert.deepStrictEqual(parseLetter(LETTER).blocks.map((b) => [b.type, b.runs.map((r) => r.text).join('')]), [
    ['address', 'İzmir, 30 Aralık 2026'],
    ['address', 'Örnek Yazılım A.Ş.'],
    ['address', 'Deneme Cad. 5, 35000 İzmir'],
    ['subject', 'Yazılım Stajyeri başvurusu, ilan no 4821'],
    ['text', 'Sayın Yetkili,'],
    ['text', 'Görüntü işleme ekibiniz için staja başvuruyorum. Kendi projem Foto Kutusu için görüntü hattını Rust ile yazdım. Onu 3 kişi kullandı.'],
    ['text', 'Uygulamalarınızı 2 yıldır kullanıyorum. Zaman ayırdığınız için teşekkür ederim.'],
    ['signoff', 'Saygılarımla,'],
    ['signoff', 'Ayşe Örnek'],
  ]);
});

test('"-" is refused on a sentence, and on a claim in any place that allows it', () => {
  const claim = 'I led a team of engineers.';
  assert.match(formatErrors(swap('Onu 3 kişi kullandı. <!-- P1.1 -->', `${claim} <!-- - -->`))[0], /^12: .*only the salutation, a listed closing sentence and the sign-off/);
  assert.match(formatErrors(swap('Sayın Yetkili,', claim)).join(), /8: a salutation/);
  assert.match(formatErrors(swap('Saygılarımla,', claim)).join(), /17: the letter must end with a sign-off/);
  assert.match(formatErrors(swap('Örnek Yazılım A.Ş.', claim)).join(), /4: an address line/);
  assert.match(formatErrors(swap('Zaman ayırdığınız için teşekkür ederim.', claim)).join(), /15: /);
  assert.match(formatErrors(swap('Uygulamalarınızı 2 yıldır kullanıyorum. <!-- N2 -->', 'Zaman ayırdığınız için teşekkür ederim. <!-- - -->')).join(), /14: /);
});

test('salutations and sign-offs of the four countries pass, near misses do not', () => {
  for (const s of ['Sayın Yetkili,', 'Sayın Ali Can Örnek,', 'Merhaba,', 'Dear Ms O’Neil-Smith,', 'Dear Sir or Madam,', 'Dear Hiring Team,', 'Dear Dr. Sample,', 'Hello Sam,']) assert.deepStrictEqual(formatErrors(swap('Sayın Yetkili,', s)), [], s);
  for (const s of ['Sayın Yetkili', 'Yetkiliye,', 'Merhaba, Rust biliyorum,', 'Dear Hiring Team I have 5 years,', 'Dear a b c d e f g h,', 'Dearest Team,', 'Sayınız Yetkili,']) assert.notDeepStrictEqual(formatErrors(swap('Sayın Yetkili,', s)), [], s);
  for (const s of ['Saygılarımla', 'İyi çalışmalar,', 'Yours sincerely,', 'Yours faithfully,', 'Sincerely,', 'Kind regards,']) assert.deepStrictEqual(formatErrors(swap('Saygılarımla,', s)), [], s);
  assert.notDeepStrictEqual(formatErrors(swap('Saygılarımla,', 'Rust uzmanı olarak saygılarımla,')), []);
});

test('the closing sentence may share the block of the sign-off, and may be left out', () => {
  const thanks = 'Zaman ayırdığınız için teşekkür ederim. <!-- - -->\n';
  const moved = LETTER.replace(thanks, '').replace('Saygılarımla,', `${thanks}Saygılarımla,`);
  assert.deepStrictEqual(formatErrors(moved), []);
  assert.deepStrictEqual(parseLetter(moved).blocks.slice(-3).map((b) => b.type), ['text', 'signoff', 'signoff']);
  assert.deepStrictEqual(formatErrors(LETTER.replace(thanks, '')), []);
});

test('above the subject: one date and at most four short address lines', () => {
  for (const d of ['30.12.2026', 'İzmir, 30.12.2026', 'London, 30 December 2026', 'December 30, 2026', '2026-12-30']) assert.deepStrictEqual(formatErrors(swap('İzmir, 30 Aralık 2026', d)), [], d);
  const lines = (n, text = 'Deneme Cad. 5') => swap('Örnek Yazılım A.Ş. <!-- - -->\n', `${text} <!-- - -->\n`.repeat(n));
  assert.deepStrictEqual(formatErrors(lines(3)), []); // and the fourth is in the sample
  assert.match(formatErrors(lines(4)).join(), /at most four address lines/);
  assert.deepStrictEqual(formatErrors(lines(1, 'x'.repeat(60))), []);
  assert.notDeepStrictEqual(formatErrors(lines(1, 'x'.repeat(61))), []);
  assert.match(formatErrors(swap('Örnek Yazılım A.Ş.', '29.12.2026')).join(), /only one date/);
  assert.match(formatErrors(swap('Örnek Yazılım A.Ş. <!-- - -->', 'Örnek Yazılım A.Ş. <!-- N1 -->')).join(), /4: .*marked/);
});

test('what is missing or not allowed is an error', () => {
  const without = (part) => formatErrors(swap(part, '')).join('\n');
  assert.match(without('ayse@example.com | +90 555 000 00 00 <!-- K2 K3 -->\n'), /contact line/);
  assert.match(without('## Yazılım Stajyeri başvurusu, ilan no 4821 <!-- N1 -->\n'), /subject/);
  assert.match(without(LETTER.slice(LETTER.indexOf('Görüntü işleme'), LETTER.indexOf('Saygılarımla'))), /no sentence/);
  assert.match(formatErrors('').join(), /empty/);
  assert.match(formatErrors(swap('Onu 3 kişi kullandı. <!-- P1.1 -->', 'Onu 3 kişi kullandı.')).join(), /no entry ID/);
  assert.match(formatErrors(swap('Onu 3 kişi', '**Onu** 3 kişi')).join(), /bold/);
  assert.match(formatErrors(swap('Onu 3 kişi', '- Onu 3 kişi')).join(), /plain sentences/);
  assert.match(formatErrors(swap('Onu 3 kişi', '### Onu 3 kişi')).join(), /heading/);
  assert.match(formatErrors(swap('Onu 3 kişi', '## Onu 3 kişi')).join(), /only one subject/);
  assert.match(formatErrors(swap('Onu 3 kişi', 'Onu [kaç?] kişi')).join(), /unfilled blank/);
  assert.match(formatErrors(swap('Onu 3 kişi', 'Onu\u200B 3 kişi')).join(), /invisible/);
  assert.match(formatErrors(swap('ilan no 4821 <!-- N1 -->', 'ilan no 4821 <!-- - -->')).join(), /subject needs/);
  assert.match(formatErrors(swap('<!-- P1.1 K5 -->', '<!-- P1.1 - -->')).join(), /not an entry ID/);
});

test('numbers in the subject and the text need a source', () => {
  assert.deepStrictEqual(findings(swap('ilan no 4821', 'ilan no 4822')), ['not in the cited entries: 4822']);
  assert.deepStrictEqual(findings(swap('Onu 3 kişi', 'Onu 30 kişi')), ['not in the cited entries: 30']);
  assert.deepStrictEqual(findings(swap('2 yıldır', '4 yıldır')), ['not in the cited entries: 4']);
});

test('a number that only the ad states cannot describe the person', () => {
  const letter = (ids) => swap('Onu 3 kişi kullandı. <!-- P1.1 -->', `Rust ile 5 yıl çalıştım. <!-- ${ids} -->`);
  assert.deepStrictEqual(findings(letter('P1.1 N1')), ['only the ad states this, on a line about the person: 5']);
  assert.deepStrictEqual(findings(letter('N2 N1')), ['only the ad states this, on a line about the person: 5']);
  const { findings: none, review } = check(letter('N1'), PROFILE, { kind: 'letter', notes: NOTES });
  assert.deepStrictEqual(none, []);
  assert.match(review.find((r) => r.line === 12).source, /^\(about the employer only\?\)/);
  assert.doesNotMatch(review.find((r) => r.line === 14).source, /employer only/);
});

test('N entries come from the notes, with an origin; other entries only from the profile', () => {
  assert.deepStrictEqual(findings(LETTER, NOTES.replace('- N2 kişi, 2026-12-30:', '- N2')), ['N2 has no origin: start it with "ilan:" or "kişi, <date>:"']);
  assert.deepStrictEqual(findings(LETTER, NOTES.replace('- N2', '- N3')), ['N2 is not in the notes']);
  assert.deepStrictEqual(findings(LETTER, `${NOTES}- N2 ilan: x\n`), ['notes: N2 is used twice']);
  assert.deepStrictEqual(findings(swap('<!-- P1.1 K5 -->', '<!-- P9 K5 -->')), ['P9 is not in the profile']);
  assert.ok(findings(LETTER, '').includes('N1 is not in the notes'));
  // The line "- P1 ..." in the notes neither supports a claim nor clashes with the profile.
  assert.deepStrictEqual(check(LETTER.replace(/N1|N2/g, 'P1'), PROFILE, { kind: 'letter', notes: NOTES }).findings.map((f) => f.message), ['not in the cited entries: 4821', 'not in the cited entries: 2']);
});

test('contact details, name and links are checked as in a CV', () => {
  assert.deepStrictEqual(findings(swap('ayse@example.com |', 'ayse@example.org |')), ['contact detail is not in the cited entries: ayse@example.org']);
  assert.deepStrictEqual(findings(swap('# Ayşe Örnek', '# Ayşe Başka')), ['the name differs from the profile']);
  assert.deepStrictEqual(findings(swap('(https://github.com/ayse-ornek)', '(https://github.com/baska)')), ['link is not in the profile: https://github.com/baska']);
});

test('lines that claim nothing are in the review list', () => {
  const { review } = check(LETTER, PROFILE, { kind: 'letter', notes: NOTES });
  assert.deepStrictEqual(review.filter((r) => r.source === '(claims nothing)').map((r) => r.line), [3, 4, 5, 8, 15, 17]);
});

test('text to paste: subject apart, no contact line or address, links written out', () => {
  assert.deepStrictEqual(letterText(LETTER), {
    subject: 'Yazılım Stajyeri başvurusu, ilan no 4821',
    body: `Sayın Yetkili,

Görüntü işleme ekibiniz için staja başvuruyorum. Kendi projem Foto Kutusu (https://github.com/ayse-ornek) için görüntü hattını Rust ile yazdım. Onu 3 kişi kullandı.

Uygulamalarınızı 2 yıldır kullanıyorum. Zaman ayırdığınız için teşekkür ederim.

Saygılarımla,
Ayşe Örnek`,
    words: 30,
  });
  const bare = letterText(swap('[Foto Kutusu](https://github.com/ayse-ornek)', '[github.com/ayse-ornek](https://github.com/ayse-ornek)'));
  assert.match(bare.body, /projem github\.com\/ayse-ornek için/);
  assert.throws(() => letterText(swap('Saygılarımla,', 'Rust,')), /format errors/);
});

test('.docx: letter text, one paragraph per block, no CV heading or title', () => {
  const { word, notes } = build(LETTER, 'tr', null, undefined, { kind: 'letter' });
  assert.deepStrictEqual(readDocx(word).text.split('\n').slice(0, 9), [
    'Ayşe Örnek', 'ayse@example.com | +90 555 000 00 00', 'İzmir, 30 Aralık 2026', 'Örnek Yazılım A.Ş.', 'Deneme Cad. 5, 35000 İzmir',
    'Yazılım Stajyeri başvurusu, ilan no 4821', 'Sayın Yetkili,',
    'Görüntü işleme ekibiniz için staja başvuruyorum. Kendi projem Foto Kutusu için görüntü hattını Rust ile yazdım. Onu 3 kişi kullandı.',
    'Uygulamalarınızı 2 yıldır kullanıyorum. Zaman ayırdığınız için teşekkür ederim.',
  ]);
  const files = unzip(word);
  const doc = files.get('word/document.xml').toString();
  assert.doesNotMatch(doc, /"Heading\d"|<!--|N1/);
  for (const [, id] of doc.matchAll(/<w:pStyle w:val="(\w+)"/g)) assert.ok(files.get('word/styles.xml').toString().includes(`w:styleId="${id}"`), id);
  assert.match(files.get('docProps/core.xml').toString(), /<dc:title>Ayşe Örnek - Ön yazı</);
  assert.match(unzip(build(LETTER, 'en', null, undefined, { kind: 'letter' }).word).get('docProps/core.xml').toString(), / - Cover letter</);
  assert.deepStrictEqual(notes, ['PDF not written: Microsoft Edge was not found']);
  assert.throws(() => build(swap('Saygılarımla,', 'Rust,'), 'tr', null, undefined, { kind: 'letter' }), /the letter has format errors/);
});

test('a letter longer than one page is noted', () => {
  const pdf = (n) => () => ({ pdf: Buffer.from('/Type /Page\n'.repeat(n)), text: null });
  const notes = (n) => build(LETTER, 'tr', 'edge', pdf(n), { kind: 'letter' }).notes.join('\n');
  assert.match(notes(2), /longer than one page/);
  assert.doesNotMatch(notes(1), /longer than one page/);
});

test('PDF: letter text on one page', { skip: pdfSkip }, () => {
  const { pdf, pages, notes } = build(LETTER, 'tr', edge, undefined, { kind: 'letter' });
  assert.ok(pdf.length > 1000);
  assert.strictEqual(pages, 1);
  assert.deepStrictEqual(notes, ['1 page(s) in the PDF; the .docx may break pages differently']);
});

test('CLI: check, text and render take a letter; wrong options are refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-letter-'));
  const file = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };
  const run = (script, ...args) => spawnSync(process.execPath, [path.join(__dirname, script), ...args], { encoding: 'utf8' });
  try {
    const [letter, profile, notes] = [file('on-yazi.md', LETTER), file('Profil.md', PROFILE), file('notlar.md', NOTES)];
    const good = run('check.js', letter, profile, notes, '--kind', 'letter');
    assert.strictEqual(good.status, 0, good.stdout + good.stderr);
    assert.strictEqual(run('check.js', letter, profile, '--kind', 'letter').status, 1); // N1 has no notes file
    assert.strictEqual(run('check.js', letter, profile, notes).status, 2); // a CV has no notes
    assert.strictEqual(run('check.js', letter, profile, notes, '--kind', 'poem').status, 2);
    assert.strictEqual(run('check.js', letter, profile, path.join(dir, 'none.md'), '--kind', 'letter').status, 2);

    const text = run('text.js', letter, '--kind', 'letter');
    assert.strictEqual(text.status, 0, text.stderr);
    assert.match(text.stdout, /^Subject: Yazılım Stajyeri başvurusu, ilan no 4821\n\nSayın Yetkili,\n/);
    assert.ok(text.stdout.endsWith('Saygılarımla,\nAyşe Örnek\n'));
    assert.match(text.stderr, /^note: 30 words\n$/);
    assert.strictEqual(run('text.js', letter).status, 2);
    assert.strictEqual(run('text.js', file('bad.md', 'x'), '--kind', 'letter').status, 1);

    assert.strictEqual(run('render.js', letter, '--lang', 'tr', '--kind', 'letter', '--accent', '1B4332', '--out', path.join(dir, 'x')).status, 2);
    assert.strictEqual(run('render.js', letter, '--lang', 'tr', '--kind', 'poem').status, 2);
    const made = run('render.js', letter, '--lang', 'tr', '--kind', 'letter');
    assert.strictEqual(made.status, 0, made.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'on-yazi.docx')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('HTML: a letter has no section heading, and its text is escaped', () => {
  const { nodes, blocks } = parseLetter(swap('Onu 3 kişi', 'R&D <3 kişi'));
  const page = html([...nodes.slice(0, 2), ...blocks], 'tr', { kind: 'letter' });
  assert.doesNotMatch(page, /<h2>|<script/);
  assert.match(page, /R&amp;D &lt;3 kişi/);
  assert.match(page, /<title>Ayşe Örnek - Ön yazı<\/title>/);
});

// ---- findings of the review of PR 9 --------------------------------------------------

const ONU = 'Onu 3 kişi kullandı. <!-- P1.1 -->';
const line12 = (text, ids) => swap(ONU, `${text} <!-- ${ids} -->`);

test('the date of an answer is not a fact about the person', () => {
  assert.deepStrictEqual(findings(line12('30 projede çalıştım.', 'N2')), ['not in the cited entries: 30']);
  assert.deepStrictEqual(findings(line12('Rust ile 30 proje yaptım.', 'N2 P1.1')), ['not in the cited entries: 30']);
  assert.deepStrictEqual(findings(line12('Bunu 2026 yılından beri yapıyorum.', 'N2')), ['not in the cited entries: 2026']);
});

test('an origin is exactly "ilan:" or "kişi, <date>:", in any case', () => {
  const origin = (text) => findings(line12('Rust ile çalıştım.', 'N3'), `${NOTES}- N3 ${text}\n`);
  for (const ok of ['ilan: x', 'İlan: x', 'İLAN: x', 'kişi, 2026-12-30: x', 'KİŞİ, 2026-12-30: x']) assert.deepStrictEqual(origin(ok), [], ok);
  for (const bad of ['Kişi sayısı: 5', 'kişi: x', 'kişi, dün: x', 'ilanda yazan: x', 'ilan x']) assert.match(origin(bad).join(), /^N3 has no origin/, bad);
});

test('name and contact come from K entries only', () => {
  const notes = `${NOTES}- N3 ilan: Mehmet Sahte, hr@corp.example\n`;
  assert.deepStrictEqual(findings(swap('# Ayşe Örnek <!-- K1 -->', '# Mehmet Sahte <!-- N3 -->'), notes), ['the name and the contact line cite only K entries, not N3']);
  assert.deepStrictEqual(findings(swap('ayse@example.com | +90 555 000 00 00 <!-- K2 K3 -->', 'hr@corp.example <!-- N3 -->'), notes), ['the name and the contact line cite only K entries, not N3']);
});

test('a link needs the profile or a cited note, and an ad link is not the person\'s', () => {
  const url = 'https://corp.example/urun';
  const link = (ids, notes) => findings(line12(`Kendi projem [Ürün](${url}).`, ids), notes);
  const missing = [`link is not in the profile: ${url}`];
  assert.deepStrictEqual(link('P1.1', `${NOTES}\nSerbest not: ${url}\n`), missing);
  assert.deepStrictEqual(link('P1.1', `${NOTES}- N3 kişi, 2026-12-30: ${url}\n`), missing); // not cited
  assert.deepStrictEqual(link('P1.1 N3', `${NOTES}- N3 ilan: ${url}\n`), missing);
  assert.deepStrictEqual(link('N3', `${NOTES}- N3 ilan: ${url}\n`), []);
  assert.deepStrictEqual(link('P1.1 N3', `${NOTES}- N3 kişi, 2026-12-30: ${url}\n`), []);
  assert.deepStrictEqual(findings(line12(`Projem ${url} adresinde.`, 'P1.1 N3'), `${NOTES}- N3 ilan: ${url}\n`), missing);
});

test('a line that claims nothing holds no link', () => {
  assert.match(formatErrors(swap('Sayın Yetkili,', 'Dear [Team](https://evil.example),')).join(), /8: a line that claims nothing cannot hold a link/);
  assert.match(formatErrors(swap('Örnek Yazılım A.Ş.', '[portfolyom](https://evil.example)')).join(), /4: a line that claims nothing cannot hold a link/);
  assert.match(formatErrors(swap('Saygılarımla,', '[Saygılarımla](https://evil.example),')).join(), /17: a line that claims nothing cannot hold a link/);
});

test('a salutation holds no number word, and common double forms pass', () => {
  assert.deepStrictEqual(findings(swap('Sayın Yetkili,', 'Dear Hiring Team I have five years,')), ['a salutation states a number: 5']);
  assert.deepStrictEqual(findings(swap('Sayın Yetkili,', 'Merhaba beş yıldır Rust ekibi yönetiyorum,')), ['a salutation states a number: 5']);
  for (const s of ['Dear Sir/Madam,', 'Dear Ms Smith & Mr Jones,']) assert.deepStrictEqual(findings(swap('Sayın Yetkili,', s)), [], s);
});

test('company forms with a full stop are address lines', () => {
  for (const a of ['Acme Corp.', 'Rossi S.p.A.', 'Deneme Ltd. Şti.', 'Sample Inc.', 'Sample Co.']) assert.deepStrictEqual(formatErrors(swap('Örnek Yazılım A.Ş.', a)), [], a);
});

test('a line with more than one sentence is marked for review', () => {
  const { review } = check(line12('Bir ekip yönettim. Onu 3 kişi kullandı.', 'P1.1'), PROFILE, { kind: 'letter', notes: NOTES });
  assert.match(review.find((r) => r.line === 12).source, /^\(more than one sentence\?\)/);
  assert.strictEqual(review.filter((r) => /more than one/.test(r.source)).length, 1);
});

test('text to paste: a www or email label is not written twice', () => {
  const body = (link) => letterText(swap('[Foto Kutusu](https://github.com/ayse-ornek)', link)).body;
  assert.match(body('[www.ornek.com](https://www.ornek.com)'), /projem www\.ornek\.com için/);
  assert.match(body('[ayse@example.com](mailto:ayse@example.com)'), /projem ayse@example\.com için/);
  assert.match(body('[Yazın](mailto:ayse@example.com)'), /projem Yazın \(ayse@example\.com\) için/);
});

// Rules that no test held: each of these failed to notice its rule being removed.
test('the salutation stands alone even without an empty line after it', () => {
  const tight = swap('Sayın Yetkili, <!-- - -->\n\n', 'Sayın Yetkili, <!-- - -->\n');
  assert.deepStrictEqual(parseLetter(tight).blocks, parseLetter(LETTER).blocks);
});

test('salutation and sign-off carry "-", not an entry', () => {
  assert.match(formatErrors(swap('Sayın Yetkili, <!-- - -->', 'Sayın Yetkili, <!-- N1 -->')).join(), /8: a salutation/);
  assert.match(formatErrors(swap('Saygılarımla, <!-- - -->', 'Saygılarımla, <!-- N1 -->')).join(), /17: the letter must end/);
});

test('indentation, a missing name and a byte order mark', () => {
  assert.match(formatErrors(swap('Onu 3', ' Onu 3')).join(), /indented/);
  assert.match(formatErrors(`Merhaba <!-- - -->\n${LETTER}`).join(), /must start with "# <name>"/);
  assert.deepStrictEqual(formatErrors(`\uFEFF${LETTER}`), []);
});

test('a number nobody states is reported once on a mixed line; the subject gets no employer mark', () => {
  assert.deepStrictEqual(findings(line12('Rust ile 7 yıl çalıştım.', 'P1.1 N1')), ['not in the cited entries: 7']);
  const { review } = check(LETTER, PROFILE, { kind: 'letter', notes: NOTES });
  assert.doesNotMatch(review.find((r) => r.line === 7).source, /employer only/);
});
