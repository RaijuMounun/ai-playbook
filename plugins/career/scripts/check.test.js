// Run: node --test plugins/career/scripts/check.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { check, quantities } = require('./check.js');

// Made-up person.
const PROFILE = `# Profil
## Kişisel bilgiler
- K1 Ad soyad: Ayşe Örnek
- K2 E-posta: ayse@example.com
- K3 Telefon: +90 555 000 00 00
- K4 Şehir: İstanbul
- K5 Bağlantılar: https://github.com/ayse-ornek · https://ayse.example.com

## Projeler
### P1 · Foto Kutusu
- Tür: kişisel proje · Tarih: 2026-03 – 2026-06 · Link: https://github.com/ayse-ornek/foto
- Rol: tek geliştirici
- P1.1 Görüntü hattını Rust ile yazdı, %40 daha hızlı
  (10 bin görselle ölçüldü)
- P1.2 Üç kişilik ekipte test etti
### P2 · Zıpla
- Tür: oyun · Tarih: 2025-01 – devam
- P2.1 UE5 C++ ile yaptı

## Beceriler
- B1 Rust: orta, P1
- B2 C++: temel, P2
- B3 JavaScript: temel
`;

const CV = `# Ayşe Örnek <!-- K1 -->
ayse@example.com | +90 555 000 00 00 | Istanbul | [github.com/ayse-ornek](https://github.com/ayse-ornek) <!-- K2 K3 K4 K5 -->

## Projects
### Foto Kutusu | Personal project | Mar 2026 – Jun 2026 <!-- P1 -->
- Wrote the image pipeline in **Rust**, 40% faster on 10,000 images. <!-- P1.1 -->
### Zıpla | Game | January 2025 – Present <!-- P2 -->
- Built with UE5 C++. <!-- P2.1 -->

## Skills
- Languages: Rust (intermediate), C++ <!-- B1 B2 -->
`;

const messages = (cv, profile = PROFILE) => check(cv, profile).findings.map((f) => f.message);
const swap = (from, to) => {
  assert.ok(CV.includes(from), `fixture has no "${from}"`);
  return messages(CV.replace(from, to));
};

test('a CV that follows its profile has no findings', () => {
  assert.deepStrictEqual(messages(CV), []);
});

test('a line without an ID, or with an unknown or malformed ID, is reported', () => {
  assert.deepStrictEqual(swap(' <!-- P2.1 -->', ''), ['no entry ID at the end of the line']);
  assert.deepStrictEqual(swap('<!-- P2.1 -->', '<!-- P2.9 -->'), ['P2.9 is not in the profile']);
  assert.match(swap('<!-- P2.1 -->', '<!-- todo -->').join(), /"todo" is not an entry ID/);
});

test('an entry heading needs an ID too', () => {
  assert.deepStrictEqual(swap(' <!-- P1 -->', ''), ['no entry ID at the end of the line']);
});

test('an invented number is reported, also when written as a word', () => {
  assert.deepStrictEqual(swap('40% faster', '60% faster'), ['not in the cited entries: 60%']);
  assert.deepStrictEqual(swap('on 10,000 images', 'on 20k images'), ['not in the cited entries: 20k']);
  assert.deepStrictEqual(swap('Built with', 'Doubled sales with'), ['not in the cited entries: doubled']);
});

test('a percentage is not supported by the same plain number', () => {
  assert.deepStrictEqual(swap('Built with UE5 C++', 'Cut time 5% in UE5 C++'), ['not in the cited entries: 5%']);
});

test('a number from another entry does not support the line', () => {
  assert.deepStrictEqual(swap('Built with UE5 C++', 'Built with UE5 C++, 40% faster'), ['not in the cited entries: 40%']);
});

test('a number word matches the digit, in either language', () => {
  const cv = CV.replace('## Skills', '- Tested in a team of 3. <!-- P1.2 -->\n## Skills');
  assert.deepStrictEqual(messages(cv), []);
});

test('dates: a changed month, an invented month and a false "Present" are reported', () => {
  assert.deepStrictEqual(swap('Mar 2026', 'Jan 2026'), ['not in the cited entries: jan 2026']);
  assert.deepStrictEqual(swap('Jun 2026', 'Present'), ['not in the cited entries: present']);
  assert.deepStrictEqual(messages(CV, PROFILE.replace('2025-01', '2025')), ['not in the cited entries: january 2025']);
});

test('dates: formats and languages compare equal, and a bare year is supported by a month', () => {
  for (const d of ['Mart 2026 – Haziran 2026', '03/2026 – 06/2026', 'Mar – Jun 2026', '2026']) assert.deepStrictEqual(swap('Mar 2026 – Jun 2026', d), [], d);
});

test('a skill the cited entries do not name is reported', () => {
  assert.deepStrictEqual(swap('Rust (intermediate), C++', 'Rust, Kubernetes'), ['skill is not in the cited entries: Kubernetes']);
});

test('a skill must match as a whole term', () => {
  assert.deepStrictEqual(swap('C++ <!-- B1 B2', 'C <!-- B1 B2'), ['skill is not in the cited entries: C']);
  assert.deepStrictEqual(swap('C++ <!-- B1 B2', 'Java <!-- B1 B3'), ['skill is not in the cited entries: Java']);
});

test('a link or contact detail that is not in the profile is reported', () => {
  assert.deepStrictEqual(swap('](https://github.com/ayse-ornek)', '](https://github.com/ayse)'), ['link is not in the profile: https://github.com/ayse']);
  assert.deepStrictEqual(swap('ayse@example.com', 'ayse@example.org'), ['contact detail is not in the cited entries: ayse@example.org']);
  assert.deepStrictEqual(swap('000 00 00', '000 00 01'), ['contact detail is not in the cited entries: +90 555 000 00 01']);
  assert.deepStrictEqual(swap('# Ayşe Örnek', '# Ayşe Başka'), ['the name differs from the profile']);
});

test('a birth date in the contact line may be written in another format, but not changed', () => {
  const profile = PROFILE.replace('- K4 ', '- K6 Doğum tarihi: 2003-03-15\n- K4 ');
  const withDate = (d) => messages(CV.replace('| Istanbul', `| Doğum tarihi: ${d} | Tel: +90 (555) 000-00-00 | Istanbul`).replace('K4 K5', 'K4 K5 K6'), profile);
  for (const d of ['15.03.2003', '15 March 2003', '2003']) assert.deepStrictEqual(withDate(d), [], d);
  assert.deepStrictEqual(withDate('16.03.2003'), ['contact detail is not in the cited entries: 16.03.2003']);
});

test('constructs outside the grammar are reported', () => {
  const add = (line) => messages(`${CV}${line}\n`).join('; ');
  assert.match(add('| a | b | <!-- P1 -->'), /no table/);
  assert.match(add('1. one <!-- P1 -->'), /numbered list/);
  assert.match(add('- <span style="color:white">x</span> <!-- P1 -->'), /HTML is not allowed/);
  assert.match(add('- ![x](https://ayse.example.com) <!-- P1 -->'), /images are not allowed/);
  assert.match(add('- hid\u200Bden <!-- P1 -->'), /invisible character/);
  assert.match(add('#### deep <!-- P1 -->'), /only #, ## and ###/);
  assert.match(add('- an *italic* word <!-- P1 -->'), /only \*\*bold\*\*/);
  assert.match(add('# Second Name <!-- K1 -->'), /only once/);
  assert.match(add('  - indented <!-- P1 -->'), /indented/);
  assert.match(add('- a `code` word <!-- P1 -->'), /code marks/);
  assert.match(add('### a | b | 2026 | c <!-- P1 -->'), /at most/);
  assert.match(add('## Extra <!-- P1 -->'), /section title carries no ID/);
  assert.match(messages('# Ayşe Örnek <!-- K1 -->\nIstanbul <!-- K4 -->\n- early <!-- P1 -->\n').join(), /before the first/);
  assert.match(add('- [x](http://ayse.example.com) <!-- P1 -->'), /must start with https/);
});

test('a line that cites a whole entry may use its sub-items', () => {
  assert.deepStrictEqual(swap('## Projects', '## Summary\nMade an image pipeline 40% faster. <!-- P1 -->\n## Projects'), []);
});

test('a link written as plain text is checked too', () => {
  assert.deepStrictEqual(swap('Built with', 'See https://evil.example.com, built with'), ['link is not in the profile: https://evil.example.com']);
  assert.deepStrictEqual(swap('Built with', 'See https://ayse.example.com, built with'), []);
});

test('letter case and dotless i do not matter', () => {
  assert.deepStrictEqual(messages(CV.replace('C++ <!-- B1 B2', 'yazilim <!-- B1 B4'), `${PROFILE}- B4 YAZILIM (yazılım): temel\n`), []);
  assert.deepStrictEqual(messages(CV.replace('C++ <!-- B1 B2', 'yazilim <!-- B1 B4'), `${PROFILE}- B4 Yazılım: temel\n`), []);
});

test('only a bullet that cites nothing but skills is read as a skills line', () => {
  assert.deepStrictEqual(swap('Built with UE5 C++. <!-- P2.1 -->', 'Stack: UE5, gameplay code <!-- P2.1 B2 -->'), []);
});

test('text under a plain heading does not belong to the entry above it', () => {
  assert.deepStrictEqual(messages(CV.replace('Built with', '40% faster, built with'), `${PROFILE.replace('## Beceriler', '## Notlar\n- %40 hedefi\n## Beceriler')}`), ['not in the cited entries: 40%']);
});

test('an unfilled blank is reported', () => {
  assert.match(swap('Built with', 'Built for [kaç kullanıcı?] with').join(), /unfilled blank: \[kaç kullanıcı\?\]/);
});

test('name, contact line and first section are required', () => {
  assert.match(messages('## Projects\n').join(), /must start with/);
  assert.match(messages('# Ayşe Örnek <!-- K1 -->\n## Projects\n').join(), /no contact line/);
  assert.match(messages('').join(), /empty/);
});

test('a profile that uses an ID twice, or puts a sub-item under the wrong entry, is reported', () => {
  assert.match(messages(CV, `${PROFILE}- B1 Go: temel\n`).join(), /B1 is used twice/);
  assert.match(messages(CV, `${PROFILE}- P1.3 kayıp\n`).join(), /P1\.3 is not under P1/);
});

test('a comment in the profile is not a source', () => {
  assert.deepStrictEqual(messages(CV, PROFILE.replace('%40 daha hızlı', '<!-- %40 --> daha hızlı')), ['not in the cited entries: 40%']);
});

test('every content line is listed with its source for the review', () => {
  const { review } = check(CV, PROFILE);
  assert.strictEqual(review.length, 9);
  assert.match(review.find((r) => r.ids[0] === 'P1.1').source, /Rust ile yazdı.*kişisel proje/);
});

// Findings of the PR 9 review: false claims that passed, and honest lines that were rejected.
const bullet = (text, id = 'P2.1', profile = PROFILE) => messages(CV.replace('## Skills', `- ${text} <!-- ${id} -->\n## Skills`), profile);
const contact = (item, id, extra = '') => messages(CV.replace('| Istanbul', `| ${item} | Istanbul`).replace('K4 K5', `K4 K5 ${id}`), PROFILE.replace('- K5', `${extra}- K5`));

test('a digit inside a name does not support a quantity', () => {
  assert.deepStrictEqual(bullet('Led 5 developers.'), ['not in the cited entries: 5']);
  assert.deepStrictEqual(bullet('Led 5 developers.', 'P2.1', PROFILE.replace('UE5 C++ ile', 'UE5 C++17, GPT-5 ve 3D ile')), ['not in the cited entries: 5']);
  assert.deepStrictEqual(bullet('Led 3 developers.', 'P2.1', PROFILE.replace('UE5', 'UE5 3D')), ['not in the cited entries: 3']);
  assert.deepStrictEqual(bullet('Ported to UE4.'), ['not in the cited entries: ue4']);
  assert.deepStrictEqual(bullet('Made in UE5.', 'P2.1', PROFILE.replace('UE5', 'Unreal Engine 5')).filter((m) => !m.includes('skill')), []);
});

test('quantity words are checked in both languages', () => {
  for (const [text, shown] of [['Served fifty users.', '50'], ['Yirmi kişilik ekibi yönetti.', '20'], ['Twenty-five users.', '25'], ['Quadrupled sales.', 'quadrupled'], ['Hundred users.', 'hundred'], ['Bin kullanıcı.', 'bin'],
    ['Elli bin kullanıcı.', '50 bin'], ['On kişilik ekip.', '10'], ['Cut the time in half.', '%50'], ['Süreyi yarıya indirdi.', '%50']]) assert.deepStrictEqual(bullet(text), [`not in the cited entries: ${shown}`], text);
  for (const text of ['Served thousands of users.', 'Binlerce kullanıcıya ulaştı.', 'Yüzlerce hata düzeltti.', 'Dozens of levels.']) assert.strictEqual(bullet(text).length, 1, text);
  assert.deepStrictEqual(bullet('Tested on thousands of images, in a team of three.', 'P1.1 P1.2'), []);
  assert.deepStrictEqual(bullet('Yüz tanıma ve altı çizili metin üzerinde çalıştı, bir araç yazdı.'), []);
  assert.deepStrictEqual(bullet('Yüzde kırk hızlandı.', 'P1.1'), []);
});

test('a Turkish suffix keeps the scale of a number', () => {
  assert.deepStrictEqual(bullet('5 milyonluk veri işledi.'), ['not in the cited entries: 5 milyonluk']);
  assert.deepStrictEqual(bullet('10 binden fazla görsel işledi.', 'P1.1', PROFILE.replace('10 bin görselle', '10 görselle')).slice(-1), ['not in the cited entries: 10 binden']);
  for (const n of ['10 binden fazla', '10 binlik', '10 bini aşkın', '10bin']) assert.deepStrictEqual(bullet(`${n} görselle ölçtü.`, 'P1.1'), [], n);
});

test('"present", "current" and "devam" are dates only after a dash', () => {
  for (const t of ['Maintained the current build pipeline.', 'Built tools to present data.', 'Sürekli devam eden testleri yazdı.']) assert.deepStrictEqual(bullet(t, 'P1.1'), [], t);
  assert.deepStrictEqual(swap('Jun 2026', 'devam ediyor'), ['not in the cited entries: devam']);
});

test('every contact item must be in the profile, whole', () => {
  assert.deepStrictEqual(swap('Istanbul', 'London'), ['contact detail is not in the cited entries: London']);
  assert.deepStrictEqual(contact('Askerlik: Tamamlandı', 'K7', '- K7 Askerlik durumu: Tecilli\n'), ['contact detail is not in the cited entries: Tamamlandı']);
  assert.deepStrictEqual(contact('Askerlik: Tecilli', 'K7', '- K7 Askerlik durumu: Tecilli\n'), []);
  assert.deepStrictEqual(swap('ayse@example.com', 'yse@example.com'), ['contact detail is not in the cited entries: yse@example.com']);
  assert.deepStrictEqual(swap('+90 555 000 00 00', '555 000 00 0'), ['contact detail is not in the cited entries: 555 000 00 0']);
  assert.strictEqual(swap('+90 555 000 00 00', '000 00 00').length, 1);
  assert.strictEqual(contact('Askerlik: Muaf 2027', 'K7', '- K7 Askerlik durumu: Tecilli 2027\n').length, 1);
  for (const p of ['+90.555.000.00.00', '0555 000 00 00', '+90 (555) 000-00-00']) assert.deepStrictEqual(swap('+90 555 000 00 00', p), [], p);
  assert.deepStrictEqual(swap('ayse@example.com', '[E-mail](mailto:ayse@example.com)'), []);
  assert.deepStrictEqual(swap('[github.com/ayse-ornek]', '[github.com/other]'), ['contact detail is not in the cited entries: github.com/other']);
});

test('skills lines: final full stop, comma in the label, brackets with a comma, C against C#', () => {
  assert.deepStrictEqual(swap('Languages: Rust (intermediate), C++', 'Tools: Rust, C++.'), []);
  assert.deepStrictEqual(swap('Languages: Rust (intermediate), C++', 'Languages, tools: Rust (daily, at home), C++'), []);
  assert.deepStrictEqual(messages(CV.replace('C++ <!--', 'C <!--'), PROFILE.replace('B2 C++', 'B2 C#')), ['skill is not in the cited entries: C']);
});

test('a section title may not state a number, and is part of the review', () => {
  assert.deepStrictEqual(swap('## Projects', '## 5 years at Google'), ['a section title states a number: 5']);
  assert.ok(check(CV, PROFILE).review.some((r) => r.text === 'Projects'));
});

test('a plain link may stand in brackets or carry a Turkish suffix', () => {
  for (const t of ['Demo (https://ayse.example.com) built.', "https://ayse.example.com'da yayımladı.", 'https://ayse.example.com’da yayımladı.']) assert.deepStrictEqual(bullet(t), [], t);
});

test('an arrow or a comparison is not HTML', () => {
  assert.deepStrictEqual(bullet('Synced A <-> B when x < y > z.'), []);
  assert.match(bullet('a <b>c</b>').join(), /HTML is not allowed/);
});

test('findings come in line order, and Windows line ends and a BOM are fine', () => {
  const bad = CV.replace('# Ayşe Örnek <!-- K1 -->', '# Ayşe Başka <!-- K1 -->').replace(' <!-- P2.1 -->', '');
  assert.deepStrictEqual(check(bad, PROFILE).findings.map((f) => f.line), [1, 8]);
  assert.deepStrictEqual(messages(`\uFEFF${CV.replace(/\n/g, '\r\n')}`, `\uFEFF${PROFILE.replace(/\n/g, '\r\n')}`), []);
});

test('other Markdown constructs are refused', () => {
  for (const l of ['* a', '+ a', '> a', '---', '===', '```']) assert.match(messages(`${CV}${l} <!-- P1 -->\n`).join(), /bullets, headings and plain lines/, l);
});

test('number formats', () => {
  const keys = (s) => [...quantities(s).keys()];
  assert.deepStrictEqual(keys('1.000'), keys('1,000'));
  assert.deepStrictEqual(keys('1.234,5'), keys('1,234.5'));
  assert.deepStrictEqual(keys('3,5'), ['n:3.5']);
  assert.deepStrictEqual(keys('%40'), keys('40 percent'));
  assert.deepStrictEqual(keys('10 bin'), ['n:10000']);
  assert.deepStrictEqual(keys('1.2M'), ['n:1200000']);
  assert.deepStrictEqual(keys('Python 3.10.2'), ['n:3.10.2']);
  assert.deepStrictEqual(keys('5 may help'), ['n:5']);
  assert.deepStrictEqual(keys('May 2026'), keys('Mayıs 2026'));
  assert.deepStrictEqual(keys('yüzde 40'), keys('40 per cent'));
  assert.deepStrictEqual(keys('dört'), ['n:4']);
  assert.deepStrictEqual(keys('quadrupled'), ['n:4']);
});

test('CLI: exit codes 0, 1 and 2', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-check-'));
  const file = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'check.js'), ...args], { encoding: 'utf8' });
  try {
    const profile = file('Profil.md', PROFILE);
    const good = run(file('cv.md', CV), profile);
    assert.strictEqual(good.status, 0);
    assert.match(good.stdout, /^OK/);
    const bad = run(file('bad.md', CV.replace('40%', '60%')), profile, '--json');
    assert.strictEqual(bad.status, 1);
    assert.strictEqual(JSON.parse(bad.stdout).findings[0].line, 6);
    assert.strictEqual(run(profile).status, 2);
    assert.strictEqual(run(path.join(dir, 'none.md'), profile).status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a link with brackets is found in the profile', () => {
  const url = 'https://en.wikipedia.org/wiki/C_(language)';
  assert.deepStrictEqual(bullet(`[C](${url}) ile yazdı.`, 'P2.1', `${PROFILE}\n## Notlar\n- ${url}\n`), []);
  assert.deepStrictEqual(bullet('[Demo](https://ayse.example.com) yaptı.', 'P2.1', PROFILE.replace('https://ayse.example.com', '[site](https://ayse.example.com)')), []);
});

test('spoken languages are checked like skills, also on a line that mixes both', () => {
  const profile = `${PROFILE}- D1 İngilizce / English: B2\n`;
  assert.deepStrictEqual(bullet('Languages: English (B2)', 'D1', profile), []);
  assert.deepStrictEqual(bullet('Languages: English (B2), German', 'D1', profile), ['skill is not in the cited entries: German']);
  assert.deepStrictEqual(bullet('Skills: Rust, English, Kubernetes', 'B1 D1', profile), ['skill is not in the cited entries: Kubernetes']);
});
