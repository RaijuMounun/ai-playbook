// Run: node --test plugins/career/scripts/render.test.js
// The PDF tests need Microsoft Edge and pdftotext, and are skipped without them.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { build, compare, findEdge, html, writeFiles } = require('./render.js');
const { readDocx } = require('./read-docx.js');
const { zip, unzip } = require('./zip.js');
const { parseCv } = require('./cv-format.js');
const { UP, exif, withSegments } = require('./photo-fixture.js');

// Made-up person.
const CV = `# Ayşe Örnek <!-- K1 -->
ayse@example.com | İstanbul | [github.com/ayse-ornek](https://github.com/ayse-ornek?a=1&b=2) <!-- K2 K4 K5 -->
## Özet
Görüntü işleme ve R&D meraklısı. <!-- P1 -->
## Projeler
### Foto Kutusu | Kişisel proje | Mart 2026 – Haziran 2026 <!-- P1 -->
- Görüntü hattını **Rust** ile yazdı; ığüşöç İĞÜŞÖÇ, "ofis" & ffi. <!-- P1.1 -->
- A <-> B eşlemesi, 5 < 6, tek-sütun ve çok uzun bir satır ki sayfanın sonunda bölünsün ve iki satıra yayılsın diye uzatıldı. <!-- P1.2 -->
### Kulüp başkanı <!-- A1 -->
## Beceriler
- Diller: Rust, C++ <!-- B1 B2 -->
`;
const edge = findEdge();
const pdfSkip = !edge ? 'Edge not found' : spawnSync('pdftotext', ['-v']).error ? 'pdftotext not found' : false;

test('zip: files survive a round trip, and other tools can read it', () => {
  const files = [['a.txt', 'merhaba'], ['klasör/ş.txt', 'x'.repeat(5000)], ['empty', '']];
  const out = unzip(zip(files));
  assert.deepStrictEqual([...out].map(([n, b]) => [n, b.toString()]), files);
  assert.throws(() => unzip(Buffer.from('not a zip')), /not a \.docx/);
});

test('.docx: the text is the CV text, without evidence comments', () => {
  const { text, notes } = readDocx(build(CV, 'tr', null).word);
  assert.deepStrictEqual(text.split('\n').slice(0, 7), [
    'Ayşe Örnek',
    'ayse@example.com | İstanbul | github.com/ayse-ornek',
    'Özet',
    'Görüntü işleme ve R&D meraklısı.',
    'Projeler',
    'Foto Kutusu | Kişisel proje | Mart 2026 – Haziran 2026',
    'Görüntü hattını Rust ile yazdı; ığüşöç İĞÜŞÖÇ, "ofis" & ffi.',
  ]);
  assert.ok(!text.includes('P1'));
  assert.deepStrictEqual(notes, []);
});

test('.docx: real heading and list styles, working links, language', () => {
  const files = unzip(build(CV, 'tr', null).word);
  const part = (n) => files.get(n).toString('utf8');
  const doc = part('word/document.xml');
  const count = (re) => (doc.match(re) ?? []).length;
  assert.deepStrictEqual([count(/"Title"/g), count(/"Heading1"/g), count(/"Heading2"/g), count(/"ListBullet"/g)], [1, 3, 2, 3]);
  assert.match(doc, /<w:hyperlink r:id="link1">/);
  assert.match(part('word/_rels/document.xml.rels'), /Id="link1"[^>]*Target="https:\/\/github\.com\/ayse-ornek\?a=1&amp;b=2" TargetMode="External"/);
  assert.match(doc, /<w:b\/><\/w:rPr><w:t xml:space="preserve">Rust</);
  assert.match(part('word/styles.xml'), /tr-TR/);
  for (const s of ['Title', 'Contact', 'Heading1', 'Heading2', 'ListBullet', 'Hyperlink']) assert.ok(part('word/styles.xml').includes(`w:styleId="${s}"`), s);
});

function assertWellFormed(word) {
  for (const [name, data] of unzip(word)) {
    if (!/\.(xml|rels)$/.test(name)) continue;
    const open = [];
    for (const [, close, tag, self] of data.toString('utf8').replace(/<\?.*?\?>/, '').matchAll(/<(\/?)([\w:]+)(?:\s+[\w:]+="[^"<]*")*\s*(\/?)>/g)) {
      if (close) assert.strictEqual(open.pop(), tag, name);
      else if (!self) open.push(tag);
    }
    assert.deepStrictEqual(open, [], name);
    assert.doesNotMatch(data.toString('utf8'), /&(?!amp;|lt;|gt;|quot;)/, name);
  }
}

test('.docx: every XML part is well formed', () => assertWellFormed(build(CV, 'tr', null).word));

test('compare: missing, extra or reordered text is an error; line ends and ligatures are not', () => {
  compare('PDF', 'ofis | tek-sütun metin', '• oﬁs\ntek-\nsütun metin\f');
  assert.throws(() => compare('PDF', 'bir iki üç', 'bir üç'), /PDF text differs from the CV near/);
  assert.throws(() => compare('PDF', 'bir iki', 'bir iki file:///C:/x'), /differs/);
  assert.throws(() => compare('PDF', 'bir iki', 'iki bir'), /differs/);
});

test('zip: checksum, stored files and an oversized file', () => {
  assert.strictEqual(zip([['a', '123456789']]).readUInt32LE(14), 0xcbf43926);
  const stored = zip([['a', 'abc']]);
  const dir = stored.indexOf('PK\x01\x02');
  const start = 30 + 1;
  const plainZip = Buffer.concat([stored.subarray(0, start), Buffer.from('abc'), stored.subarray(dir)]);
  plainZip.writeUInt16LE(0, start + 3 + 10); // method: stored
  plainZip.writeUInt32LE(3, start + 3 + 20);
  plainZip.writeUInt32LE(start + 3, plainZip.length - 6);
  assert.strictEqual(unzip(plainZip).get('a').toString(), 'abc');
  assert.throws(() => unzip(zip([['bomb', Buffer.alloc(51 * 1024 * 1024)]])), /larger than|Cannot create a Buffer/);
});

test('a CV with format errors is not rendered', () => {
  assert.throws(() => build(CV.replace(' <!-- P1.1 -->', ''), 'tr', null), /line 7: no entry ID/);
});

test('without Edge the .docx is still made and the note says the PDF is missing', () => {
  const r = build(CV, 'tr', null);
  assert.ok(r.word.length > 0);
  assert.strictEqual(r.pdf, undefined);
  assert.match(r.notes.join(), /PDF not written/);
});

test('a PDF whose text differs is refused; one that cannot be read back is noted', () => {
  const fake = (text) => () => ({ pdf: Buffer.from('/Type /Page '), text });
  assert.throws(() => build(CV, 'tr', 'edge', fake('Ayşe Örnek 23.12.2026')), /PDF text differs/);
  assert.match(build(CV, 'tr', 'edge', fake(null)).notes.join(), /not checked/);
});

test('findEdge: normal folder first, then the newest numeric EdgeCore version', () => {
  const env = { 'ProgramFiles(x86)': 'X', ProgramFiles: 'P' };
  const core = path.join('X', 'Microsoft', 'EdgeCore');
  const list = (d) => (d === core ? ['99.0.1.1', '150.0.4078.83', '159.0.4402.78', 'Optimized'] : []);
  const normal = path.join('P', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
  assert.strictEqual(findEdge(env, (f) => f === normal || f.startsWith(core), list), normal);
  assert.strictEqual(findEdge(env, (f) => f.startsWith(core), list), path.join(core, '159.0.4402.78', 'msedge.exe'));
  assert.strictEqual(findEdge(env, (f) => f.includes('99.0'), list), path.join(core, '99.0.1.1', 'msedge.exe'));
  assert.strictEqual(findEdge(env, () => false, list), null);
});

test('PDF: same text as the CV, one page, no local path or evidence ID', { skip: pdfSkip }, () => {
  const { pdf, pages, notes } = build(CV, 'tr', edge);
  assert.strictEqual(pages, 1);
  assert.ok(!notes.join().includes('not checked'));
  const raw = pdf.toString('latin1');
  assert.ok(!raw.includes('file:') && !raw.includes(os.userInfo().username), 'path or user name in the PDF');
  assert.ok(raw.includes('https://github.com/ayse-ornek'), 'link is clickable');
});

// Dates aligned to the right edge were read after the next lines, by pdftotext and so
// possibly by a CV parser. A page with several entries is what shows it.
test('PDF: dates stay with their entry in reading order', { skip: pdfSkip }, () => {
  const cv = `# Deniz Örnek <!-- K1 -->
deniz@example.com | İstanbul <!-- K2 K4 -->
## Projects
### Harbour Lights | Personal project, solo developer | Mar 2026 – Sep 2026 <!-- P1 -->
- Built a short stealth game in Unreal Engine 5 with C++, playable in the browser. <!-- P1.1 -->
### Fatura | Personal project, team of 2 | Oct 2025 – Feb 2026 <!-- P2 -->
- Made a Flutter app that reads receipts and groups spending by month; wrote the text recognition step in Rust. <!-- P2.1 -->
## Education
### BSc Computer Engineering | Örnek University, Istanbul | 2023 – Present <!-- E1 -->
- Courses: data structures, computer graphics, operating systems. <!-- E1.1 -->
## Experience
### Library assistant (part-time) | Örnek University | 2024 – 2025 <!-- I1 -->
- Helped students at the desk. <!-- I1.1 -->
`;
  assert.strictEqual(build(cv, 'en', edge).pages, 1);
});

test('PDF: pages are counted', { skip: pdfSkip }, () => {
  const long = CV + '- Uzun bir madde. <!-- P1 -->\n'.repeat(70);
  assert.strictEqual(build(long, 'tr', edge).pages, 2);
});

test('HTML: text is escaped and there is no script', () => {
  const out = html(parseCv(CV).nodes, 'tr');
  assert.match(out, /5 &lt; 6/);
  assert.match(out, /<html lang="tr">/);
  assert.ok(!/<script|<!--/.test(out));
});

test('read-docx: notes on the parts that parsers miss, and a text box read once', () => {
  const box = '<w:p><w:r><w:t>kutu</w:t></w:r></w:p>';
  const doc = `<w:document><w:body><w:p><w:pPr><w:tabs><w:tab w:val="right"/></w:tabs></w:pPr><w:r><w:t>Bir &#304;ki &amp;</w:t><w:tab/><w:t xml:space="preserve"> üç</w:t></w:r><w:del><w:r><w:delText>silinmiş</w:delText></w:r></w:del></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>hücre</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
<mc:AlternateContent><mc:Choice><w:drawing><w:txbxContent>${box}</w:txbxContent></w:drawing></mc:Choice><mc:Fallback>${box}</mc:Fallback></mc:AlternateContent>
<w:sectPr><w:cols w:num="2"/></w:sectPr></w:body></w:document>`;
  const { text, notes } = readDocx(zip([['word/document.xml', doc], ['word/header1.xml', '<w:hdr><w:p><w:r><w:t>0555</w:t></w:r></w:p></w:hdr>'], ['word/footer1.xml', '<w:ftr><w:p/></w:ftr>']]));
  assert.strictEqual(text, 'Bir İki &\t üç\nhücre\nkutu');
  assert.deepStrictEqual(notes, ['text in the page header: 0555', 'uses a table', 'uses a text box', 'uses columns', 'has an image or drawing']);
  const hidden = readDocx(zip([['word/document.xml', '<w:p><w:r><w:rPr><w:vanish/></w:rPr><w:t>a</w:t><w:br/><w:t>b</w:t></w:r></w:p>']]));
  assert.deepStrictEqual(hidden, { text: 'a\nb', notes: ['has hidden text'] });
  assert.throws(() => readDocx(zip([['x', 'y']])), /not a Word document/);
});

test('CLI: writes the files next to cv.md; wrong usage and bad input fail', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv boşluk-'));
  const script = (name, ...args) => spawnSync(process.execPath, [path.join(__dirname, name), ...args], { encoding: 'utf8' });
  try {
    const cv = path.join(dir, 'cv.md');
    fs.writeFileSync(cv, CV);
    const ok = script('render.js', cv, '--lang', 'tr');
    assert.strictEqual(ok.status, 0, ok.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'cv.docx')));
    assert.strictEqual(fs.existsSync(path.join(dir, 'cv.pdf')), Boolean(edge));
    assert.match(script('read-docx.js', path.join(dir, 'cv.docx')).stdout, /^Ayşe Örnek/);
    assert.strictEqual(script('render.js', cv).status, 2);
    assert.strictEqual(script('render.js', cv, '--lang', 'de').status, 2);
    // Without Edge, an older PDF is left alone and named as out of date.
    fs.writeFileSync(path.join(dir, 'cv.pdf'), 'old');
    const noEdge = spawnSync(process.execPath, [path.join(__dirname, 'render.js'), cv, '--lang', 'tr'], { encoding: 'utf8', env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: dir, TMPDIR: dir } });
    assert.strictEqual(noEdge.status, 0, noEdge.stderr);
    assert.match(noEdge.stdout, /PDF not written[\s\S]*out of date/);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'cv.pdf'), 'utf8'), 'old');
    fs.writeFileSync(cv, '# X\n');
    assert.strictEqual(script('render.js', cv, '--lang', 'tr').status, 1);
    assert.strictEqual(script('read-docx.js', cv).status, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Findings of the PR 10 review.
const wp = (...runs) => `<w:p>${runs.join('')}</w:p>`;
const t = (x) => `<w:r><w:t>${x}</w:t></w:r>`;
const read = (doc) => readDocx(zip([['word/document.xml', doc]]));

test('a control character that XML forbids is a format error, not a broken .docx', () => {
  for (const c of ['\x0B', '\x0C', '\x01']) assert.throws(() => build(CV.replace('**Rust** ile', `**Rust**${c}ile`), 'tr', null), /line 7: invisible character/);
});

test('read-docx: a text box inside a paragraph is kept apart from its text', () => {
  const box = `<w:txbxContent>${wp(t('Telefon 0555'))}${wp(t('Ankara'))}</w:txbxContent>`;
  assert.strictEqual(read(wp(t('Ayşe Örnek'), `<w:r><mc:AlternateContent><mc:Choice>${box}</mc:Choice><mc:Fallback>${box}</mc:Fallback></mc:AlternateContent></w:r>`, t('Yazılımcı'))).text, 'Ayşe Örnek\nTelefon 0555\nAnkara\nYazılımcı');
});

test('read-docx: non-breaking hyphens, tracked moves and every form of hidden text', () => {
  assert.strictEqual(read(wp('<w:r><w:t>2019</w:t><w:noBreakHyphen/><w:t>2023</w:t></w:r>')).text, '2019-2023');
  assert.strictEqual(read(`<w:moveFromRangeStart w:id="1"/>${wp(`<w:moveFrom w:id="2">${t('Stajyer')}</w:moveFrom>`)}<w:moveFromRangeEnd w:id="1"/>${wp(`<w:moveTo w:id="3">${t('Stajyer')}</w:moveTo>`)}`).text, 'Stajyer');
  assert.deepStrictEqual(read(wp('<w:r><w:rPr><w:vanish w:val="1"/></w:rPr><w:t>a</w:t></w:r>')).notes, ['has hidden text']);
  assert.deepStrictEqual(read(wp('<w:r><w:rPr><w:vanish w:val="0"/></w:rPr><w:t>a</w:t></w:r>')).notes, []);
});

test('compare: direction marks around right-to-left text do not matter', () => {
  compare('PDF', 'Diller: العربية', 'Diller: \u202Bالعربية\u202C');
});

test('.docx: bullets are numbered paragraphs; only the title of an entry is bold, unless marked', () => {
  const files = unzip(build(CV.replace('### Kulüp başkanı', '### Kulüp başkanı | **Dernek** üyesi'), 'tr', null).word);
  const doc = files.get('word/document.xml').toString('utf8');
  assert.match(files.get('word/styles.xml').toString('utf8'), /w:styleId="ListBullet">.*?<w:numPr><w:ilvl w:val="0"\/><w:numId w:val="1"\/><\/w:numPr>/);
  assert.match(doc, /<w:b w:val="0"\/><\/w:rPr><w:t xml:space="preserve">Kişisel proje</);
  assert.match(doc, /<w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">Dernek</);
  assert.doesNotMatch(doc, /<w:b\/><w:b /);
});

test('when Edge fails, the .docx is still made and the note says why', () => {
  const r = build(CV, 'tr', 'edge', () => { throw new Error('Edge wrote no PDF'); });
  assert.ok(r.word.length > 0 && !r.pdf);
  assert.match(r.notes.join(), /PDF not written: Edge wrote no PDF/);
});

test('a link may contain brackets', () => {
  const { nodes, errors } = parseCv(CV.replace('ornek?a=1&b=2)', 'ornek/C_(language))'));
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(nodes[1].parts[2][0].href, 'https://github.com/ayse-ornek/C_(language)');
});

test('PDF: a very long link wraps, and nothing is left in the temporary folder', { skip: pdfSkip }, () => {
  const left = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('cv-render-')).length;
  const before = left();
  assert.strictEqual(build(CV.replace('**Rust**', `https://example.com/${'a'.repeat(140)}`), 'tr', edge).pages, 1);
  assert.strictEqual(left(), before);
});

// ---- photo and accent colour (docs/design/career.md, section 12) ----

const { createHash } = require('node:crypto');
const part = (word, name) => unzip(word).get(name).toString('utf8');
const styled = (style, ...rest) => build(CV, 'tr', null, undefined, style, ...rest);

// The hashes were taken before the photo and colour options existed.
test('without the options the .docx and the HTML are what they were', () => {
  const h = createHash('sha256');
  for (const [name, data] of unzip(build(CV, 'tr', null).word)) h.update(name).update('\0').update(data).update('\0');
  assert.strictEqual(h.digest('hex'), '956763b6899ba2f8a67ea7080e629aeb302db0f2f12eda19aa7a118c43e127bf');
  assert.strictEqual(createHash('sha256').update(html(parseCv(CV).nodes, 'tr')).digest('hex'), '8c2f83c27f5aa9287c6997b232f9e10ed4d01c67aa2c0439ebcd0cf3160b7c2a');
});

test('photo in the .docx: once, cleaned, round, centred, beside the name, same text', () => {
  const { word } = styled({ photo: withSegments(UP, exif(6, 'GPS 39.9334N')), accent: '1B4332' });
  assertWellFormed(word);
  const files = unzip(word);
  assert.ok(files.get('word/media/photo.jpeg').equals(UP));
  assert.ok(![...files.values()].some((b) => b.includes('GPS')));
  const doc = part(word, 'word/document.xml');
  assert.strictEqual(doc.match(/<w:drawing>/g).length, 1);
  assert.strictEqual(doc.match(/<w:tbl>/g).length, 1);
  assert.match(doc, /prst="ellipse"/);
  assert.match(doc, /<a:xfrm rot="5400000">/);
  assert.match(doc, /<a:srcRect t="12500" b="12500"\/>/); // 48 x 64: an eighth off the top and the bottom
  assert.match(doc, /<w:tbl>.*<w:drawing>.*Ayşe Örnek.*ayse@example.com.*<\/w:tbl>.*Özet/s);
  assert.match(part(word, 'word/_rels/document.xml.rels'), /Id="photo"[^>]*Target="media\/photo.jpeg"/);
  assert.match(part(word, '[Content_Types].xml'), /Extension="jpeg" ContentType="image\/jpeg"/);
  assert.strictEqual(readDocx(word).text, readDocx(build(CV, 'tr', null).word).text);
});

test('a wide photo is cut at the sides', () => {
  const wide = Buffer.from(UP);
  const sof = wide.indexOf(Buffer.from([0xff, 0xc0]));
  wide.writeUInt16BE(48, sof + 5);
  wide.writeUInt16BE(64, sof + 7);
  assert.match(part(styled({ photo: wide }).word, 'word/document.xml'), /<a:srcRect l="12500" r="12500"\/>/);
});

test('the accent colours name, section titles, lines and bullets; the band only comes with a photo', () => {
  const { word } = styled({ accent: '#1b4332' });
  const styles = part(word, 'word/styles.xml');
  const props = (id) => styles.match(new RegExp(`w:styleId="${id}">.*?</w:style>`))[0];
  assert.match(props('Title'), /<w:b\/><w:color w:val="1B4332"\/><w:sz /);
  assert.match(props('Heading1'), /<w:bottom [^>]*w:color="1B4332"\/>.*<w:b\/><w:color w:val="1B4332"\/><w:sz /);
  assert.match(part(word, 'word/numbering.xml'), /<w:rPr><w:color w:val="1B4332"\/><\/w:rPr><\/w:lvl>/);
  for (const id of ['Contact', 'Heading2', 'ListBullet']) assert.ok(!props(id).includes('1B4332'), id);
  assert.doesNotMatch(part(word, 'word/document.xml'), /<w:tbl>|<w:drawing>/);
  assertWellFormed(word);
  // 10% of 1B4332 on white
  assert.match(part(styled({ photo: UP, accent: '1B4332' }).word, 'word/document.xml'), /w:fill="E8ECEB"/);
  assert.doesNotMatch(part(styled({ photo: UP }).word, 'word/document.xml'), /w:fill=/);
});

test('HTML: photo, turn and colours; the name comes first in the text', () => {
  const out = html(parseCv(CV).nodes, 'tr', { photo: { data: UP, turn: 270 }, accent: '1B4332', band: 'E8ECEB' });
  assert.ok(out.includes(`src="data:image/jpeg;base64,${UP.toString('base64')}"`));
  assert.match(out, /rotate\(270deg\)/);
  assert.match(out, /#E8ECEB/);
  assert.match(out, /li::marker\{color:#1B4332\}/);
  assert.match(out, /h1,h2\{color:#1B4332\}h2\{border-color:#1B4332\}/);
  for (const rule of ['object-fit:cover', 'border-radius:50%', 'print-color-adjust:exact']) assert.ok(out.includes(rule), rule);
});

test('a colour that is hard to read, or not six hex digits, is refused', () => {
  for (const c of ['12345', '1B43322', 'green', '1B433G', '']) assert.throws(() => styled({ accent: c }), /six hex digits/, c);
  assert.throws(() => styled({ accent: 'FFD700' }), /too light.*4\.5/);
  // 767676 has 4.54:1 on white, but less on its own 10% band.
  assert.throws(() => styled({ accent: '767676' }), /too light/);
  assert.doesNotThrow(() => styled({ accent: '6A6A6A' }));
});

test('the note says when the styled version is longer than the plain one', () => {
  const text = readDocx(build(CV, 'tr', null).word).text;
  const print = (styledPages) => (_, page) => ({ pdf: Buffer.from('/Type /Page '.repeat(page.includes('data:image') ? styledPages : 1)), text });
  const notes = (n) => build(CV, 'tr', 'edge', print(n), { photo: UP }).notes.join('\n');
  assert.match(notes(2), /the plain version has 1/);
  assert.doesNotMatch(notes(1), /plain version/);
  let calls = 0;
  const failsSecond = (_, page) => { calls += 1; if (calls > 1) throw new Error('x'); return print(1)(_, page); };
  assert.match(build(CV, 'tr', 'edge', failsSecond, { photo: UP }).notes.join(), /not compared/);
});

test('PDF: styled CV keeps its text and its one page, and holds no EXIF', { skip: pdfSkip }, () => {
  const photo = withSegments(UP, exif(6, 'GPS 39.9334N'));
  const { pdf, pages, notes } = build(CV, 'tr', edge, undefined, { photo, accent: '1B4332' });
  assert.strictEqual(pages, 1);
  assert.ok(!notes.join().includes('not checked'));
  const raw = pdf.toString('latin1');
  assert.ok(!raw.includes('Exif') && !raw.includes('GPS'));
  assert.match(raw, /\/Subtype\s*\/Image/);
});

test('CLI: styled files go to --out, never over a file and never into a repository', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv stil-'));
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: dir, TMPDIR: dir }; // no Edge: fast
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'render.js'), ...args], { encoding: 'utf8', env });
  try {
    const cv = path.join(dir, 'cv.md');
    const photo = path.join(dir, 'foto.jpg');
    const out = path.join(dir, 'Ayşe CV');
    fs.writeFileSync(cv, CV);
    fs.writeFileSync(photo, UP);
    const style = ['--photo', photo, '--accent', '1B4332'];
    const before = fs.readdirSync(dir);
    const refused = (status, message, ...args) => {
      const r = run(cv, '--lang', 'tr', ...args);
      assert.strictEqual(r.status, status, r.stderr);
      assert.match(r.stderr, message);
      assert.deepStrictEqual(fs.readdirSync(dir), before);
    };
    refused(2, /--out/, ...style);
    refused(2, /--out/, '--accent', '1B4332');
    refused(2, /without \.docx or \.pdf/, ...style, '--out', `${out}.pdf`);
    refused(2, /Usage/, ...style, '--out', out, '--colour', 'x');
    refused(1, /folder does not exist/, ...style, '--out', path.join(dir, 'yok', 'cv'));
    refused(1, /git repository/, ...style, '--out', path.join(__dirname, 'cv-test-out'));
    assert.ok(!fs.existsSync(path.join(__dirname, 'cv-test-out.docx')));
    // Findings of the PR 26 review: a folder as --out, and a link into a repository.
    for (const end of ['', path.sep, `${path.sep}.`, `${path.sep}..`]) {
      const target = end ? path.join(dir, 'x').slice(0, -2) + end : '';
      refused(2, /file name|needs --out/, ...style, '--out', target);
      refused(2, /file name/, '--out', target);
    }
    fs.mkdirSync(path.join(dir, 'repo', '.git'), { recursive: true });
    fs.symlinkSync(path.join(dir, 'repo'), path.join(dir, 'link'), 'junction');
    const linked = run(cv, '--lang', 'tr', ...style, '--out', path.join(dir, 'link', 'cv'));
    assert.match(linked.stderr, /git repository/);
    assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'repo')), ['.git']);
    fs.rmSync(path.join(dir, 'link'));
    fs.rmSync(path.join(dir, 'repo'), { recursive: true });
    refused(1, /no photo at/, '--photo', path.join(dir, 'yok.jpg'), '--out', out);

    const ok = run('--out', out, ...style, '--lang', 'tr', cv);
    assert.strictEqual(ok.status, 0, ok.stderr);
    assert.ok(fs.existsSync(`${out}.docx`) && !fs.existsSync(path.join(dir, 'cv.docx')));

    for (const ext of ['.docx', '.pdf']) {
      fs.rmSync(`${out}.docx`, { force: true });
      fs.rmSync(`${out}.pdf`, { force: true });
      fs.writeFileSync(out + ext, 'original');
      const again = run(cv, '--lang', 'tr', ...style, '--out', out);
      assert.strictEqual(again.status, 1);
      assert.match(again.stderr, /already exists/);
      assert.strictEqual(fs.readFileSync(out + ext, 'utf8'), 'original');
      assert.ok(!fs.existsSync(out + (ext === '.pdf' ? '.docx' : '.pdf')));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a file that appears during the render is not replaced by a styled one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv yaz-'));
  try {
    const base = path.join(dir, 'cv');
    fs.writeFileSync(`${base}.docx`, 'original');
    const r = writeFiles(base, { word: Buffer.from('new'), pdf: Buffer.from('pdf') }, true);
    assert.strictEqual(fs.readFileSync(`${base}.docx`, 'utf8'), 'original');
    assert.deepStrictEqual(r.written, [`${base}.pdf`]);
    assert.match(r.failed.join(), /cv\.docx was not written \(EEXIST\)/);
    assert.doesNotMatch(r.failed.join(), /older copy/);
    assert.deepStrictEqual(writeFiles(base, { word: Buffer.from('new') }, false).failed, []);
    assert.strictEqual(fs.readFileSync(`${base}.docx`, 'utf8'), 'new');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
