// Parser for the text of a LinkedIn profile: the cv.md grammar with other rules, shared by
// check.js and text.js. The rules are in docs/design/career.md, section 13.
const { parseCv } = require('./cv-format.js');

// Characters, counted as pasted: with line breaks and bullet marks.
const LIMITS = { Headline: 220, About: 2600, Experience: 2000, Projects: 2000, Volunteering: 2000 };
const SECTIONS = [...Object.keys(LIMITS), 'Skills'];
const WITH_ENTRIES = ['Experience', 'Projects', 'Volunteering'];
const jobs = (node) => node.ids.filter((id) => id.startsWith('I')).map((id) => id.split('.')[0]);

// Returns { nodes, fields, errors }. `nodes` is as in parseCv, each with its `section`. `fields`
// is what gets pasted: { section, title, text, length, limit }, one for each headline, About and
// entry, and one for each skill. `title` is null outside an entry.
function parseLinkedin(source) {
  const { nodes, errors } = parseCv(source, { contact: false });
  const lines = source.split(/\r?\n/);
  const at = (node, message) => errors.push({ line: node.line, message });
  const fields = [];
  let section = null; // the node of the current "## " line
  let entry = null;
  let field = null;
  const open = (node, title) => { field = { node, section: section.text, title, text: '', last: null }; fields.push(field); };

  const seen = new Set();
  const filled = new Set();
  for (const node of nodes) {
    if ((node.parts?.flat() ?? node.runs).some((r) => r.bold)) at(node, 'bold text is not allowed: LinkedIn shows plain text');
    if ((node.parts?.flat() ?? node.runs).some((r) => r.href)) at(node, 'a link is not allowed: LinkedIn shows plain text, so write the address out');
    if (node.type === 'name') continue;
    if (node.type === 'section') {
      if (!SECTIONS.includes(node.text)) at(node, `a section is one of: ${SECTIONS.join(', ')}`);
      if (seen.has(node.text)) at(node, `"${node.text}" is allowed only once`);
      seen.add(node.text);
      section = node;
      entry = field = null;
      continue;
    }
    if (!section) continue; // parseCv reports it
    filled.add(section);
    node.section = section.text;

    if (node.section === 'Experience') {
      if (!jobs(node).length || node.ids.some((id) => /^[PA]/.test(id))) at(node, 'a line under Experience cites a job (I) and no project (P) or activity (A)');
      else if (node.type !== 'entry' && entry && jobs(entry).length && !jobs(node).every((id) => jobs(entry).includes(id))) at(node, `this line cites a job other than the job it stands under: ${jobs(entry).join(' ')}`);
    }
    if (node.type === 'entry') {
      if (!WITH_ENTRIES.includes(node.section)) at(node, `a "### " entry is allowed only under ${WITH_ENTRIES.join(', ')}`);
      entry = node;
      open(node, node.text);
      continue;
    }
    if (node.section === 'Skills') {
      if (node.type !== 'bullet' || /[,;:]/.test(node.text)) at(node, 'one skill per line: "- <skill>"');
      open(node, null);
    } else if (WITH_ENTRIES.includes(node.section) && !entry) {
      at(node, `text under ${node.section} belongs under an entry ("### ")`);
      continue;
    } else if (node.section === 'Headline' && (field || node.type !== 'paragraph')) {
      at(node, 'the headline is one line of plain text');
      continue;
    } else if (!field) open(section, null);

    const bullet = node.type === 'bullet';
    const gap = !lines[node.line - 2].trim();
    if (field.last) field.text += gap ? '\n\n' : bullet || field.last.type === 'bullet' ? '\n' : ' ';
    field.text += bullet && node.section !== 'Skills' ? `- ${node.text}` : node.text;
    field.last = node;
  }

  if (nodes.length && !seen.size) at(nodes[0], `no section: ${SECTIONS.join(', ')}`);
  for (const node of nodes) if (node.type === 'section' && !filled.has(node)) at(node, `"${node.text}" is empty`);
  for (const f of fields) {
    f.length = f.text.length;
    f.limit = LIMITS[f.section];
    if (f.length > f.limit) at(f.node, `${f.title ?? f.section} has ${f.length} characters, the limit is ${f.limit}`);
  }
  errors.sort((a, b) => a.line - b.line);
  return { nodes, errors, fields: fields.map(({ section: s, title, text, length, limit }) => ({ section: s, title, text, length, limit })) };
}

module.exports = { parseLinkedin };
