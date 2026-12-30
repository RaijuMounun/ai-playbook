// Writes <cv>.docx and <cv>.pdf next to a cv.md, or to <out>.docx and <out>.pdf.
// With --kind letter the file is a cover letter (letter-format.js), without photo or colour.
// Usage: node render.js <cv.md> --lang tr|en [--photo <file.jpg>] [--accent <hex>] [--out <path without extension>] [--kind letter]
// A photo or colour needs --out: a new file outside every git repository.
// Both files are built and read back in memory or a temporary folder first; nothing is
// written when their text differs from the CV. Exit code: 0 = done (read the notes: the
// PDF may be missing), 1 = failed, 2 = wrong usage.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');
const { parseCv, plain } = require('./cv-format.js');
const { parseLetter } = require('./letter-format.js');
const { zip } = require('./zip.js');
const { readDocx } = require('./read-docx.js');
const { cleanJpeg } = require('./photo.js');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LANG = { tr: 'tr-TR', en: 'en-GB' };
const LETTER_TITLE = { tr: 'Ön yazı', en: 'Cover letter' };
const titleOf = (nodes, lang, kind) => `${nodes[0].text} - ${kind === 'letter' ? LETTER_TITLE[lang] : 'CV'}`;
// The blocks of a letter → their Word style.
const LETTER_STYLE = { address: 'Normal', subject: 'LetterSubject', text: 'LetterText', signoff: 'Normal' };

// ---- photo and colour ----------------------------------------------------------------

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Contrast ratio of two colours, as WCAG defines it.
function contrast(a, b) {
  const light = (hex) => {
    const [r, g, bl] = rgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// { photo: Buffer, accent: hex } → what the two renderers use: { photo, accent, band }
function prepareStyle({ photo, accent }) {
  const style = {};
  if (accent !== undefined) {
    if (!/^#?[0-9a-f]{6}$/i.test(accent)) throw new Error(`"${accent}" is not a colour; use six hex digits, such as 1B4332`);
    style.accent = accent.replace('#', '').toUpperCase();
    style.band = rgb(style.accent).map((c) => Math.round(c * 0.1 + 255 * 0.9).toString(16).padStart(2, '0')).join('').toUpperCase();
    // The band is darker than white, so a colour that reads well on it also does on the page.
    const ratio = contrast(style.accent, style.band);
    if (ratio < 4.5) throw new Error(`the colour ${style.accent} is too light to read: contrast ${ratio.toFixed(2)}, at least 4.5 is needed; choose a darker one`);
  }
  if (photo) style.photo = cleanJpeg(photo);
  return style;
}

const PHOTO_MM = 32;

// ---- .docx ---------------------------------------------------------------------------

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PAGE = { width: 11906, height: 16838, margin: 1021 }; // A4 and 18 mm, in twentieths of a point

// The name and contact line beside a round photo. A one-row table is the only layout for this
// that Word, Google Docs and LibreOffice all keep.
function docxHeader({ photo, accent, band }, text) {
  const side = PHOTO_MM * 36000; // in EMU
  const width = PAGE.width - 2 * PAGE.margin;
  const photoCell = 2264; // the photo and the normal cell margins, in twentieths of a point
  const { width: w, height: h, turn } = photo;
  const cut = Math.round((Math.abs(h - w) / 2 / Math.max(h, w)) * 100000);
  const crop = h >= w ? `t="${cut}" b="${cut}"` : `l="${cut}" r="${cut}"`;
  const A = 'http://schemas.openxmlformats.org/drawingml/2006';
  const picture = `<w:p><w:pPr><w:spacing w:before="60" w:after="60"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="${A}/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${side}" cy="${side}"/><wp:docPr id="1" name="Photo"/>`
    + `<a:graphic xmlns:a="${A}/main"><a:graphicData uri="${A}/picture"><pic:pic xmlns:pic="${A}/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Photo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="photo"/><a:srcRect ${crop}/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
    + `<pic:spPr><a:xfrm${turn ? ` rot="${turn * 60000}"` : ''}><a:off x="0" y="0"/><a:ext cx="${side}" cy="${side}"/></a:xfrm><a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  const cell = (cellWidth, content) => `<w:tc><w:tcPr><w:tcW w:w="${cellWidth}" w:type="dxa"/>${band ? `<w:shd w:val="clear" w:color="auto" w:fill="${band}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`;
  const border = (edge) => `<w:${edge} ${edge === 'bottom' && accent ? `w:val="single" w:sz="12" w:space="0" w:color="${accent}"` : 'w:val="nil"'}/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${photoCell}"/><w:gridCol w:w="${width - photoCell}"/></w:tblGrid><w:tr>${cell(photoCell, picture)}${cell(width - photoCell, text)}</w:tr></w:tbl>`;
}

function docx(nodes, lang, style = {}) {
  const { photo, accent } = style;
  const color = accent ? `<w:color w:val="${accent}"/>` : '';
  const rels = [];
  const run = (text, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
  const runs = (list, props = '') => list.map((r) => {
    if (!r.href) return run(r.text, r.bold ? '<w:b/>' : props);
    rels.push(r.href);
    return `<w:hyperlink r:id="link${rels.length}">${run(r.text, `<w:rStyle w:val="Hyperlink"/>${props}`)}</w:hyperlink>`;
  }).join('');
  const joined = (parts, props) => parts.map((p) => runs(p, props)).join(run(' | ', props));
  const p = (style, content) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${content}</w:p>`;
  const plainWeight = '<w:b w:val="0"/>';

  const blocks = nodes.map((n) => {
    if (n.type === 'name') return p('Title', runs(n.runs));
    if (n.type === 'contact') return p('Contact', joined(n.parts));
    if (n.type === 'section') return p('Heading1', runs(n.runs));
    if (n.type === 'bullet') return p('ListBullet', runs(n.runs));
    if (n.type === 'paragraph') return p('Normal', runs(n.runs));
    if (LETTER_STYLE[n.type]) return p(LETTER_STYLE[n.type], runs(n.runs));
    // Dates stay on the line: aligned to the right edge, PDF readers take them out of order.
    const [title, ...rest] = n.parts;
    return p('Heading2', runs(title) + (rest.length ? run(' | ', plainWeight) + joined(rest, plainWeight) : ''));
  });
  // The format check makes sure that the first two lines are the name and the contact line.
  if (photo) blocks.splice(0, 2, docxHeader(style, blocks.slice(0, 2).join('')));
  const body = blocks.join('');

  const paragraphStyle = (id, name, pPr, rPr, extra = '') => `<w:style w:type="paragraph" ${extra}w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;
  const size = (half) => `<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`;
  const styles = `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>${size(21)}<w:lang w:val="${LANG[lang]}"/></w:rPr></w:rPrDefault></w:docDefaults>`
    + paragraphStyle('Normal', 'Normal', '<w:spacing w:after="40"/>', '', 'w:default="1" ')
    + paragraphStyle('Title', 'Title', '<w:spacing w:after="20"/>', `<w:b/>${color}${size(36)}`)
    + paragraphStyle('Contact', 'Contact', '<w:spacing w:after="80"/>', '')
    + paragraphStyle('Heading1', 'heading 1', `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="${accent ?? '808080'}"/></w:pBdr><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="0"/>`, `<w:b/>${color}${size(25)}`)
    + paragraphStyle('Heading2', 'heading 2', `<w:keepNext/><w:spacing w:before="100" w:after="30"/><w:outlineLvl w:val="1"/>`, '<w:b/>')
    + paragraphStyle('ListBullet', 'List Bullet', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="30"/>', '')
    + (style.kind === 'letter' ? paragraphStyle('LetterSubject', 'Letter Subject', '<w:spacing w:before="280" w:after="200"/>', '<w:b/>') + paragraphStyle('LetterText', 'Letter Text', '<w:spacing w:after="180" w:line="264" w:lineRule="auto"/>', '') : '')
    + '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1F4E79"/><w:u w:val="single"/></w:rPr></w:style></w:styles>';
  const numbering = `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="284" w:hanging="227"/></w:pPr>${color && `<w:rPr>${color}</w:rPr>`}</w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relsXml = (items) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.join('')}</Relationships>`;
  const type = (part, t) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-${t}+xml"/>`;

  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${photo ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : ''}<Default Extension="xml" ContentType="application/xml"/>${type('/word/document.xml', 'officedocument.wordprocessingml.document.main')}${type('/word/styles.xml', 'officedocument.wordprocessingml.styles')}${type('/word/numbering.xml', 'officedocument.wordprocessingml.numbering')}${type('/docProps/core.xml', 'package.core-properties')}</Types>`],
    ['_rels/.rels', relsXml([`<Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/>`, '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'])],
    ['docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(titleOf(nodes, lang, style.kind))}</dc:title><dc:creator>${esc(nodes[0].text)}</dc:creator><dc:language>${LANG[lang]}</dc:language></cp:coreProperties>`],
    ['word/document.xml', `${XML}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="${PAGE.width}" w:h="${PAGE.height}"/><w:pgMar w:top="${PAGE.margin}" w:right="${PAGE.margin}" w:bottom="${PAGE.margin}" w:left="${PAGE.margin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/styles.xml', styles],
    ['word/numbering.xml', numbering],
    ['word/_rels/document.xml.rels', relsXml([`<Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/>`, `<Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/>`, ...(photo ? [`<Relationship Id="photo" Type="${REL}/image" Target="media/photo.jpeg"/>`] : []), ...rels.map((href, i) => `<Relationship Id="link${i + 1}" Type="${REL}/hyperlink" Target="${esc(href)}" TargetMode="External"/>`)])],
    ...(photo ? [['word/media/photo.jpeg', photo.data]] : []),
  ]);
}

// ---- .pdf ----------------------------------------------------------------------------

const CSS = `@page{size:A4;margin:18mm}*{margin:0;padding:0;box-sizing:border-box}
body{font:10.5pt/1.25 Calibri,Carlito,Arial,sans-serif;color:#000;overflow-wrap:anywhere}a{color:#1f4e79}
h1{font-size:18pt;line-height:1.15}.contact{margin:1pt 0 4pt}
h2{font-size:12.5pt;margin:10pt 0 4pt;padding-bottom:1pt;border-bottom:.5pt solid #808080;break-after:avoid}
h3{font-size:10.5pt;margin:5pt 0 1.5pt;break-after:avoid}
h3 span{font-weight:400}
ul{padding-left:14pt}li{margin-bottom:1.5pt;break-inside:avoid}p{margin-bottom:2pt}`;

// Cropped to a square around the centre and round, so a quarter turn needs no other size.
const styleCss = ({ photo, accent, band }) => (accent ? `
h1,h2{color:#${accent}}h2{border-color:#${accent}}li::marker{color:#${accent}}` : '') + (photo ? `
header{display:flex;align-items:center;gap:6mm;padding:3mm;margin-bottom:3mm;${accent ? `background:#${band};border-bottom:1.5pt solid #${accent};print-color-adjust:exact` : ''}}
header img{flex:none;width:${PHOTO_MM}mm;height:${PHOTO_MM}mm;border-radius:50%;object-fit:cover;transform:rotate(${photo.turn}deg)}` : '');

const LETTER_CSS = '\n.subject{font-weight:700;margin:14pt 0 10pt}.text{margin-bottom:9pt;line-height:1.35}';

function html(nodes, lang, style = {}) {
  const runs = (list) => list.map((r) => {
    if (r.href) return `<a href="${esc(r.href)}">${esc(r.text)}</a>`;
    return r.bold ? `<b>${esc(r.text)}</b>` : esc(r.text);
  }).join('');
  let out = '';
  let inList = false;
  for (const n of nodes) {
    if (inList && n.type !== 'bullet') { out += '</ul>'; inList = false; }
    if (n.type === 'name') out += `<h1>${runs(n.runs)}</h1>`;
    else if (n.type === 'contact') out += `<p class="contact">${n.parts.map(runs).join(' | ')}</p>`;
    else if (n.type === 'section') out += `<h2>${runs(n.runs)}</h2>`;
    else if (n.type === 'paragraph') out += `<p>${runs(n.runs)}</p>`;
    else if (LETTER_STYLE[n.type]) out += `<p class="${n.type}">${runs(n.runs)}</p>`;
    else if (n.type === 'bullet') {
      if (!inList) { out += '<ul>'; inList = true; }
      out += `<li>${runs(n.runs)}</li>`;
    } else {
      const [title, ...rest] = n.parts;
      out += `<h3>${runs(title)}${rest.map((p) => `<span> | ${runs(p)}</span>`).join('')}</h3>`;
    }
  }
  if (inList) out += '</ul>';
  if (style.photo) {
    const end = out.indexOf('</p>') + 4; // of the contact line, which has no </p> in its escaped text
    out = `<header><img alt="" src="data:image/jpeg;base64,${style.photo.data.toString('base64')}"><div>${out.slice(0, end)}</div></header>${out.slice(end)}`;
  }
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(titleOf(nodes, lang, style.kind))}</title><style>${CSS}${style.kind === 'letter' ? LETTER_CSS : styleCss(style)}</style></head><body>${out}</body></html>`;
}

// The normal Edge folders first, then the copy Windows keeps for WebView (newest version).
function findEdge(env = process.env, exists = fs.existsSync, list = (d) => { try { return fs.readdirSync(d); } catch { return []; } }) {
  const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean);
  const normal = roots.map((r) => path.join(r, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find((f) => exists(f));
  if (normal) return normal;
  for (const r of roots) {
    const core = path.join(r, 'Microsoft', 'EdgeCore');
    const found = list(core).filter((v) => /^\d+(\.\d+)+$/.test(v))
      .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
      .map((v) => path.join(core, v, 'msedge.exe')).find((f) => exists(f));
    if (found) return found;
  }
  return null;
}

function printPdf(edge, htmlText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-render-'));
  try {
    const page = path.join(dir, 'cv.html');
    const target = path.join(dir, 'cv.pdf');
    fs.writeFileSync(page, htmlText);
    // --no-pdf-header-footer: without it Edge prints the date and this file's path on every page.
    const r = spawnSync(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--no-pdf-header-footer',
      `--user-data-dir=${path.join(dir, 'profile')}`, `--print-to-pdf=${target}`, pathToFileURL(page).href], { timeout: 45000, stdio: 'ignore', windowsHide: true });
    if (!fs.existsSync(target)) throw new Error(`Edge wrote no PDF (${r.error ? r.error.message : `exit code ${r.status}`})`);
    const text = spawnSync('pdftotext', ['-enc', 'UTF-8', target, '-'], { encoding: 'utf8', maxBuffer: 1e8 });
    return { pdf: fs.readFileSync(target), text: text.status === 0 ? text.stdout : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

// ---- check and write -----------------------------------------------------------------

// Spaces, bullets, separators and hyphens move at line ends, and pdftotext adds direction
// marks around right-to-left text; everything else must be equal.
const essence = (s) => s.normalize('NFKC').replace(/[\s|•\u00AD\u2010\u200E\u200F\u202A-\u202E\u2066-\u2069-]/g, '');

function compare(kind, expected, actual) {
  const a = essence(expected);
  const b = essence(actual);
  if (a === b) return;
  let i = 0;
  while (a[i] === b[i]) i += 1;
  throw new Error(`the ${kind} text differs from the CV near "${a.slice(Math.max(0, i - 15), i + 15)}" (found "${b.slice(Math.max(0, i - 15), i + 15)}")`);
}

const pageCount = (pdf) => (pdf.toString('latin1').match(/\/Type\s*\/Page(?![\w])/g) ?? []).length;

function build(source, lang, edge = findEdge(), print = printPdf, options = {}) {
  const letter = options.kind === 'letter';
  const { nodes: lines, blocks, errors } = (letter ? parseLetter : parseCv)(source);
  if (errors.length) throw new Error(`the ${letter ? 'letter' : 'CV'} has format errors:\n${errors.map((e) => `line ${e.line}: ${e.message}`).join('\n')}`);
  const nodes = letter ? [...lines.slice(0, 2), ...blocks] : lines;
  const expected = nodes.map((n) => (n.parts ? n.parts.map(plain).join(' | ') : n.text)).join('\n');
  const notes = [];
  const style = letter ? { kind: 'letter' } : prepareStyle(options);
  const word = docx(nodes, lang, style);
  compare('.docx', expected, readDocx(word).text);
  if (!edge) return { word, notes: ['PDF not written: Microsoft Edge was not found'] };
  let printed;
  try {
    printed = print(edge, html(nodes, lang, style));
  } catch (e) {
    return { word, notes: [`PDF not written: ${e.message}`] };
  }
  const { pdf, text } = printed;
  if (text === null) notes.push('PDF text not checked: pdftotext was not found');
  else compare('PDF', expected, text);
  const pages = pageCount(pdf);
  notes.push(`${pages} page(s) in the PDF; the .docx may break pages differently`);
  if (letter && pages > 1) notes.push('the letter is longer than one page');
  if (style.photo || style.accent) {
    try {
      const plainPages = pageCount(print(edge, html(nodes, lang)).pdf);
      if (pages > plainPages) notes.push(`the photo or colour made the CV longer: the plain version has ${plainPages} page(s)`);
    } catch (e) {
      notes.push(`page count not compared with the plain version: ${e.message}`);
    }
  }
  return { word, pdf, pages, notes };
}

const USAGE = 'Usage: node render.js <cv.md> --lang tr|en [--photo <file.jpg>] [--accent <hex>] [--out <path without extension>]\n       node render.js <on-yazi.md> --lang tr|en --kind letter [--out <path without extension>]';

// Returns { file, lang, photo, accent, out, kind }, or { usage: message }.
function readArgs(args) {
  let parsed;
  try {
    const text = { type: 'string' };
    parsed = parseArgs({ args, allowPositionals: true, options: { lang: text, photo: text, accent: text, out: text, kind: text } });
  } catch (e) {
    return { usage: `${e.message}\n${USAGE}` };
  }
  const { values, positionals: [file, ...extra] } = parsed;
  if (!file || extra.length || !Object.hasOwn(LANG, values.lang ?? '') || !/\.md$/i.test(file)) return { usage: USAGE };
  if (![undefined, 'cv', 'letter'].includes(values.kind)) return { usage: USAGE };
  if (values.kind === 'letter' && (values.photo !== undefined || values.accent !== undefined)) return { usage: `a letter has no photo or colour\n${USAGE}` };
  if ((values.photo !== undefined || values.accent !== undefined) && !values.out) return { usage: `a photo or colour needs --out, so that the plain files stay as they are\n${USAGE}` };
  if (values.out !== undefined && /(^|[\\/])\.{0,2}$/.test(values.out)) return { usage: `--out needs a file name, not only a folder\n${USAGE}` };
  if (/\.(docx|pdf)$/i.test(values.out ?? '')) return { usage: `give --out without .docx or .pdf; both files are written\n${USAGE}` };
  return { file, ...values };
}

// A styled CV holds a photo, so it never goes over a file or into a repository.
function checkOut(out) {
  const folder = path.dirname(path.resolve(`${out}.docx`));
  if (!fs.existsSync(folder)) throw new Error(`the folder does not exist: ${folder}`);
  for (let d = fs.realpathSync(folder); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) throw new Error(`${folder} is inside a git repository (${d}); choose another folder`);
    if (d === path.dirname(d)) break;
  }
  for (const target of [`${out}.docx`, `${out}.pdf`]) {
    if (fs.existsSync(target)) throw new Error(`${target} already exists; choose another name`);
  }
}

// `exclusive`: never replace a file, also not one that appeared since checkOut.
function writeFiles(base, { word, pdf }, exclusive) {
  const written = [];
  const failed = [];
  for (const [target, data] of [[`${base}.docx`, word], [`${base}.pdf`, pdf]]) {
    if (!data) continue;
    try {
      fs.writeFileSync(target, data, { flag: exclusive ? 'wx' : 'w' });
      written.push(target);
    } catch (e) {
      failed.push(exclusive ? `${target} was not written (${e.code})`
        : `${target} was not written (${e.code}; is it open in another program?), so any older copy is out of date`);
    }
  }
  return { written, failed };
}

module.exports = { build, compare, findEdge, html, writeFiles };

if (require.main === module) {
  const { usage, file, lang, photo, accent, out, kind } = readArgs(process.argv.slice(2));
  if (usage) {
    process.stderr.write(`${usage}\n`);
    process.exit(2);
  }
  try {
    if (out) checkOut(out);
    if (photo !== undefined && !fs.existsSync(photo)) throw new Error(`there is no photo at ${photo}`);
    const { word, pdf, notes } = build(fs.readFileSync(file, 'utf8'), lang, undefined, undefined, { photo: photo && fs.readFileSync(photo), accent, kind });
    const base = out ?? file.replace(/\.md$/i, '');
    const { written, failed } = writeFiles(base, { word, pdf }, Boolean(out));
    for (const target of written) process.stdout.write(`written: ${target}\n`);
    if (failed.length) process.exitCode = 1;
    notes.push(...failed);
    if (!pdf && fs.existsSync(`${base}.pdf`)) notes.push(`${base}.pdf is from an earlier run and is out of date`);
    for (const n of notes) process.stdout.write(`note: ${n}\n`);
  } catch (e) {
    process.stderr.write(`render.js: ${e.message}\n`);
    process.exit(1);
  }
}
