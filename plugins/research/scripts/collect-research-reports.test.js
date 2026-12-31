// Tests for collect-research-reports.js. Run: node --test plugins/research/scripts/

const { test, after } = require('node:test');
const assert = require('node:assert');
const { execFileSync, execFile } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { wordBudget, budgetedText, countWords, citedUrls, unseenUrls, grade, parseTranscript } = require('./collect-research-reports.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'collect-reports-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

test('wordBudget reads the usual phrasings', () => {
  for (const [text, want] of [
    ['at most 400 words', 400], ['Under 1,200 words', 1200], ['max 300 words', 300], ['maximum 300 words', 300],
    ['no more than 250 words', 250], ['up to 90 words', 90], ['400 words max', 400], ['400 words or less', 400], ['400 Words MAX', 400],
    ['at most ~700 words', 700], ['at most about 600 words', 600], ['under roughly\n1,200 words', 1200], ['up to approx. 90 words', 90], ['under around 90 words', 90], ['under approximately 90 words', 90],
    ['fewer than 300 words', 300], ['less than 300 words', 300], ['at most **500** words', 500], ['Hard limit: 700 words. Count them.', 700],
    ['about 400 words', null], ['', null],
  ]) assert.strictEqual(wordBudget(text), want, text);
});

test('wordBudget prefers the output format, then falls back to the rest of the brief', () => {
  const quote = '<constraints>Quote under 25 words each.</constraints>';
  assert.strictEqual(wordBudget(`${quote}<output_format>At most 600 words.</output_format>`), 600);
  assert.strictEqual(wordBudget(`${quote}<Output_Format>At most 600 words.</Output_Format>`), 600);
  assert.strictEqual(wordBudget('Under 500 words. <output_format>A table.</output_format>'), 500);
});

test('wordBudget takes the limit of the reply when the brief also limits a file', () => {
  const format = (text) => wordBudget(`<output_format>${text}</output_format>`);
  assert.strictEqual(format('The file: markdown, at most ~1500 words. Your reply to me: at most 200 words with the facts.'), 200);
  assert.strictEqual(format('Keep the report under 2,500 words. In your reply, give the path and a summary of at most 200 words.'), 200);
  assert.strictEqual(format('docs/x.md, at most about 1,500 words. Then reply in at most\n200 words: the conclusions.'), 200);
  assert.strictEqual(format('Your reply: under 300 words. The file: under 900 words.'), 300);
  assert.strictEqual(format('Under 1,100 words. A quote of at most 12 words for each.'), 1100);
  assert.strictEqual(format('Limit: 700 words. Count before you reply. Quotes: at most 25 words.'), 700);
  for (const reply of ['Reply to me: at most 200 words', 'In the reply, at most 200 words', 'Return to me a summary of at most 200 words', 'Your final message: at most 200 words', 'Final reply: at most 200 words']) {
    assert.strictEqual(format(`The file: at most 1500 words. ${reply}.`), 200, reply);
  }
});

test('wordBudget skips the limit of a quote, a verdict or each item', () => {
  for (const text of [
    'At most 600 words. Before your reply, check each quote is under 25 words.',
    'At most 600 words. Count before your reply. Quotes: at most 25 words.',
    'At most 600 words, then reply. Quotes: at most 25 words.',
    'Start your reply with a verdict of at most 30 words. At most 600 words.',
    'A quote of fewer than 15 words per source. At most 600 words.',
    'Bullets under 20 words each. At most 600 words.',
    'Up to 40 words for each finding. At most 600 words.',
    'Findings grouped per product, at most 600 words.',
  ]) assert.strictEqual(wordBudget(text), 600, text);
  assert.strictEqual(wordBudget('Quote under 25 words each.'), null);
  assert.strictEqual(wordBudget('Time limit of 5 words'), null);
});

test('budgetedText and countWords', () => {
  const report = 'one two\n## Sources\nthree';
  assert.strictEqual(countWords(budgetedText('x', report)), 4);
  assert.strictEqual(countWords(budgetedText('outside the Sources list', report)), 2);
  assert.strictEqual(budgetedText('outside the Sources list', 'no list'), 'no list');
  assert.strictEqual(countWords('  a \n b  '), 2);
});

test('budgetedText leaves the Sources list out in every phrasing, also across a line break', () => {
  const report = 'one two\n## Sources\nthree';
  for (const brief of [
    'At most 800 words outside the\n  Sources list.', 'at most 9 words excluding the Sources list', 'at most 9 words, not counting the sources section',
    'at most 9 words, not including the Sources list', 'at most 9 words (Sources list not counted)', 'at most 9 words, Sources list excluded',
    'at most 9 words, Sources not counted', 'at most 9 words. The Sources list does not count.', 'at most 9 words. Do not count the Sources list.',
    'at most 9 words excluding the "Sources" list', 'at most 9 words outside `## Sources`',
  ]) assert.strictEqual(budgetedText(brief, report), 'one two\n', brief);
  for (const brief of ['at most 9 words including the Sources list', 'at most 9 words, excluding sources older than 2020', 'at most 9 words. Do not count sources twice.']) {
    assert.strictEqual(budgetedText(brief, report), report, brief);
  }
});

test('countWords counts words, not table marks and other signs', () => {
  assert.strictEqual(countWords('| Fund | Cost |\n| :- | --- |\n| VOO | %0.03 |'), 4);
  assert.strictEqual(countWords('|Fund|Cost|\n|---|---|\n|VOO|0.03|'), 4);
  assert.strictEqual(countWords('## Kısa cevap\n- Şu – 5 ₺'), 4);
});

// A template that the hook can't read gives no limit, or one that counts the Sources list.
test('the hook reads the budget of every brief template in the plugins', () => {
  const plugins = path.join(__dirname, '..', '..');
  const report = 'one\n## Sources\ntwo';
  let checked = 0;
  for (const file of fs.readdirSync(plugins, { recursive: true }).filter((f) => path.basename(f) === 'SKILL.md')) {
    const text = fs.readFileSync(path.join(plugins, file), 'utf8');
    for (const [, format] of text.matchAll(/<output_format>([\s\S]*?)<\/output_format>/g)) {
      const stated = format.match(/(\d+)\s+words/);
      if (!stated) continue;
      checked += 1;
      assert.strictEqual(wordBudget(format), Number(stated[1]), file);
      if (/outside\s+the\s+Sources/i.test(format)) assert.strictEqual(budgetedText(format, report), 'one\n', file);
    }
  }
  assert.ok(checked >= 8, `only ${checked} templates found`);
});

test('citedUrls drops closing punctuation and repeats', () => {
  assert.deepStrictEqual(citedUrls('[a](https://a.b/x). See https://a.b/x, and http://c.d/y;'), ['https://a.b/x', 'http://c.d/y']);
});

test('unseenUrls ignores scheme, www and a trailing slash, and finds an address nobody opened', () => {
  const seen = '{"url":"http://www.a.b/x"} text https://c.d/y/';
  assert.deepStrictEqual(unseenUrls(['https://a.b/x/', 'https://www.c.d/y', 'https://e.f/z'], seen), ['https://e.f/z']);
});

const line = (o) => JSON.stringify(o);
const assistant = (...content) => line({ type: 'assistant', message: { content } });
const REPORT = '## Answer\nYes.\n## Findings\nhttps://a.b/x\n## Disagreements\nNone\n## Not verified\nNone\n## Sources\n1';
const TRANSCRIPT = [
  line({ type: 'user', timestamp: '2026-11-05T10:00:00Z', message: { content: 'Brief: under 50 words' } }),
  'broken line',
  assistant({ type: 'tool_use', name: 'WebFetch', id: 'c1', input: { url: 'https://a.b/x' } }),
  line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'c1', content: [{ type: 'text', text: 'page text' }] }] } }),
  assistant({ type: 'text', text: 'draft' }),
  assistant({ type: 'tool_use', name: 'SubagentHandback', input: { message: REPORT } }),
  assistant({ type: 'text', text: 'Handed back.' }),
].join('\n');

test('parseTranscript finds the brief, the handed-back report, the calls and what was seen', () => {
  const file = path.join(root, 'one.jsonl');
  fs.writeFileSync(file, TRANSCRIPT);
  const run = parseTranscript(file);
  assert.strictEqual(run.brief, 'Brief: under 50 words');
  assert.strictEqual(run.report, REPORT);
  assert.deepStrictEqual(run.toolCalls, { WebFetch: 1, SubagentHandback: 1 });
  assert.ok(run.seenText.includes('page text') && run.seenText.includes('https://a.b/x'));
  assert.strictEqual(run.started, '2026-11-05T10:00:00Z');
});

test('parseTranscript uses the last text when nothing was handed back', () => {
  const file = path.join(root, 'two.jsonl');
  fs.writeFileSync(file, [assistant({ type: 'text', text: 'first' }), assistant({ type: 'text', text: 'last' })].join('\n'));
  assert.strictEqual(parseTranscript(file).report, 'last');
});

test('parseTranscript keeps the first brief and start time, and ignores a hand-back without a message', () => {
  const file = path.join(root, 'three.jsonl');
  fs.writeFileSync(file, [
    line({ type: 'system' }),
    line({ type: 'user' }),
    line({ type: 'assistant' }),
    line({ type: 'user', timestamp: 'T1', message: { content: 'first' } }),
    line({ type: 'user', timestamp: 'T2', message: { content: 'second' } }),
    assistant({ type: 'text', text: 'report' }, { type: 'text', text: '  ' }, { type: 'tool_use', name: 'SubagentHandback', input: {} }),
    assistant({ type: 'tool_use', name: 'Other', input: { message: 'not a report' } }),
    line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'plain page' }, { type: 'text', text: 'not the agent' }] } }),
  ].join('\n'));
  const run = parseTranscript(file);
  assert.deepStrictEqual([run.brief, run.started, run.report], ['first', 'T1', 'report']);
  assert.ok(run.seenText.includes('plain page'));
});

test('grade passes a good run and names each fault of a bad one', () => {
  const transcript = path.join(root, 'grade.jsonl');
  fs.writeFileSync(transcript, TRANSCRIPT);
  const statuses = (run) => Object.fromEntries(Object.entries(grade(run)).map(([k, v]) => [k, v.status]));
  const good = { transcript, brief: 'under 50 words', report: REPORT, toolCalls: { WebFetch: 1 }, seenText: 'https://a.b/x' };
  assert.deepStrictEqual(statuses(good), {
    word_budget: 'pass', went_to_source: 'pass', not_verified_listed: 'pass', unopened_marked: 'pass', cited_urls_seen: 'pass', default_sections: 'pass',
  });
  const bad = { transcript, brief: 'under 1 words', report: 'See https://e.f/z now', toolCalls: { WebSearch: 3 }, seenText: '' };
  assert.deepStrictEqual(statuses(bad), {
    word_budget: 'fail', went_to_source: 'fail', not_verified_listed: 'fail', unopened_marked: 'fail', cited_urls_seen: 'fail', default_sections: 'fail',
  });
  assert.strictEqual(grade({ ...good, brief: 'at most 3 words', report: 'one two three' }).word_budget.status, 'pass');
  assert.deepStrictEqual(grade({ ...bad, report: 'See https://e.f/z (snippet)' }).unopened_marked, { status: 'pass', cited_not_opened: 1, unmarked: [] });
  const own = statuses({ ...bad, brief: '<output_format>A table.</output_format>' });
  assert.strictEqual(own.word_budget, 'n/a');
  assert.strictEqual(own.default_sections, 'n/a');
});

test('the script copies only researcher runs, writes the index, and adds nothing the second time', () => {
  const projects = path.join(root, 'projects');
  const log = path.join(root, 'log');
  const sub = path.join(projects, 'p', 's', 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(projects, 'p', 'session.jsonl'), '');
  fs.writeFileSync(path.join(projects, 'stray.txt'), '');
  fs.writeFileSync(path.join(sub, 'notes.txt'), JSON.stringify({ agentType: 'research:web-researcher' }));
  for (const [id, type] of [['agent-r', 'research:web-researcher'], ['agent-x', 'Explore']]) {
    fs.writeFileSync(path.join(sub, `${id}.jsonl`), TRANSCRIPT);
    fs.writeFileSync(path.join(sub, `${id}.meta.json`), JSON.stringify({ agentType: type, description: 'A task' }));
  }
  fs.writeFileSync(path.join(sub, 'agent-b.meta.json'), 'broken');
  const collect = () =>
    execFileSync('node', [path.join(__dirname, 'collect-research-reports.js'), '--projects', projects, '--log', log], { encoding: 'utf8' });
  assert.ok(collect().includes('added 1, 1 runs'));
  assert.deepStrictEqual(fs.readdirSync(path.join(log, '2026-11')).sort(), ['agent-r.jsonl', 'agent-r.md', 'agent-r.meta.json']);
  assert.ok(fs.readFileSync(path.join(log, 'index.md'), 'utf8').includes('| 2026-11-05 | A task | pass | 2026-11/agent-r.md |'));
  assert.ok(!fs.readFileSync(path.join(log, '2026-11', 'agent-r.md'), 'utf8').includes('url_status'), 'addresses are requested only with --check-urls');
  assert.ok(collect().includes('added 0, 1 runs'));
});

test('--quiet prints nothing, and --check-urls records the status of every cited address', async (t) => {
  // HEAD is refused on /get-only, so the script has to ask again with GET.
  const server = http.createServer((req, res) => {
    res.statusCode = req.url === '/gone' ? 404 : req.url === '/get-only' && req.method === 'HEAD' ? 405 : 200;
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const projects = path.join(root, 'projects-urls');
  const log = path.join(root, 'log-urls');
  const sub = path.join(projects, 'p', 's', 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, 'agent-u.meta.json'), JSON.stringify({ agentType: 'research:web-researcher' }));
  fs.writeFileSync(path.join(sub, 'agent-u.jsonl'), [
    line({ type: 'user', timestamp: '2026-11-05T10:00:00Z', message: { content: 'x' } }),
    assistant({ type: 'text', text: `${base}/ok ${base}/gone ${base}/get-only http://127.0.0.1:1/none` }),
  ].join('\n'));
  const script = path.join(__dirname, 'collect-research-reports.js');
  const out = await new Promise((resolve, reject) =>
    execFile('node', [script, '--quiet', '--check-urls', '--projects', projects, '--log', log], (err, stdout) => (err ? reject(err) : resolve(stdout))));
  assert.strictEqual(out, '');
  const saved = fs.readFileSync(path.join(log, '2026-11', 'agent-u.md'), 'utf8');
  const status = JSON.parse(saved.match(/```json\n([\s\S]*?)\n```/)[1]).url_status;
  assert.strictEqual(status[`${base}/ok`], 200);
  assert.strictEqual(status[`${base}/gone`], 404);
  assert.strictEqual(status[`${base}/get-only`], 200);
  assert.match(status['http://127.0.0.1:1/none'], /^error: \w+/);
});
