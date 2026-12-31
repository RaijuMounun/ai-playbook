// Parser for cv.md, the strict Markdown subset that check.js and render.js share.
// The grammar is in docs/design/career.md, section 6. Anything outside it is an error,
// so a construct that would break a plain CV (table, image, hidden text) cannot pass silently.

const ID = /^[A-Z]\d+(?:\.\d+)?$/;
// Zero-width and other invisible characters, a way to hide text from the reader, and control
// characters, which XML forbids: Word would refuse the .docx.
const INVISIBLE = /[\x00-\x08\x0B-\x1F\x7F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/;

// Splits "text **bold** [label](url)" into runs. Pushes problems to `errors`.
function parseInline(text, errors) {
  const runs = [];
  const push = (t, extra) => { if (t) runs.push({ text: t, ...extra }); };
  const token = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;
  let last = 0;
  for (const m of text.matchAll(token)) {
    push(text.slice(last, m.index));
    if (m[1] !== undefined) push(m[1], { bold: true });
    else {
      if (!/^(https:\/\/|mailto:)/.test(m[3])) errors.push(`link target must start with https:// or mailto: (${m[3]})`);
      push(m[2], { href: m[3] });
    }
    last = m.index + m[0].length;
  }
  push(text.slice(last));
  for (const run of runs) {
    if (/!$/.test(run.text) && runs[runs.indexOf(run) + 1]?.href) errors.push('images are not allowed');
    if (/\*/.test(run.text)) errors.push('only **bold** and [text](url) are allowed inline');
    if (/`/.test(run.text)) errors.push('code marks are not allowed');
    if (/<\/?[a-z][^>]*>|<!--/i.test(run.text)) errors.push('HTML is not allowed');
    if (/\[[^\]]*\]/.test(run.text)) errors.push(`unfilled blank: ${run.text.match(/\[[^\]]*\]/)[0]}`);
  }
  return runs;
}

const plain = (runs) => runs.map((r) => r.text).join('');

// Returns { nodes, errors }. A node is { type, line, ids, runs | parts, text }, with type one of
// name, contact, section, paragraph, entry, bullet. `parts` holds the runs of each " | " part.
// With `contact: false` the file has no contact line.
function parseCv(source, { contact = true } = {}) {
  const nodes = [];
  const errors = [];
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = i + 1;
    const fail = (message) => errors.push({ line, message });
    if (!raw.trim()) return;
    if (INVISIBLE.test(raw)) fail('invisible character in the line');
    if (/^\s/.test(raw)) fail('indented lines are not allowed');

    const comment = raw.match(/\s*<!--(.*?)-->\s*$/);
    const ids = comment ? comment[1].trim().split(/[\s,]+/).filter(Boolean) : [];
    for (const id of ids) if (!ID.test(id)) fail(`"${id}" is not an entry ID`);
    const body = (comment ? raw.slice(0, comment.index) : raw).trim();
    if (!body) return fail('a comment with no text');

    let type;
    let rest;
    let m;
    if ((m = body.match(/^(#{1,6})\s+(.*)$/))) {
      type = { 1: 'name', 2: 'section', 3: 'entry' }[m[1].length];
      rest = m[2];
      if (!type) return fail('only #, ## and ### headings are allowed');
    } else if ((m = body.match(/^-\s+(.*)$/))) {
      type = 'bullet';
      rest = m[1];
    } else if (/^([*+]\s|\d+[.)]\s|\||>|---|===|```)/.test(body)) {
      return fail('only "- " bullets, headings and plain lines are allowed (no table, quote, rule or numbered list)');
    } else {
      type = contact && nodes.length === 1 && nodes[0].type === 'name' ? 'contact' : 'paragraph';
      rest = body;
    }

    if (type === 'name' && nodes.length) fail('the name must be the first line, and only once');
    if (type !== 'name' && !nodes.length) fail('the file must start with "# <name>"');
    if (['paragraph', 'entry', 'bullet'].includes(type) && !nodes.some((n) => n.type === 'section')) fail('text before the first "## " section');
    if (type === 'section' && ids.length) fail('a section title carries no ID');
    if (type !== 'section' && !ids.length) fail('no entry ID at the end of the line');

    const inline = [];
    const node = { type, line, ids };
    if (type === 'entry' || type === 'contact') {
      node.parts = rest.split(/\s+\|\s+/).map((p) => parseInline(p, inline));
      node.text = node.parts.map(plain).join(' | ');
      if (type === 'entry' && node.parts.length > 3) fail('an entry has at most: title | organisation or type | dates');
    } else {
      node.runs = parseInline(rest, inline);
      node.text = plain(node.runs);
    }
    inline.forEach(fail);
    nodes.push(node);
  });

  if (!nodes.length) errors.push({ line: 1, message: 'the file is empty' });
  else if (contact && nodes[0].type === 'name' && nodes[1]?.type !== 'contact') errors.push({ line: nodes[0].line, message: 'no contact line under the name' });
  return { nodes, errors };
}

// Every link target in a node.
const links = (node) => (node.parts ? node.parts.flat() : node.runs).filter((r) => r.href).map((r) => r.href);

module.exports = { parseCv, parseInline, links, plain, ID, INVISIBLE };
