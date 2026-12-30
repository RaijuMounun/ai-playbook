// Prints a cover letter as the text to paste: the subject, then the message without the
// evidence comments, the contact line and the address.
// Usage: node text.js <on-yazi.md> --kind letter
// Exit code: 0 = printed, 1 = format errors or unreadable file, 2 = wrong usage.
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { parseLetter } = require('./letter-format.js');

// Pasted text has no links, so the address is written out unless the label already is it.
const bare = (url) => url.replace(/^(?:mailto:|https:\/\/)?(?:www\.)?/, '').replace(/\/$/, '');
const written = (runs) => runs.map((r) => (r.href && bare(r.href) !== bare(r.text) ? `${r.text} (${r.href.replace(/^mailto:/, '')})` : r.text)).join('');

function letterText(source) {
  const { blocks, errors } = parseLetter(source);
  if (errors.length) throw new Error(`the letter has format errors:\n${errors.map((e) => `line ${e.line}: ${e.message}`).join('\n')}`);
  const of = (type) => blocks.filter((b) => b.type === type).map((b) => written(b.runs));
  const paragraphs = of('text');
  return {
    subject: of('subject')[0],
    body: [...paragraphs, of('signoff').join('\n')].join('\n\n'),
    words: paragraphs.slice(1).join(' ').split(/\s+/).length, // without salutation and sign-off
  };
}

module.exports = { letterText };

if (require.main === module) {
  let args = { values: {}, positionals: [] };
  try {
    args = parseArgs({ allowPositionals: true, options: { kind: { type: 'string' } } });
  } catch { /* falls through to the usage message */ }
  if (args.positionals.length !== 1 || args.values.kind !== 'letter') {
    process.stderr.write('Usage: node text.js <on-yazi.md> --kind letter\n');
    process.exit(2);
  }
  try {
    const { subject, body, words } = letterText(fs.readFileSync(args.positionals[0], 'utf8'));
    process.stdout.write(`Subject: ${subject}\n\n${body}\n`);
    process.stderr.write(`note: ${words} words\n`);
  } catch (e) {
    process.stderr.write(`text.js: ${e.message}\n`);
    process.exit(1);
  }
}
