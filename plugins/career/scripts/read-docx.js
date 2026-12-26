// Prints the text of a .docx, with notes on the parts CV-parsing software often misses.
// Usage: node read-docx.js <file.docx>
const fs = require('node:fs');
const { unzip } = require('./zip.js');

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  if (hex || dec) return String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec));
  return ENTITIES[name] ?? all;
});

function xmlText(xml) {
  const out = [];
  let text = '';
  // Word stores a text box twice; the Fallback copy is for old versions.
  const body = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
    .replace(/<w:moveFrom\b[^>]*>[\s\S]*?<\/w:moveFrom>/g, ''); // the old place of moved text
  for (const m of body.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr|noBreakHyphen)(?:\s[^>]*)?\/>|<\/w:p>|<\/?w:txbxContent>/g)) {
    if (m[1] !== undefined) text += decode(m[1]);
    else if (m[2]) text += { tab: '\t', noBreakHyphen: '-' }[m[2]] ?? '\n';
    else { out.push(text); text = ''; }
  }
  if (text) out.push(text);
  return out.filter((l) => l.trim()).join('\n');
}

function readDocx(buf) {
  const files = unzip(buf);
  const doc = files.get('word/document.xml')?.toString('utf8');
  if (!doc) throw new Error('not a Word document (word/document.xml is missing)');
  // Tab stops inside paragraph properties are settings, not text.
  const strip = (xml) => xml.replace(/<w:tabs>[\s\S]*?<\/w:tabs>/g, '');
  const notes = [];
  for (const [name, data] of files) {
    const kind = name.match(/^word\/(header|footer)\d*\.xml$/)?.[1];
    const text = kind && xmlText(strip(data.toString('utf8')));
    if (text) notes.push(`text in the page ${kind}: ${text.replace(/\n/g, ' / ')}`);
  }
  if (/<w:tbl>/.test(doc)) notes.push('uses a table');
  if (/<w:txbxContent>/.test(doc)) notes.push('uses a text box');
  if (/<w:cols\b[^>]*w:num="([2-9]|\d\d)"/.test(doc)) notes.push('uses columns');
  if (/<w:drawing>|<w:pict>/.test(doc)) notes.push('has an image or drawing');
  if (/<w:vanish(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(doc)) notes.push('has hidden text');
  return { text: xmlText(strip(doc)), notes };
}

module.exports = { readDocx };

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    process.stderr.write('Usage: node read-docx.js <file.docx>\n');
    process.exit(2);
  }
  try {
    const { text, notes } = readDocx(fs.readFileSync(file));
    process.stdout.write(`${text}\n${notes.map((n) => `\nNOTE: ${n}`).join('')}\n`);
  } catch (e) {
    process.stderr.write(`read-docx.js: ${e.message}\n`);
    process.exit(1);
  }
}
