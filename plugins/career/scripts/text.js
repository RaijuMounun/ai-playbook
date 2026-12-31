// Prints the text to paste, without the evidence comments. A cover letter: the subject, then the
// message without the contact line and the address. A LinkedIn text: each field under its name.
// Usage: node text.js <on-yazi.md> --kind letter
//        node text.js <linkedin-en.md> --kind linkedin
// Exit code: 0 = printed, 1 = format errors or unreadable file, 2 = wrong usage.
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { parseLetter } = require('./letter-format.js');
const { parseLinkedin } = require('./linkedin-format.js');

// Pasted text has no links, so the address is written out unless the label already is it.
const bare = (url) => url.replace(/^(?:mailto:|https:\/\/)?(?:www\.)?/, '').replace(/\/$/, '');
const written = (runs) => runs.map((r) => (r.href && bare(r.href) !== bare(r.text) ? `${r.text} (${r.href.replace(/^mailto:/, '')})` : r.text)).join('');

function refuse(errors, what) {
  if (errors.length) throw new Error(`${what} has format errors:\n${errors.map((e) => `line ${e.line}: ${e.message}`).join('\n')}`);
}

function letterText(source) {
  const { blocks, errors } = parseLetter(source);
  refuse(errors, 'the letter');
  const of = (type) => blocks.filter((b) => b.type === type).map((b) => written(b.runs));
  const paragraphs = of('text');
  return {
    subject: of('subject')[0],
    body: [...paragraphs, of('signoff').join('\n')].join('\n\n'),
    words: paragraphs.slice(1).join(' ').split(/\s+/).length, // without salutation and sign-off
  };
}

function linkedinText(source) {
  const { fields, errors } = parseLinkedin(source);
  refuse(errors, 'the LinkedIn text');
  const out = fields.filter((f) => f.section !== 'Skills').map((f) => {
    const size = f.length ? `${f.length} of ${f.limit} characters` : 'no description';
    return `=== ${f.section}${f.title ? `: ${f.title}` : ''} (${size}) ===\n${f.length ? `${f.text}\n` : ''}`;
  });
  const skills = fields.filter((f) => f.section === 'Skills').map((f) => `${f.text}\n`);
  if (skills.length) out.push(`=== Skills (add one by one) ===\n${skills.join('')}`);
  return out.join('\n');
}

module.exports = { letterText, linkedinText };

if (require.main === module) {
  let args = { values: {}, positionals: [] };
  try {
    args = parseArgs({ allowPositionals: true, options: { kind: { type: 'string' } } });
  } catch { /* falls through to the usage message */ }
  if (args.positionals.length !== 1 || !['letter', 'linkedin'].includes(args.values.kind)) {
    process.stderr.write('Usage: node text.js <file.md> --kind letter|linkedin\n');
    process.exit(2);
  }
  try {
    const source = fs.readFileSync(args.positionals[0], 'utf8');
    if (args.values.kind === 'linkedin') process.stdout.write(linkedinText(source));
    else {
      const { subject, body, words } = letterText(source);
      process.stdout.write(`Subject: ${subject}\n\n${body}\n`);
      process.stderr.write(`note: ${words} words\n`);
    }
  } catch (e) {
    process.stderr.write(`text.js: ${e.message}\n`);
    process.exit(1);
  }
}
