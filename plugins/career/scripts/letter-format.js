// Parser for a cover letter: the cv.md subset with other rules, shared by check.js, text.js
// and render.js. The grammar is in docs/design/career.md, section 13.
const { parseInline, plain, ID, INVISIBLE } = require('./cv-format.js');

// "<!-- - -->" says that a line claims nothing. Only these fixed forms may carry it, so that a
// sentence without a source cannot pass by position alone.
const SALUTATION = /^(?:Sayın|Merhaba|Dear|Hello)(?: (?:&|[\p{L}.'’/-]+)){0,7},$/u;
const DATE = /^(?:\p{L}[\p{L} .-]{0,30}, )?(?:\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\.? \p{L}+ \d{4}|\p{L}+ \d{1,2}, \d{4})$/u;
const SIGN_OFFS = ['Saygılarımla', 'İyi çalışmalar', 'Yours sincerely', 'Yours faithfully', 'Sincerely', 'Kind regards'];
const CLOSINGS = [
  'Zaman ayırdığınız için teşekkür ederim.', 'İlginiz için teşekkür ederim.', 'Görüşme fırsatı bulursam memnun olurum.',
  'Thank you for your time.', 'Thank you for your time and consideration.', 'I would be glad to talk.', 'I look forward to hearing from you.',
];
const same = (list, text) => list.some((s) => s.replace(/[.,]$/, '') === text.replace(/[.,]$/, ''));
// A full stop is fine only in a company form: "A.Ş.", "S.p.A.", "Ltd. Şti.", "Inc.".
const isAddress = (text) => text.length <= 60 && (!/\.$/.test(text) || /\p{L}\.\p{Lu}\.$| (?:Şti|ŞTİ|Inc|Ltd|Co|Corp)\.$/u.test(text));

// Returns { nodes, blocks, errors }. `nodes` has one item per line, for the evidence check:
// { type, line, ids, runs | parts, text }, with type name, contact, address, subject,
// salutation, sentence, closing or signoff. `blocks` is the letter as it is laid out, after
// the name and contact line: { type: address | subject | text | signoff, runs, text }.
function parseLetter(source) {
  const nodes = [];
  const errors = [];
  let gap = false;

  source.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    const fail = (message) => errors.push({ line, message });
    if (!raw.trim()) { gap = true; return; }
    if (INVISIBLE.test(raw)) fail('invisible character in the line');
    if (/^\s/.test(raw)) fail('indented lines are not allowed');

    const comment = raw.match(/\s*<!--(.*?)-->\s*$/);
    const marks = comment ? comment[1].trim().split(/[\s,]+/).filter(Boolean) : [];
    const free = marks.length === 1 && marks[0] === '-';
    const ids = free ? [] : marks;
    for (const id of ids) if (!ID.test(id)) fail(`"${id}" is not an entry ID`);
    const body = (comment ? raw.slice(0, comment.index) : raw).trim();
    if (!body) { fail('a comment with no text'); return; }

    const heading = body.match(/^(#{1,6})\s+(.*)$/);
    const subjects = nodes.filter((n) => n.type === 'subject').length;
    let type;
    if (heading) {
      type = { 1: 'name', 2: 'subject' }[heading[1].length];
      if (!type) { fail('the only headings are "# <name>" and "## <subject>"'); return; }
      if (type === 'subject' && subjects) fail('only one subject is allowed');
    } else if (nodes.length === 1 && nodes[0].type === 'name') type = 'contact';
    else type = subjects ? 'sentence' : 'address';
    if (type === 'name' && nodes.length) fail('the name must be the first line, and only once');
    if (type !== 'name' && !nodes.length) fail('the file must start with "# <name>"');
    if (!heading && /^([-*+]\s|\d+[.)]\s|\||>|---|===|```)/.test(body)) fail('only plain sentences are allowed (no list, table, quote or rule)');

    const inline = [];
    const node = { type, line, ids, free, gap };
    const rest = heading ? heading[2] : body;
    if (type === 'contact') {
      node.parts = rest.split(/\s+\|\s+/).map((p) => parseInline(p, inline));
      node.text = node.parts.map(plain).join(' | ');
    } else {
      node.runs = parseInline(rest, inline);
      node.text = plain(node.runs);
      if (node.runs.some((r) => r.bold)) fail('bold text is not allowed in a letter');
    }
    inline.forEach(fail);
    nodes.push(node);
    gap = false;
  });

  if (!nodes.length) return { nodes, blocks: [], errors: [{ line: 1, message: 'the file is empty' }] };
  const at = (node, message) => errors.push({ line: node.line, message });
  if (nodes[0].type === 'name' && nodes[1]?.type !== 'contact') at(nodes[0], 'no contact line under the name');
  if (!nodes.some((n) => n.type === 'subject')) at(nodes.at(-1), 'no subject ("## <subject>")');

  // What each line under the subject is, by its place.
  const text = nodes.filter((n) => n.type === 'sentence');
  if (text.length) text[0].type = 'salutation';
  if (text.length > 1) text.at(-1).type = 'signoff';
  if (text.length > 2 && text.at(-2).free) text.at(-2).type = 'closing';
  if (!text.some((n) => n.type === 'sentence')) at(nodes.at(-1), 'no sentence between the salutation and the sign-off');

  const address = nodes.filter((n) => n.type === 'address');
  const dates = address.filter((n) => DATE.test(n.text));
  if (dates.length > 1) at(dates[1], 'only one date is allowed');
  if (address.length - dates.length > 4) at(address.at(-1), 'at most four address lines are allowed');
  for (const n of nodes) {
    if (n.free && n.runs?.some((r) => r.href)) at(n, 'a line that claims nothing cannot hold a link');
    if (n.type === 'address') {
      if (!n.free) at(n, 'a date or address line is marked "<!-- - -->"');
      if (!DATE.test(n.text) && !isAddress(n.text)) at(n, 'an address line has at most 60 characters and no full stop at the end');
    } else if (n.type === 'salutation') {
      if (!n.free || !SALUTATION.test(n.text)) at(n, 'a salutation starts with Sayın, Merhaba, Dear or Hello, has at most eight words, ends with a comma and is marked "<!-- - -->"');
    } else if (n.type === 'signoff') {
      if (!n.free || !same(SIGN_OFFS, n.text)) at(n, `the letter must end with a sign-off marked "<!-- - -->": ${SIGN_OFFS.join(', ')}`);
    } else if (n.type === 'closing') {
      if (!same(CLOSINGS, n.text)) at(n, `a closing sentence without a source must be one of: ${CLOSINGS.join(' ')}`);
    } else if (n.type === 'contact' && !n.ids.length) at(n, 'no contact line under the name: it cites the K entries it comes from');
    else if (n.free) {
      at(n, n.type === 'subject' ? 'the subject needs an entry ID' : 'this line needs an entry ID: below the subject, only the salutation, a listed closing sentence and the sign-off can claim nothing');
    } else if (!n.ids.length) at(n, 'no entry ID at the end of the line');
  }
  errors.sort((a, b) => a.line - b.line);

  const blocks = [];
  for (const n of nodes) {
    if (n.type === 'name' || n.type === 'contact') continue;
    const type = { address: 'address', subject: 'subject', signoff: 'signoff' }[n.type] ?? 'text';
    const last = blocks.at(-1);
    if (type === 'text' && last?.type === 'text' && !n.gap && !last.salutation) last.runs.push({ text: ' ' }, ...n.runs);
    else blocks.push({ type, runs: [...n.runs], salutation: n.type === 'salutation' });
  }
  if (nodes[0].type === 'name') blocks.push({ type: 'signoff', runs: nodes[0].runs });
  return { nodes, errors, blocks: blocks.map(({ type, runs }) => ({ type, runs, text: plain(runs) })) };
}

module.exports = { parseLetter };
