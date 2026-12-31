// Tests for opened-pages.js. Run: node --test plugins/research/scripts/*.test.js

const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openedIn, unmarkedSources } = require('./opened-pages.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opened-pages-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

let n = 0;
// Each call: [tool name, input, result text, is_error]
function opened(...calls) {
  const file = path.join(root, `t${++n}.jsonl`);
  const lines = calls.flatMap(([name, input, text, is_error], i) => [
    { message: { content: [{ type: 'tool_use', id: `c${i}`, name, input }] } },
    { message: { content: [{ type: 'tool_result', tool_use_id: `c${i}`, content: [{ type: 'text', text }], is_error }] } },
  ]);
  fs.writeFileSync(file, ['broken line', '{"message":{"content":"brief"}}', ...lines.map((l) => JSON.stringify(l))].join('\n'));
  return openedIn(file);
}
const fetched = (url, text = 'page', is_error = false) => ['WebFetch', { url }, text, is_error];

test('only a page that was fetched successfully counts as opened', () => {
  const is = opened(
    fetched('https://ok.org/a'),
    fetched('https://no.org/403', 'The server returned HTTP 403 Forbidden.'),
    fetched('https://no.org/reset', 'read ECONNRESET', true),
    ['WebSearch', { query: 'x' }, 'Links: https://seen.org/x'],
  );
  assert.ok(is('https://ok.org/a'));
  for (const url of ['https://no.org/403', 'https://no.org/reset', 'https://seen.org/x', 'https://ok.org/ab', 'https://ok.org']) assert.ok(!is(url), url);
});

test('a redirect counts only when its target was opened', () => {
  const text = (from, to) => `REDIRECT DETECTED: not fetched.\nOriginal URL: ${from}\nRedirect URL: ${to}`;
  const is = opened(
    fetched('https://a.org/old', text('https://a.org/old', 'https://b.org/new')),
    fetched('https://b.org/new'),
    fetched('https://a.org/lost', text('https://a.org/lost', 'https://b.org/lost')),
  );
  assert.ok(is('https://a.org/old') && is('https://b.org/new'));
  assert.ok(!is('https://a.org/lost'));
});

test('the usual other addresses of a page are the same page', () => {
  for (const [open, cite] of [
    ['http://www.a.org/x/', 'https://a.org/X#part'],
    ['https://a.org/docs/x.md', 'https://a.org/docs/x'],
    ['https://a.org/x', 'https://a.org/x?utm_source=chat'],
    ['https://raw.githubusercontent.com/o/r/refs/heads/main/src/a.js', 'https://github.com/o/r/blob/main/src/a.js'],
    ['https://api.github.com/repos/o/r', 'https://github.com/o/r'],
    ['https://arxiv.org/pdf/2501.01234v2', 'https://arxiv.org/abs/2501.01234'],
    ['https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12/', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12'],
    ['https://www.ncbi.nlm.nih.gov/pubmed/77', 'https://pubmed.ncbi.nlm.nih.gov/77/'],
  ]) assert.ok(opened(fetched(open))(cite), cite);
  // A link is read out of the text up to a bracket or quote, so the opened address is cut there too.
  for (const url of ['https://cell.com/fulltext/S0960-9822(03)00135-0', "https://a.org/The-Brain's-Energy/1"]) {
    assert.deepStrictEqual(unmarkedSources(`- [A](${url}) (opened)`, opened(fetched(url))), [], url);
  }
  assert.ok(!opened(fetched('https://a.org/x?id=1'))('https://a.org/x?id=2'));
  assert.ok(!opened(fetched('https://arxiv.org/abs/2501.01234'))('https://arxiv.org/abs/2501.99999'));
});

test('a wall in place of the page does not count, a page that talks about one does', () => {
  for (const [i, text] of [
    "[WebFetch note: this answer is from https://pubmed.ncbi.nlm.nih.gov/1/] The page doesn't contain an abstract. It only shows a message asking you to enable cookies for pubmed.ncbi.nlm.nih.gov and reload the page.",
    'The page you provided only says "Cookies must be enabled" for pubmed.ncbi.nlm.nih.gov.',
    'The content you provided is a browser verification page (reCAPTCHA) from pmc.ncbi.nlm.nih.gov.',
    'The page is only "Checking your browser before accessing".',
    '**404 - Sayfa Bulunamadı** (404 - Page Not Found)',
    'It shows only a security check page for www.a.org.',
  ].entries()) assert.ok(!opened(fetched(`https://a.org/${i}`, text))(`https://a.org/${i}`), text);
  for (const text of [`How to pass a security check: ${'long text '.repeat(150)}`, 'The backup needs you to sign in to the account.']) {
    assert.ok(opened(fetched('https://a.org/x', text))('https://a.org/x'), text.slice(0, 40));
  }
});

test('an abstract read through the public API of Europe PMC or PubMed counts for the usual addresses of the paper', () => {
  const api = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=sugar&resultType=core&format=json';
  const is = opened(fetched(api, 'Title: Sugar. PMID 7474248, DOI: 10.1001/jama.1995.03530200053037. No effect.'));
  for (const url of ['https://pubmed.ncbi.nlm.nih.gov/7474248/', 'https://doi.org/10.1001/jama.1995.03530200053037', 'https://europepmc.org/article/MED/7474248', api]) assert.ok(is(url), url);
  assert.ok(!is('https://pubmed.ncbi.nlm.nih.gov/7474249/'));
  assert.ok(opened(['Bash', { command: 'curl "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=7474248"' }, 'abstract'])('https://pubmed.ncbi.nlm.nih.gov/7474248'));
  assert.ok(!opened(fetched('https://a.org/x', 'cites PMID 7474248'))('https://pubmed.ncbi.nlm.nih.gov/7474248'), 'only the API gives abstracts');
});

test('pages read through Bash count: curl, a shell variable in the address, git and gh', () => {
  const is = opened(
    ['Bash', { command: 'curl -sL "https://a.org/x" | head' }, 'ok'],
    ['Bash', { command: 'for i in 1 2; do curl -s https://b.org/p/$i.html; done' }, 'ok'],
    ['Bash', { command: 'gh api repos/O/r/issues/5' }, 'ok'],
    ['Bash', { command: 'gh issue list -R o/q' }, 'ok'],
    ['Bash', { command: 'for r in o/loop o/loop2; do curl -s https://api.github.com/repos/$r; done' }, 'ok'],
    ['Bash', { command: 'git clone https://github.com/o/cloned.git' }, 'ok'],
    ['Bash', { command: 'curl https://c.org/x' }, 'failed', true],
    ['Bash', { command: 'curl https://c.org/refused' }, '<title>403 Forbidden</title>'],
    ['Bash', { command: 'echo "blocked: https://c.org/named"' }, 'ok'],
    ['Bash', { command: 'curl https://d.org/1; curl https://d.org/2; false' }, 'page '.repeat(200), true],
    fetched('https://raw.githubusercontent.com/o/readme/main/README.md'),
  );
  for (const url of ['https://a.org/x', 'https://b.org/p/2.html', 'https://github.com/o/r/issues/5', 'https://github.com/o/r', 'https://github.com/o/q',
    'https://github.com/o/loop', 'https://github.com/o/loop2', 'https://github.com/o/cloned', 'https://github.com/o/readme', 'https://d.org/2']) assert.ok(is(url), url);
  for (const url of ['https://c.org/x', 'https://c.org/refused', 'https://c.org/named', 'https://b.org/p/3.html', 'https://b.org/q', 'https://github.com/o/r2', 'https://github.com/x/y']) assert.ok(!is(url), url);
});

test('a command that only names an address, or asks only for its status, opens nothing', () => {
  const A = 'https://a.org/x';
  for (const command of [
    `cat > d.md <<'EOF'\nlimits requests [A](${A}) (opened)\ncurl is a tool\nEOF`,
    `echo "requests, curl and gh: ${A}"`,
    `curl -s -o /dev/null -w "%{http_code}" ${A}`,
    `curl -sI ${A}`,
    `curl --head ${A}`,
    `for u in ${A} https://b.org/y; do curl -s -o /dev/null -w "%{http_code}" $u; done`,
  ]) assert.ok(!opened(['Bash', { command }, 'HTTP/2 200'])(A), command);
  const mixed = opened(['Bash', { command: `curl -sI https://b.org/y; curl -s ${A}` }, 'page']);
  assert.ok(mixed(A) && !mixed('https://b.org/y'));
});

test('a script that gets the address, or a variable that holds it, does open the page', () => {
  const A = 'https://a.org/x';
  for (const command of [
    `python f.py ${A}`,
    `python - <<'EOF'\nimport urllib.request\nprint(urllib.request.urlopen("${A}").read())\nEOF`,
    `B=https://a.org; curl -s $B/x`,
    `B="https://a.org"\ncurl -s "\${B}/x" | head`,
    `for u in ${A} https://b.org/y; do curl -s "$u" | head -5; done`,
    `cd tmp && curl -sL -o page.html ${A} && grep title page.html`,
    `get(){ curl -sL -o "$1" -w "%{http_code}" "$2"; }\nget x.html ${A}`,
    `python -X utf8 f.py \\\n  https://b.org/y \\\n  ${A}`,
    `for u in https://b.org/y ${A}; do h=$(curl -sL "$u"); echo "$h" | head -2; done`,
  ]) assert.ok(opened(['Bash', { command }, 'page text'])(A), command);
  assert.ok(!opened(['Bash', { command: 'B=https://a.org/docs; curl -s $B/x' }, 'page'])('https://a.org/docs'));
  assert.ok(!opened(['Bash', { command: 'for i in 1 2; do curl -s https://a.org/p/$i; done' }, 'page'])('https://a.org/p/done'));
});

test('a search that lists or finds no paper reads none, and a strange address breaks nothing', () => {
  const E = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?resultType=core&format=json&query=';
  const paper = 'https://pubmed.ncbi.nlm.nih.gov/12345678';
  assert.ok(!opened(fetched('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=sugar', '12345678'))(paper));
  assert.ok(!opened(fetched(`${E}EXT_ID:12345678`, '{"hitCount":0}'))(paper));
  assert.ok(!opened(fetched(`${E}EXT_ID:12345678`, 'The response contains no results.'))(paper));
  assert.ok(!opened(fetched(E.replace('core', 'lite'), 'PMID 12345678, title only'))(paper));
  assert.ok(opened(fetched(`${E}EXT_ID:12345678`, 'Title: Sugar. Abstract: no effect.'))(paper));
  assert.ok(opened(fetched(`${E}%E7ocuk`, 'PMID 12345678. Abstract: x'))(paper));
});

test('the same address in another spelling is the same page', () => {
  assert.ok(opened(fetched('https://tr.wikipedia.org/wiki/Şeker'))('https://tr.wikipedia.org/wiki/%C5%9Eeker'));
  assert.ok(opened(fetched('https://a.org/p?id=2'))('https://a.org/p?utm_source=x&id=2'));
  assert.ok(opened(fetched('https://a.org/p?id=2'))('https://a.org/p?id=2&utm_source=x'));
});

test('a mark in other words, and a Turkish report, are understood', () => {
  const report = (text) => unmarkedSources(text, () => false);
  const A = 'https://a.org/x';
  for (const ok of [`- [A](${A}) (tier 3, search snippet)`, `1. [A](${A}), 2024: yalnız arama sonucunda görüldü`, `## Doğrulanamayanlar\n- ${A}`]) assert.deepStrictEqual(report(ok), [], ok);
  assert.deepStrictEqual(report(`1. [A](${A}), 2024: açıldı`), [A]);
});

test('an unopened page needs its own mark next to the link', () => {
  const report = (text) => unmarkedSources(text, () => false);
  const A = 'https://a.org/x';
  for (const ok of [
    `- Claim. [A](${A}) (2024, tier 1, snippet)`,
    `| ${A} | snippet |`,
    `- Claim. [A](${A}).\n## Sources\n1. A, ${A}, snippet`,
    `1. [${A}](${A}) snippet`,
    `1. A. ${A}. 2024. Tier 1. \`snippet\`.`,
    `- [A](${A}) (tier 1, snippet only)`,
    `- [A](${A}) (tier 1, **snippet**)`,
    `- I could not open ${A}`,
  ]) assert.deepStrictEqual(report(ok), [], ok);
  for (const bad of [
    `- Claim. [A](${A}) (2024, tier 1, opened)`,
    `- ${A} (abstract)`,
    `- The config snippet is required. [A](${A}) (tier 1)`,
    `- The port is not opened. [A](${A}) (tier 1)`,
    `- [A](${A}) (opened), [B](https://b.org/y) (snippet)`,
    `- Claim. [A](${A}) (tier 1, opened)\n## Sources\n1. A, ${A}, snippet`,
  ]) assert.deepStrictEqual(report(bad), [A], bad);
  assert.deepStrictEqual(unmarkedSources(`- ${A}`, () => true), []);
});

test('an address that stands only under "Not verified" needs no mark', () => {
  const none = () => false;
  assert.deepStrictEqual(unmarkedSources('## Not verified\n- https://a.org/x refused access\n## Sources\n1. https://b.org/y', none), ['https://b.org/y']);
  assert.deepStrictEqual(unmarkedSources('## Findings\nhttps://b.org/y\n## Not verified\nhttps://a.org/x', none), ['https://b.org/y']);
});
