// Checks that every line of a cv.md, a cover letter or a LinkedIn text has a source in the person's
// master profile. A letter and a LinkedIn text can also cite the N entries in their notlar.md.
// Usage: node check.js <cv.md> <Profil.md> [--json]
//        node check.js <on-yazi.md> <Profil.md> [<notlar.md>] --kind letter [--json]
//        node check.js <linkedin-en.md> <Profil.md> [<notlar.md>] --kind linkedin [--json]
// Exit code: 0 = no findings, 1 = findings, 2 = wrong usage or unreadable file.
// It proves that a claim has a source, not that the wording is fair to it: the review
// list it prints is for the person to read.
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { parseCv, links, plain } = require('./cv-format.js');
const { parseLetter } = require('./letter-format.js');
const { parseLinkedin } = require('./linkedin-format.js');

const PARSERS = { cv: parseCv, letter: parseLetter, linkedin: parseLinkedin };

// Lower case without diacritics, so "İSTANBUL", "Istanbul" and "istanbul" compare equal.
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');

// ---- profile -------------------------------------------------------------------------

// Entries are "### P3 · Title" blocks or single lines "- K1 Label: value". A sub-item
// "- P3.1 text" also sees its parent's title and attribute lines (dates, links, type).
function parseProfile(source) {
  const entries = new Map();
  const errors = [];
  const add = (id, line, text) => {
    if (entries.has(id)) errors.push({ line, message: `profile: ${id} is used twice` });
    else entries.set(id, { own: [text], children: [] });
  };
  let block = null;
  let current = null;
  source.replace(/^\uFEFF/, '').replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, '')).split(/\r?\n/).forEach((raw, i) => {
    const text = raw.trim();
    if (!text) return;
    let m;
    if ((m = text.match(/^###\s+([A-Z]\d+)\s*[·:.-]?\s+(.*)$/))) {
      add(m[1], i + 1, m[2]);
      block = current = m[1];
    } else if (/^#/.test(text)) {
      block = current = null;
    } else if ((m = text.match(/^-\s+([A-Z]\d+(?:\.\d+)?)\s+(.*)$/))) {
      const parent = m[1].includes('.') ? m[1].split('.')[0] : null;
      if (parent && parent !== block) errors.push({ line: i + 1, message: `profile: ${m[1]} is not under ${parent}` });
      add(m[1], i + 1, m[2]);
      if (parent && entries.has(parent)) entries.get(parent).children.push(m[1]);
      current = m[1];
    } else if (/^\s/.test(raw) && current) {
      entries.get(current).own.push(text); // continuation of the item above
    } else if (block) {
      entries.get(block).own.push(text.replace(/^-\s+/, ''));
      current = block;
    }
  });
  const own = (id) => entries.get(id)?.own.join(' \n ') ?? '';
  return {
    errors,
    has: (id) => entries.has(id),
    text: (id) => [own(id), id.includes('.') ? own(id.split('.')[0]) : '', ...(entries.get(id)?.children ?? []).map(own)].filter(Boolean).join(' \n '),
  };
}

// ---- numbers and dates ---------------------------------------------------------------

const MONTHS = [
  'jan january oca ocak', 'feb february sub subat', 'mar march mart', 'apr april nis nisan', 'may mayis',
  'jun june haz haziran', 'jul july tem temmuz', 'aug august agu agustos', 'sep sept september eyl eylul',
  'oct october eki ekim', 'nov november kas kasim', 'dec december ara aralik',
];
const MONTH_NO = Object.fromEntries(MONTHS.flatMap((names, i) => names.split(' ').map((n) => [n, String(i + 1).padStart(2, '0')])));
const MONTH = Object.keys(MONTH_NO).sort((a, b) => b.length - a.length).join('|');

// Number words, written as digits before the text is read. Not checked, because they are
// usually not quantities: "one", "bir", and "on", "altı", "yedi", "yüz" unless a counted noun follows.
const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90,
};
const UNITS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9,
};
const { one, bir, altı, yedi, ...SAFE_UNITS } = UNITS;
const WORDS = {
  ...TENS, ...SAFE_UNITS, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, half: '%50', halved: '%50', yarıya: '%50',
};
const TIMES = { double: 2, doubled: 2, doubling: 2, triple: 3, tripled: 3, tripling: 3, quadrupled: 4 };
const COUNTED = { on: 10, altı: 6, yedi: 7, yüz: 100 };
const COUNTED_NOUN = 'kişi|kullanıcı|proje|oyun|ekip|ay|yıl|hafta|gün|saat|kat|bin|milyon|adet|tane';
// Vague plurals: supported by any stated number at least this large.
const PLURALS = {
  dozens: 24, hundreds: 100, thousands: 1e3, millions: 1e6, onlarca: 10, yüzlerce: 100, binlerce: 1e3, milyonlarca: 1e6,
};
const any = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const word = (alternatives, tail = '') => new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives})(?!\\p{L})${tail}`, 'gu');
const TEN_UNIT = word(any(TENS), `[\\s-](${any(UNITS)})(?!\\p{L})`);
const COUNTED_WORD = new RegExp(`(?<!\\p{L})(${any(COUNTED)})(?=\\s+(?:${COUNTED_NOUN}))`, 'gu');
const SCALE = '(?:bin(?:den|lik|lerce|i|e)?|thousand|milyon(?:luk|dan|larca|u|a)?|million|hundred)(?!\\p{L})';
const scaleOf = (w) => (/^(k|bin|thousand)/.test(w) ? 1e3 : /^hundred/.test(w) ? 100 : 1e6);

// "Present" is a date in a CV only after a dash; in the profile any "devam" or "present" supports it.
const NOW_WORDS = '(present|current|ongoing|now|today|devam|halen|gunumuz)(?!\\p{L})';
const NOW_CV = new RegExp(`[-–—]\\s*${NOW_WORDS}`, 'u');
const NOW_PROFILE = new RegExp(`(?<!\\p{L})${NOW_WORDS}`, 'u');

function number(raw) {
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) return raw.replace(/[.,]/g, '');
  const seps = raw.match(/[.,]/g) ?? [];
  if (seps.length === 0) return String(Number(raw));
  if (seps.length === 1) return String(Number(raw.replace(',', '.')));
  if (new Set(seps).size === 2 && seps.lastIndexOf(seps.at(-1)) === seps.indexOf(seps.at(-1))) {
    const cut = raw.lastIndexOf(seps.at(-1));
    return String(Number(`${raw.slice(0, cut).replace(/[.,]/g, '')}.${raw.slice(cut + 1)}`));
  }
  return raw; // a version such as 3.10.2
}

// The quantities a text states, normalised → as written: "n:40", "pct:40", "ym:2026-03",
// "min:1000" (thousands of), "name:ue5" (a digit inside a name), "now".
function quantities(source, now = NOW_CV) {
  const out = new Map();
  const add = (key, shown) => { if (!out.has(key)) out.set(key, shown.trim()); };
  let text = source.toLocaleLowerCase('tr').normalize('NFC')
    .replace(/[a-zı]+/g, (w) => { const en = w.replace(/ı/g, 'i'); return en in WORDS || en in TIMES || en in PLURALS || en in UNITS ? en : w; });
  text = text.replace(TEN_UNIT, (s, t, u) => String(TENS[t] + UNITS[u]));
  text = text.replace(COUNTED_WORD, (w) => String(COUNTED[w]));
  text = text.replace(word(any(WORDS)), (w) => String(WORDS[w]));
  text = text.replace(word(any(TIMES)), (w) => { add(`n:${TIMES[w]}`, w); return ' '; });
  text = text.replace(word(any(PLURALS)), (w) => { add(`min:${PLURALS[w]}`, w); return ' '; });
  text = fold(text).replace(/%\s*%/g, '%');
  if (now.test(text)) add('now', text.match(now)[1]);

  const ym = (year, month, shown) => { add(`ym:${year}-${month}`, shown); return ' '; };
  // "Mar – Jun 2026": the first month shares the year.
  text = text.replace(new RegExp(`(?<!\\p{L})(${MONTH})\\.?(\\s*[-–—]\\s*)(${MONTH})\\.?\\s+(\\d{4})(?!\\d)`, 'gu'), (s, a, dash, b, y) => `${a} ${y}${dash}${b} ${y}`);
  text = text.replace(new RegExp(`(?<!\\p{L})(${MONTH})\\.?,?\\s+(\\d{4})(?!\\d)`, 'gu'), (s, m, y) => ym(y, MONTH_NO[m], s));
  text = text.replace(/(?<!\d)((?:19|20)\d{2})-(0[1-9]|1[0-2])(?:-(\d{2}))?(?!\d)/g, (s, y, m, d) => { ym(y, m, s); if (d) add(`n:${Number(d)}`, s); return ' '; });
  text = text.replace(/(?<!\d)(0?[1-9]|1[0-2])[/.]((?:19|20)\d{2})(?!\d)/g, (s, m, y) => ym(y, m.padStart(2, '0'), s));

  // A digit inside a name (UE5, C++17, GPT-4, 3D) is part of the name, not a quantity.
  text = text.replace(/\p{L}+(?:[+#]+|-)?\d+(?:\.\d+)*|(?<![\p{N}.,])[23]d(?![\p{L}\p{N}])/gu, (s) => { add(`name:${s}`, s); return ' '; });
  text = text.replace(/(?:%|yuzde)\s*(\d+(?:[.,]\d+)*)|(\d+(?:[.,]\d+)*)\s*(?:%|per\s?cent)/g, (s, a, b) => { add(`pct:${number(a ?? b)}`, s); return ' '; });
  const scaled = new RegExp(`(\\d+(?:[.,]\\d+)*)([km](?!\\p{L})|\\s*${SCALE})?|(?<!\\p{L})${SCALE}`, 'gu');
  for (const m of text.matchAll(scaled)) {
    if (m[1] === undefined) add(`n:${scaleOf(m[0])}`, m[0]);
    else if (m[2]) add(`n:${Math.round(Number(number(m[1])) * scaleOf(m[2].trim()))}`, m[0]);
    else add(`n:${number(m[1])}`, m[0]);
  }
  return out;
}

function unsupported(text, sourceText) {
  const have = quantities(sourceText, NOW_PROFILE);
  const numbers = [...have.keys()].filter((k) => k.startsWith('n:')).map((k) => Number(k.slice(2)));
  // A month in the profile also supports the bare year.
  const years = new Set([...have.keys()].filter((k) => k.startsWith('ym:')).map((k) => `n:${k.slice(3, 7)}`));
  const supported = (key) => {
    if (have.has(key) || years.has(key)) return true;
    if (key.startsWith('min:')) return numbers.some((n) => n >= Number(key.slice(4)));
    // "UE5" for a profile that says "Unreal Engine 5".
    if (key.startsWith('name:')) return have.has(`n:${number(key.match(/\d+(?:\.\d+)*/)[0])}`);
    return false;
  };
  return [...quantities(text)].filter(([key]) => !supported(key)).map(([, shown]) => shown);
}

// ---- links, contact details, skills --------------------------------------------------

const bareUrl = (u) => u.toLowerCase().replace(/^mailto:/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/.,;:]+$/, '');
// Also whole tokens with their brackets, for links such as .../wiki/C_(language).
const words = (s) => [...(s.match(/[^\s<>()|·,]+/g) ?? []), ...(s.match(/https:\/\/(?:[^()\s<>|·,]|\([^()\s]*\))+/g) ?? [])].map(bareUrl);
const PLAIN_URL = /(?:https?:\/\/|www\.)[^\s()<>'’"]+/g;
const ADDRESS = /@|\/|^www\.|\.\p{L}{2,}$/u;
const PHONE = /[+(]?\d[\d\s().-]{5,}\d/g;
const digits = (s) => s.replace(/\D/g, '').replace(/^0+/, '');
// The same number with or without the country code, but not a shortened one.
const samePhone = (a, b) => a === b || (Math.min(a.length, b.length) >= 10 && (a.endsWith(b) || b.endsWith(a)));

// Is a contact item in the cited personal details? Addresses and phone numbers must match
// whole, a date may be written in another format, and anything else must appear as written.
function hasContact(source, value) {
  if (ADDRESS.test(value)) return words(source).includes(bareUrl(value));
  if (/^[+(]?\d[\d\s().-]{5,}\d$/.test(value) && !/^\d{1,2}[./]\d{1,2}[./]\d{4}$|^\d{4}-\d{2}-\d{2}$/.test(value)) return (source.match(PHONE) ?? []).some((p) => samePhone(digits(p), digits(value)));
  const letters = fold(value).match(/\p{L}+/gu) ?? [];
  if (/\d/.test(value) && letters.every((w) => w in MONTH_NO)) return unsupported(value, source).length === 0;
  return splitItems(value).every((part) => hasTerm(source, part));
}

// Is `item` in `text` as a whole term? "C" is not in "C++", "Java" is not in "JavaScript".
function hasTerm(text, item) {
  const esc = fold(item).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}+#])`, 'u').test(fold(text));
}

const splitItems = (s) => s.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean);

// ---- check ---------------------------------------------------------------------------

// The profile, plus the N entries of the notes: facts from the ad ("ilan:") and what the person
// said ("kişi, <date>:"). Anything else in the notes is ignored, and the origin itself is no
// source: the date of an answer must not support "30 projects".
function withNotes(profile, notesSource) {
  const notes = parseProfile(notesSource);
  const isNote = (id) => id.startsWith('N');
  const origin = (id) => (isNote(id) ? fold(notes.text(id)).match(/^(?:(ilan)|(kisi), \d{4}-\d{2}-\d{2}):/)?.slice(1).find(Boolean) : 'profile');
  return {
    errors: [...profile.errors, ...notes.errors.filter((e) => /^profile: N/.test(e.message)).map((e) => ({ ...e, message: e.message.replace('profile', 'notes') }))],
    has: (id) => (isNote(id) ? notes : profile).has(id),
    text: (id) => (isNote(id) ? notes.text(id).replace(origin(id) ? /^[^:]*:\s*/ : '', '') : profile.text(id)),
    missing: (id) => `${id} is not in the ${isNote(id) ? 'notes' : 'profile'}`,
    origin,
  };
}

function check(cvSource, profileSource, { kind = 'cv', notes = '' } = {}) {
  const letter = kind === 'letter';
  const linkedin = kind === 'linkedin';
  const cited = letter || linkedin; // N entries count as sources
  const { nodes, errors } = PARSERS[kind](cvSource);
  const profile = cited ? withNotes(parseProfile(profileSource), notes) : parseProfile(profileSource);
  const findings = [...errors, ...profile.errors];
  const review = [];
  const profileLinks = new Set(words(profileSource));

  for (const node of nodes) {
    const fail = (message) => findings.push({ line: node.line, message });
    if (node.type === 'section') {
      for (const q of unsupported(node.text, '')) fail(`a section title states a number: ${q}`);
      review.push({ line: node.line, ids: [], text: node.text, source: '(section title)' });
      continue;
    }
    if (node.free) {
      if (node.type === 'salutation') for (const q of unsupported(node.text, '')) fail(`a salutation states a number: ${q}`);
      review.push({ line: node.line, ids: [], text: node.text, source: '(claims nothing)' });
      continue;
    }
    const known = node.ids.filter((id) => profile.has(id));
    for (const id of node.ids) if (!profile.has(id)) fail(cited ? profile.missing(id) : `${id} is not in the profile`);
    const source = known.map(profile.text).join(' \n ');
    const own = cited ? known.filter((id) => profile.origin(id) !== 'ilan') : known; // what is said about the person
    if (cited && ['name', 'contact'].includes(node.type)) {
      const other = node.ids.filter((id) => !id.startsWith('K'));
      if (other.length) { fail(`the name and the contact line cite only K entries, not ${other.join(' ')}`); continue; }
    }

    // Such a text may also link to what a cited note holds, and to a link from the ad only on a line about the employer.
    const noteLinks = new Set(cited ? (own.length ? own : known).filter((id) => profile.origin(id) !== 'profile').flatMap((id) => words(profile.text(id))) : []);
    const knownLink = (url) => profileLinks.has(bareUrl(url)) || noteLinks.has(bareUrl(url));
    for (const href of links(node)) if (!knownLink(href)) fail(`link is not in the profile: ${href}`);
    for (const [url] of node.text.matchAll(PLAIN_URL)) if (!knownLink(url)) fail(`link is not in the profile: ${url.replace(/[.,;:]+$/, '')}`);

    if (known.length) {
      if (node.type === 'name') {
        if (!hasTerm(source, node.text)) fail('the name differs from the profile');
      } else if (node.type === 'contact') {
        for (const part of node.parts) {
          const item = plain(part);
          const value = item.replace(/^[^:/@]*:\s+/, '');
          // A label such as "E-mail" on a link is fine: the link itself is checked above.
          if (part.some((r) => r.href) && !ADDRESS.test(value)) continue;
          if (!hasContact(source, value)) fail(`contact detail is not in the cited entries: ${value}`);
        }
      } else {
        for (const q of unsupported(node.text, source)) fail(`not in the cited entries: ${q}`);
        if (node.section === 'Skills') {
          // Brackets hold a field, as in LinkedIn's own "C (Programming Language)", or something the source says.
          // A wish in the notes ("I want to learn Kubernetes") is no skill.
          const [, name, detail] = node.text.match(/^(.+?)(?:\s*\(([^)]*)\))?$/);
          const inProfile = known.filter((id) => profile.origin(id) === 'profile').map(profile.text).join(' \n ');
          const field = /^programming language$/i.test(detail ?? '');
          for (const item of field ? [name] : [name, detail]) if (item && !hasTerm(inProfile, item)) fail(`skill is not in the cited entries: ${item}`);
        } else if (!linkedin && node.type === 'bullet' && node.ids.every((id) => /^[BD]/.test(id))) {
          for (const item of splitItems(node.text.replace(/^[^:]*:\s+/, '').replace(/[.;]$/, ''))) {
            const name = item.replace(/\s*\([^)]*\)\s*$/, '');
            if (!hasTerm(source, name)) fail(`skill is not in the cited entries: ${name}`);
          }
        }
      }
    }
    let mark = '';
    if ((node.type === 'sentence' || (linkedin && ['paragraph', 'bullet'].includes(node.type))) && /[.!?]\s+\p{Lu}/u.test(node.text)) mark = '(more than one sentence?) ';
    if (linkedin) {
      for (const id of known) {
        if (!profile.origin(id)) fail(`${id} has no origin: start it with "kişi, <date>:"`);
        if (profile.origin(id) === 'ilan') fail(`${id} comes from an ad, which says nothing about the person`);
      }
    } else if (letter && known.length) {
      for (const id of known) if (!profile.origin(id)) fail(`${id} has no origin: start it with "ilan:" or "kişi, <date>:"`);
      if (node.type === 'sentence' && !own.length) mark = `(about the employer only?) ${mark}`;
      else if (node.type === 'sentence' && own.length < known.length) {
        // "5 years of C++" must not pass because the ad asks for five years.
        const nowhere = unsupported(node.text, source);
        for (const q of unsupported(node.text, own.map(profile.text).join(' \n '))) if (!nowhere.includes(q)) fail(`only the ad states this, on a line about the person: ${q}`);
      }
    }
    review.push({ line: node.line, ids: node.ids, text: node.text, source: mark + source.replace(/\s*\n\s*/g, ' / ') });
  }
  findings.sort((a, b) => a.line - b.line);
  return { ok: findings.length === 0, findings, review };
}

module.exports = { check, parseProfile, quantities };

if (require.main === module) {
  let args = { values: {}, positionals: [] };
  try {
    args = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' }, kind: { type: 'string' } } });
  } catch { /* falls through to the usage message */ }
  const { values: { json, kind = 'cv' }, positionals: files } = args;
  if (!Object.hasOwn(PARSERS, kind) || files.length < 2 || files.length > (kind === 'cv' ? 2 : 3)) {
    process.stderr.write('Usage: node check.js <cv.md> <Profil.md> [--json]\n       node check.js <on-yazi.md> <Profil.md> [<notlar.md>] --kind letter|linkedin [--json]\n');
    process.exit(2);
  }
  let result;
  try {
    const [source, profile, notes] = files.map((f) => fs.readFileSync(f, 'utf8'));
    result = check(source, profile, { kind, notes });
  } catch (e) {
    process.stderr.write(`check.js: ${e.message}\n`);
    process.exit(2);
  }
  if (json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else {
    for (const f of result.findings) process.stdout.write(`line ${f.line}: ${f.message}\n`);
    process.stdout.write(`${result.ok ? 'OK' : `${result.findings.length} finding(s)`}\n\nReview each line against its source:\n`);
    for (const r of result.review) process.stdout.write(`${r.line} [${r.ids.join(' ')}] ${r.text}\n    <- ${r.source}\n`);
  }
  process.exitCode = result.ok ? 0 : 1;
}
