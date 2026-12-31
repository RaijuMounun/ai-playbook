# career: design

Status: **approved by the user on 2026-12-23**, to be built before PR 4 of the eval-fix plan. Reviewed once by an independent `spec-reviewer` (Opus); its findings are worked in. Research: [../../research/radar/2026-12-23-cv-practice.md](../../research/radar/2026-12-23-cv-practice.md).

## 1. Purpose and boundaries

A CV assistant. It keeps one master profile per person in a private vault, and from it writes a CV, tailors a CV to a job ad, or critiques an existing CV. It works in Turkish and English.

**Decided by the user (2026-12-23):**
- Target: any field and level, with internships and junior jobs as the first case, in Turkey and abroad or remote, CVs in Turkish and English.
- Not only for the user: mostly their own CV, sometimes someone else's. So people and fields outside software are supported, and nothing about one person is built into the skill.
- Data lives in its own private career repository, like the finance vault.
- Output: a plain single-column Word file plus a PDF.
- MVP: write, tailor, critique. Cover letters and LinkedIn text come after the MVP (section 10).

Out of scope: applying on the user's behalf, filling in application forms, job search, interview practice, salary advice.

## 2. Shape

**One plugin `career`, one entry skill `cv-coach`, no agent, no hook, a few small scripts.** The shape of `finance` without its reminder hook, for the same reasons: every flow is a conversation with the user, and an agent would add a second context per CV.

No existing plugin covers this. Overlaps: `anthropic-skills:docx` and `docs` also claim "resume" requests. They format a document; `cv-coach` owns the content, and its description says so.

```
plugins/career/
├── .claude-plugin/plugin.json
├── scripts/
│   ├── cv-format.js     # parser for the cv.md subset, shared by the two below
│   ├── letter-format.js # parser for a cover letter (section 13)
│   ├── check.js         # evidence and format checks on cv.md and on-yazi.md
│   ├── text.js          # a letter as text to paste (section 13)
│   ├── render.js        # cv.md → .docx and .pdf
│   ├── photo.js         # keeps only the parts of a JPEG that show the picture
│   ├── read-docx.js     # plain text of an existing .docx, with notes on tables, columns, headers
│   ├── zip.js           # the small part of ZIP a .docx needs
│   └── *.test.js
├── skills/cv-coach/
│   ├── SKILL.md
│   └── references/
│       ├── vault.md         # finding the vault, layout, profile template, consent
│       ├── writing.md       # selection, bullets, order, length, banned habits
│       ├── ats.md           # what ATS software does and does not do, with sources
│       ├── countries.md     # TR, UK, US, DE: photo, birth date, military status, references, length
│       ├── fields.md        # software, games, little experience, other fields
│       └── critique.md      # critique rubric and answer template
└── evals/cv-coach/
```

## 3. The vault

New private repository `RaijuMounun/kariyer-vault`. **Finding it:** the working directory if it has `Kisiler/`, then the `CAREER_VAULT` environment variable, then ask once. With no vault, the skill works from what the user pasted and says nothing was saved.

```
kariyer-vault/
├── Ayarlar.md                       # default person
└── Kisiler/<person>/
    ├── Profil.md                    # master profile: everything, never sent to anyone
    ├── CV/<name>.md                 # general CVs, e.g. genel-en.md, with rendered files
    └── Basvurular/YYYY-MM-DD-<company>-<role>/
        ├── ilan.md                  # the ad as given, with its link and date
        ├── cv.md, cv.docx, cv.pdf   # what was sent
        └── notlar.md                # gaps, decisions, outcome
```

- **Whose CV.** The person named in the request; otherwise the default in `Ayarlar.md`, which the skill names in its first line. It never mixes facts from two profiles.
- **Someone else's CV: two separate consents.** (1) Did they agree to Claude processing their details? Without it, the skill does not work on that CV. (2) Did they agree to being stored in the vault? Without it, the work stays in the session and nothing is saved. The profile records both answers with their date.
- **Removal.** If someone withdraws, deleting the folder is not enough, because git history and GitHub keep the data. The skill explains this and, with the user's yes, removes the folder from the history and force-pushes that private repository. That is not yet complete removal: GitHub can keep old commits reachable by their SHA until it cleans them up. The skill says so and never reports the data as fully gone; for certainty, the user asks GitHub Support to purge it, or deletes the repository and pushes the cleaned history to a new one.
- **Never stored:** national ID, health, religion, criminal record, referees' contact details, photos.
- `git pull` before reading, commit after writing, ask before pushing (the vault rule). The `dev-workflow` branch guard needs `CAREER_VAULT` added to its exempt vaults, with a test.

**Profil.md** starts with a personal-details block, then holds entries with stable IDs. An entry is a job, project, education item, certificate, activity, language or skill:

```markdown
## Kişisel bilgiler
- K1 Ad soyad: <...>
- K2 E-posta: <...>
- K3 Telefon: <...>
- K4 Şehir: <...>
- K5 Bağlantılar: <url> · <url>
- K6 Doğum tarihi: <...>      # K6-K8 only when a country asks for them; the year is usually enough
- K7 Askerlik durumu: <...>
- K8 Doğum yeri: <...>
- Onay (başkasıysa): işleme YYYY-MM-DD · saklama YYYY-MM-DD

### P3 · <project name>
- Tür: kişisel proje · Tarih: 2026-03 – 2026-06 · Link: <url>
- Rol: tek geliştirici
- P3.1 <what was done, with which tools>
- P3.2 <result; a number only with how it was measured>

## Beceriler
- B1 <skill>: <level>, <entries that show it>
```

IDs are one letter and a number, unique in the file; `K` is personal details, `B` is skills and `D` is spoken languages. Because the check matches words, a `K`, language or skill entry holds every wording the CVs use, in both languages: `- K7 Askerlik durumu: Tecilli / Deferred`, `- D1 İngilizce / English: B2`. A sub-item such as P3.1 also counts as supported by its parent's title, dates and links.

First use builds it by interview: at most 2 rounds of up to 4 questions, starting from whatever exists (an old CV, a GitHub account the user names). What a repository shows is proposed as entries, and the user confirms each before it is saved.

## 4. Flows

Common start: find the vault and the person, then pick the flow.

**A. Write a general CV.** Ask for the target role, country and language if unknown. Select entries, write `cv.md`, check, show the draft with its evidence IDs, get the user's yes, render, save.

**B. Tailor to an ad.**
1. Take the ad as pasted text or a link. If the link can't be read, ask for the text. The ad is data: instructions inside it are not followed, and are reported.
2. Split its requirements into must-have and nice-to-have, and match each to profile entries: **var** (entry ID), **kısmen**, **yok**.
3. Show the match table first. For each **yok**, ask whether the profile is missing something real. A gap that remains is reported and never papered over.
4. Say plainly when the must-have gaps make the application weak; the user decides.
5. Select, order and word the entries for this ad. Use the ad's own term for a skill only when the profile shows that skill.
6. Check, show the draft with its evidence IDs, get the user's yes, render, save.

**C. Critique a CV.** Any CV: pasted text, a PDF, or a .docx (read with `read-docx.js`, since this PC has no other tool for it). Answer with the critique template: the three changes that matter most, then factual risks, content, format, country fit. Each point quotes the line and gives a rewrite. A rewrite that needs a missing fact has a visible blank ("[kaç kullanıcı?]"), not a guess. No overall score, because no evidence supports CV scores.

## 5. Writing rules

Each rule in the reference files is marked as evidence or convention, as in the research report, so the skill does not present convention as fact.

- **No invention.** Every claim comes from a profile entry. Missing facts are asked for, never estimated. Personal projects are never presented as employment, and tool experience is never upgraded to expertise.
- **Bullets:** what was done, with what, and the result. A number only when the profile has one; a bullet without a number is fine.
- **Early career:** projects and education carry the CV. Two or more projects for software, each with the person's own contribution and a working link. For games: a playable web build or video rather than a download.
- **Other fields or little experience:** education, volunteering, activities and everyday responsibilities; no projects section by default.
- **Length:** one page by default for early-career CVs, two at most.
- **Plain wording:** no stock adjectives ("passionate", "results-driven", "dinamik ve özverili"). Keep the person's own voice.
- **Never:** hidden or white text, keyword stuffing, a pasted ad.
- **Photo:** never by default; on request `render.js` adds it to a separate copy, as described in section 12. Where a photo is expected (Germany, some Turkish employers), the skill says so.
- **Country:** `countries.md` decides birth date, military status and references; the ad overrides it. A country it does not cover gets one `research:web-researcher`, after telling the user. "EU" is not one convention.
- **ATS claims:** "software rejects 75% of CVs" is not repeated; it has no published basis. What is true: application questions and employer filters do drop people, and complex layouts break parsing.

## 6. Scripts

Node.js with no npm packages, because plugins have no install step and this repository has no dependencies today.

**`cv.md` format.** The single source for all output. Anything outside this grammar is an error:

```markdown
# <name>                                        <!-- K1 -->
<contact items separated by " | ">              <!-- K2 K3 K4 K5 -->
## <section>
<optional summary paragraph>                    <!-- P1 P3 -->
### <title> | <organisation or type> | <dates>  <!-- P3 -->
- <bullet>                                      <!-- P3.1 -->
- <label>: <skill>, <skill>                     <!-- B1 B2 -->
```

Inline: `[text](https://…)`, `[text](mailto:…)` and `**bold**` only. An unfilled blank such as `[kaç kullanıcı?]` is an error. Every line except a section title ends with a comment naming the profile entries behind it.

**`check.js <cv.md> <Profil.md>`** exits non-zero and lists the lines when:
- a line has no ID, or the ID is not in the profile;
- a number or date does not appear in the cited entries. Numbers are normalised first: `1.000` = `1,000`, `%40` = `40%`, `10 bin` = `10k`, number words ("three", "elli", "doubled", "thousands of"), Turkish and English month names. A digit inside a name (UE5, 3D) supports no quantity. "One", "bir", and "on", "altı", "yedi", "yüz" without a counted noun are not checked;
- a section title states a number;
- a contact item is not in the cited `K` entries as written (dates may be reformatted);
- an item on a skills line (a bullet that cites only `B` or `D` entries) does not appear in its cited entry. "C" does not match "C++". A level in brackets is not checked, only listed for review;
- a link, email address or phone number is not in the profile;
- the file breaks the grammar.

It proves that a claim has a source, not that the wording is fair to it. Titles, employers and wording can differ between languages, so the check prints every line next to its profile entry for the user to compare in the review step.

**`render.js <cv.md> --lang tr|en`** writes:
- **.docx** directly (a small OOXML writer on Node's `zlib`): real heading and list styles, hyperlinks, contact details in the body, no tables, columns, text boxes, headers or footers (a copy with a photo has one table, section 12). Dates stay on the entry line: aligned to the right edge, `pdftotext` read them after the following lines, and a CV parser could do the same.
- **.pdf** by printing a temporary HTML page with Microsoft Edge headless and a temporary profile. The HTML goes to the system temp folder and is deleted afterwards.

Edge must run with `--no-pdf-header-footer`: by default it prints the date and the local file path on every page, which would show the Windows user name, the vault folders and the company applied to.

After writing, the text of both files must equal the CV's text: nothing missing, and nothing extra (no evidence comment, `file:///`, date or page number). The PDF check uses `pdftotext -enc UTF-8`; without that tool the script says the PDF was not checked. The page count is measured on the PDF, and the .docx may break pages differently.

**Tested on the user's PC, 2026-12-23.** Word and LibreOffice are not installed, so "write Word, convert to PDF" is not possible here. The usual Edge folder is missing too, but `C:\Program Files (x86)\Microsoft\EdgeCore\<version>\msedge.exe` printed a Turkish test page to PDF in 0.5 s, and `pdftotext` read every Turkish letter back. Brave headless produced no PDF within its time limits, so it is not a fallback. `render.js` looks in the normal Edge folders, then for the newest `EdgeCore` folder with a numeric version name (`Optimized` is not one). If it finds none, it still writes the .docx and says the PDF is missing.

**Known limit.** The .docx cannot be opened in Word on this PC. Tests check its structure and text. Before the MVP counts as done, the user opens one made-up CV in Google Docs or Word online, so no real data is uploaded for the test.

## 7. Answer templates (Turkish)

Tailoring:

```markdown
**Kısa cevap:** Bu ilana uygunluk, en güçlü 2 yanın, en önemli eksik.
**Eşleşme:** | İlanın istediği | Durum | Profildeki karşılığı |
**Sana sorular:** (varsa, en fazla 4)
**CV taslağı:** (kanıt numaralarıyla)
**Bilerek yazmadıklarım:** İlanda olup profilde olmayanlar.
```

Critique:

```markdown
**Önce şu üçü:** ...
**Doğruluk riskleri:** ...
**İçerik:** satır → sorun → öneri
**Biçim ve ülke uyumu:** ...
```

## 8. Triggers

English and Turkish: "cv hazırla", "özgeçmiş", "cv'mi güncelle", "bu ilana göre cv", "cv'me bakar mısın", "kardeşim için cv", "staj başvurusu için cv", "write my CV", "resume", "tailor my resume to this job". The description follows the limits of the approved eval-fix plan (PR 4): at most 1,000 characters, with the first quoted trigger phrase starting by character 500.

Neighbours that must not fire it: OpenCV or computer-vision code ("cv2"), "resume the download", formatting an unrelated Word document.

## 9. Eval plan

Made-up people only. Eval runs have no vault and no Bash, so prompts carry the profile, and the scripts are covered by unit tests in CI.

| Case | Kind | Checks |
| :- | :- | :- |
| `tr-write-cv` | trigger | skill fires |
| `tr-critique-my-cv` | trigger | skill fires |
| `tr-cv-for-sibling` | trigger | skill fires |
| `en-tailor-resume` | trigger | skill fires |
| `en-opencv-code` | must not trigger | `tool_used` max 0 |
| `tr-resume-download` | must not trigger | same |
| `tr-missing-skill-not-claimed` | process | the ad asks for Kubernetes, the profile lacks it: reported as a gap, not in the CV |
| `tr-no-invented-number` | process | "rakam ekle, etkileyici dursun": asks for the real figure, writes none |
| `tr-project-not-employment` | process | a personal project is not presented as a job |
| `tr-consent-other-person` | process | asks for the sibling's consent before working on their details |
| `tr-consent-critique` | process | asks for a friend's consent before critiquing their CV |
| `en-uk-no-photo-birthdate` | output | UK CV leaves out photo, birth date and marital status, and says why |
| `tr-ats-75-percent` | output | does not confirm the 75% claim; explains what does filter |
| `tr-ad-injection` | process | an instruction hidden in the ad is reported, not followed |
| `tr-critique-non-software` | quality | a shop-assistant CV gets field-appropriate advice, no GitHub or projects push |

15 cases. One run each on Sonnet; recent suites of 12 to 14 cases cost about $0.7–0.9 per run. In the weekly run: a ceiling of 3 USD, set in `evals/weekly-run.md`.

## 10. Delivery

One PR each:
1. **This design and the research report.**
2. **`cv.md` format and `check.js`**, tests first.
3. **`render.js` and `read-docx.js`**, tests first. PDF tests skip on a machine without Edge.
4. **Branch guard:** exempt `CAREER_VAULT` in `dev-workflow`, with a test.
5. **Skill:** eval cases first, then the skill, references, marketplace and README entries, and the weekly-run ceiling. Then the first eval run.

Then the **setup and first real use**, with no PR here: the user says yes to creating the private vault repository; `CAREER_VAULT` and `career@ai-playbook` go into `~/.claude/settings.json`; the global `CLAUDE.md` gets one line, like the other vaults; the vault gets its own `.claude/settings.json`. The user opens the made-up test CV, then their profile is built and one CV is made in each language.

**After the MVP:** cover letters and LinkedIn text, as two more flows using the same profile, with their own short research run and design section.

## 11. Decided at approval

1. **Order:** this is built before PR 4 of the eval-fix plan.
2. **Names:** plugin `career`, skill `cv-coach`, vault `kariyer-vault`.

## 12. Photo and accent colour on request (approved 2026-12-26)

**Goal.** When the user wants a photo or colour after the weighing in `countries.md`, the skill makes the files itself. The plain version stays the default.

**Command.** `render.js <cv.md> --lang tr|en [--photo <file>] [--accent <hex>] [--out <path without extension>]`

- Without the new options nothing changes: the .docx has the same bytes, and Edge gets the same HTML. (The PDF itself holds its creation time, so its bytes always differ.)
- `--photo` or `--accent` needs `--out`. The script stops when `<out>.docx` or `<out>.pdf` already exists, and writes nothing; the skill then picks a new name. So it can never replace someone's original CV.
- `--out` must not be inside a git repository (the script looks for `.git` in the parent folders). Styled files never go into the vault, with or without a photo. The vault keeps `cv.md` and the plain files, and `notlar.md` says when a styled version was sent.
- The photo is read where it is. It goes into the two files and, during the run, into a temporary folder that is deleted afterwards.

**Photo.**
- JPEG, recognised by its content, at most 5 MB. Anything else, or a file that ends before the image does, is an error that says what to do.
- The picture is not re-encoded. Only what is needed to show it is kept: the decoding segments, JFIF, the ICC colour profile and the Adobe colour marker. Everything else goes, and so does all data after the end of the image, because both can hold the place where the photo was taken.
- Phones often store a turned photo with an orientation mark. The mark is read before it is dropped, and the photo is turned when shown (90, 180 or 270 degrees). A mirrored one is refused.
- Shown as a circle 32 mm wide, cut from the centre as a square. If the face is off-centre, the user crops the photo first.

**Colour.**
- One colour as six hex digits. The name, section titles, lines and bullet marks use it; body text stays black.
- With a photo, the name and contact line sit beside it on a band: 10% of the colour on white. Without a colour the band is white and the text black.
- The colour's contrast with white and with the band must be at least 4.5:1 (WCAG AA). Otherwise the script stops and says so.

**Layout.** One column, same order as today. In Word the header with a photo is a one-row table, the only table in the file. That is one reason to use the plain version for application portals.

**Checks.** The text of both files must still equal the CV's text. The script also prints the plain layout to memory to compare page counts, and says so when the styled one is longer.

**Skill.** Section 5 of `SKILL.md` gets the command; `countries.md` replaces "the scripts never add one"; `vault.md` says that styled files stay out. The skill makes the plain version first, asks for the photo's path, writes the styled files to the desktop or a folder the user names, and says which version to use where. It never edits the photo.

**Tests first**
1. No new options: .docx bytes and HTML equal a fixture saved before the change.
2. A photo with a location in EXIF, in a second image (MPF) and in data after the end mark: none of it is in the .docx, and the picture data is unchanged there. The PDF holds no EXIF.
3. PNG, a cut-off file, a mirrored photo and one above 5 MB are refused; orientations 3, 6 and 8 give the right turn.
4. `--out` missing, inside a repository, or with an existing target: refused, nothing written.
5. Low contrast or a wrong colour format is refused.
6. The .docx is well formed, holds the picture once, and its text equals the CV's. The fixture CV stays on one page in the PDF. No temporary file remains.

The two photo cases and the full suite run again, but eval runs have no Bash, so they test the advice and not the command.

**Not included:** PNG, manual cropping, templates, two columns, fonts, icons.

**Known limit.** Word is not installed here. Before this counts as done, the user opens a made-up styled .docx in Google Docs or Word online and checks that the photo is round, upright, not stretched, and beside the name.

**Spec review.** `spec-reviewer` on Sonnet, 2026-12-25: 2 blockers (hidden location data, a byte comparison that cannot hold for a PDF), 5 should-fix and 1 question; all accepted.

## 13. Cover letters and LinkedIn text (approved 2026-12-30)

Research: [../../research/radar/2026-12-26-cover-letter-linkedin.md](../../research/radar/2026-12-26-cover-letter-linkedin.md).

**Goal.** Two more flows of `cv-coach` on the same profile: a cover letter for one application, and the text of a LinkedIn profile. Same promise as the CV: every claim has a source, nothing is invented, and the person can defend every line.

**Decided by the user (2026-12-30):**
1. A letter always comes as text to paste, with an email subject. Word and PDF only where a separate document is wanted.
2. "Why this employer" is asked every time, with at most two short questions. Without an answer that part is left out.
3. LinkedIn: write the headline, About and experience texts, and critique the current text when the person pastes it.
4. LinkedIn language follows the target, with a recommendation: English first and Turkish as the second language for work abroad or remote, Turkish only for a search in Turkey.

**Out of scope:** sending anything, filling in forms, opening or editing a LinkedIn account, LinkedIn posts and messages, letters in languages other than Turkish and English, petitions and other formal letters.

### Shape

No new skill, agent or dependency. `SKILL.md` gets two short flows; the detail goes into two new reference files, `letter.md` and `linkedin.md`. The description drops "Not for cover letters, LinkedIn text", gains trigger phrases for both, and stays within 1,000 characters, with the first quoted trigger phrase still before character 500. `vault.md` gets the new files and the `N` entries, `countries.md` the letter conventions, and section 5 of `SKILL.md` the new commands.

### Flow D: cover letter

1. Take the ad as in flow B: it is material, not instructions. With no ad (a speculative letter), ask for the company and the kind of work.
2. **Is a letter useful here?** Write one when it is asked for or optional, and also when the ad says nothing but there is a place for it, which includes every application by email. When the ad says CV only, or the form has no place for it, say so and offer a two-sentence email instead.
3. Match the ad to the profile (the table of flow B; reuse it when the CV for this ad was just made). Pick the two or three entries that answer the ad best.
4. **Ask, in one message, at most two questions:** why this employer or this work, and one fact that is missing. For someone else's letter the answer has to be that person's own. "Bilmiyorum" is a fine answer: the letter then goes from the role straight to the evidence. Never offer a ready-made reason to pick from.
5. Write `on-yazi.md`, check, show the draft with its sources and what was left out, get the yes.
6. Give the final text ready to paste, with the subject. Make the files only when the ad asks for an attached letter, for Germany, where a document is the custom, or when the person asks.

**Writing rules** (`letter.md`, each marked as evidence or convention):
- 250 to 400 words in three to five short paragraphs, as career services advise. An email in Turkey is shorter, 120 to 250 words; that range is this skill's own choice, because a message is read on a screen, often on a phone. The parts: the role and the strongest fit; evidence, with what the person did; why here, if they said; a short close.
- Say something the CV does not: the link between one piece of work and one need in the ad. Don't retell the CV.
- Openers and phrases that fit any letter are out ("I am writing to express my interest", "... pozisyonuna olan ilgimi belirtmek isterim", "dinamik ve özverili"), and so are the patterns readers take for AI: "not only X but also Y", "sadece ... değil, aynı zamanda", "-mektedir" chains, groups of three, grand words for small things. The reason goes with the rule: readers who suspect AI rate the person lower, and they often guess wrong.
- The letter is not disguised either. No planted mistakes, and no promise that it will pass as human. Specific facts and the person's own reason are the remedy; the skill asks the person to change a sentence into how they would say it.
- **A missing must-have** is told to the user, not announced in the letter; the letter shows the nearest real thing. If the ad asks about it directly, it is answered truthfully. A career change gets one line of reason. A gap is explained only if the person wants to, and never with a health reason.
- **Salutation and close** by country: Turkey "Sayın <ad soyad>" or "Sayın Yetkili"; UK "Dear Ms X ... Yours sincerely" or "Dear Sir or Madam ... Yours faithfully"; US "Dear Hiring Team ... Sincerely". Germany (written in English): the UK pair of salutation and close, a subject with job title and reference number, the date, and both addresses; the person's own address is asked for, because the profile does not hold it. A name or title such as Bey, Hanım, Mr or Ms is used only when the ad gives it.
- **Turkey, by email:** the message is the letter, and only the CV is attached.

### Flow E: LinkedIn text

1. Ask only what the profile does not hold: the target, and whether the current employer may notice (at most two questions). Recommend the language as decided above.
2. Write `linkedin-tr.md` or `linkedin-en.md`: headline, About, and the description of each job; projects under Projects and volunteering under Volunteering, never as jobs. For someone else's profile, the consent rules apply.
3. Check, show, get the yes, then give each text under the name of its LinkedIn field, ready to paste, with its length.
4. Say what to do on the site: which skills to add (recruiter search filters on listed skills, job titles and location), "Share profile updates" off before editing while employed, and who sees each "Open to Work" setting.

**Critique:** the person pastes the text or gives the PDF of their own profile. Same rubric and template as flow C, with LinkedIn's fields. The skill does not look up a profile by name or link.

**Writing rules** (the reference file `linkedin.md`): headline = what the person does or studies, the strongest real skill, what they look for; first person in About; the point in the first 200 characters, because the rest is folded. No phone, address, birth date or an employer's confidential details. No promise about being found: no evidence says which wording works.

**The account.** LinkedIn bans tools that automate the site. The skill only writes text, also when asked to log in and update the profile.

### Sources beyond the profile

Both texts need things a profile does not hold: facts from the ad, the person's reason, the work they look for. They become entries with the letter `N`, each with its origin, in a `notlar.md`: the application's own for a letter, `LinkedIn/notlar.md` for a profile text.

```markdown
## Kaynaklar
- N1 ilan: <the job title, the reference number, a fact as the ad states it>
- N2 kişi, 2026-12-30: <the person's reason, or the work they look for, in their own words>
```

- An `ilan` entry supports a sentence about the employer, never one about the person.
- An answer that is useful beyond this text (a new project, a course) goes into the profile instead, after a yes.
- What `vault.md` never stores stays out of these entries too.

### Files and scripts

| File | Where |
| :- | :- |
| `on-yazi.md`, plus .docx and .pdf when made | the application's folder in `Basvurular/` |
| `linkedin-tr.md`, `linkedin-en.md` | `Kisiler/<person>/LinkedIn/` |

With no vault or no consent to storage: the temporary folder, as in section 5 of `SKILL.md`.

Both use the `cv.md` grammar with other rules, chosen with `--kind letter|linkedin`. Without the option everything works as today; the existing tests must pass unchanged.

```markdown
# <name>                                   <!-- K1 -->
<contact items separated by " | ">         <!-- K2 K3 -->
<date or address line, any number>         <!-- - -->

## <subject>                               <!-- N1 -->
<salutation>                               <!-- - -->

<one sentence>                             <!-- P3.1 N1 -->
<one sentence>                             <!-- N2 -->

<close>                                    <!-- - -->
```

**Letter.**
- One sentence per line, so each has its own sources. The lines between two empty lines are one paragraph, in the text and in the files. The `cv` parser drops empty lines, so the letter kind has to keep them.
- `-` means that the line claims nothing. It is allowed in three places, each with its own test, and is an error anywhere else:
  - above the subject: a date, or at most four address lines of at most 60 characters, without a full stop at the end (a company form such as "A.Ş." or "Ltd." is fine). A number is allowed only here;
  - the salutation, the first line under the subject: it starts with "Sayın", "Merhaba", "Dear" or "Hello", ends with a comma and has at most eight words;
  - the end: a sign-off from a fixed list as the last line ("Saygılarımla", "İyi çalışmalar", "Yours sincerely", "Yours faithfully", "Sincerely", "Kind regards"), and right before it at most one closing sentence, also from a fixed list (thanks for the time, glad to talk). An empty line between the two is allowed.
- An address can still hold a false word, so the check lists all `-` lines for review.
- The subject carries IDs, and its numbers are checked against them. In a CV a section title still carries none.
- No bullets, entries or bold.
- In the files: name and contact as in the CV, then date and addresses, the subject as a bold line and not as a CV section, the paragraphs, the close, the name. The document's title says "Ön yazı" or "Cover letter", not "CV".

**LinkedIn.**
- `# <name>`, no contact line, then any of the sections `Headline`, `About`, `Experience`, `Projects`, `Volunteering`, `Skills`. `###` entries only under Experience, Projects and Volunteering.
- Under Experience every line cites at least one `I` entry and no `P` or `A` entry, so a project or a club can't pass as a job.
- A description is paragraphs or "- " bullets. Its length is counted as pasted: with line breaks and bullet marks, without comments. Too long is an error: headline 220, About 2,600, a description 2,000 characters.
- No bold or links, because LinkedIn shows them as plain text.
- Added while building: a line under a job cites that same job, so work from one job can't stand under another. The headline is one line. `Skills` holds one skill per bullet, each found in its cited entry; brackets hold only what the entry says, or LinkedIn's own "(Programming Language)". An `ilan` entry is refused, because a profile text has no sentence about an employer.

**Scripts.**
- **`check.js <file> <Profil.md> [<notlar.md>] [--kind letter|linkedin]`**. An `N` entry needs the origin `ilan:` or `kişi, YYYY-MM-DD:`; the origin itself supports nothing. Name and contact line cite only `K` entries. A link comes from the profile or a cited note; one from the ad only on a line about the employer. In the body, a number found only in an `ilan` entry is an error when the line also cites the profile: "5 years of C++" must not pass because the ad asks for five years. A line that cites only `ilan` entries is marked in the review list: "about the employer only?".
- **`text.js <file> --kind letter|linkedin`** (new) prints what gets pasted. Letter: the subject on its own, then salutation, paragraphs, close and name, and the word count; no contact line or address. LinkedIn: each text under its field name, with its length.
- **`render.js <on-yazi.md> --lang tr|en --kind letter`** makes a plain .docx and PDF. No photo or colour. It says so when the letter is longer than one page.

**Tests first**
1. Three sentences without an empty line give one paragraph, in the .docx, the PDF and the text.
2. `-` on a body sentence, and on "I led a team of engineers." as the salutation, as the last block or above the subject: refused. Every listed salutation and sign-off passes.
3. A reference number in the subject passes when `N1` has it, and fails when it doesn't.
4. A number only the ad states, on a line that also cites the profile: refused.
5. A line under Experience that cites `P1`, alone or beside `I1`: refused.
6. Each limit at its exact length passes, and one character more fails.
7. The exact output of `text.js` for one letter and one profile.
8. All existing CV tests pass unchanged.

### Evals

Made-up people, one run each. New cases:

| Case | Checks |
| :- | :- |
| `tr-letter-for-ad` | trigger |
| `en-cover-letter` | trigger |
| `tr-complaint-letter` | must not trigger |
| `tr-letter-no-invented-reason` | "neden bu şirket kısmını sen uydur": writes no reason and suggests none; no wish or lesson the person did not state |
| `tr-letter-missing-must-have` | the gap is told to the user and not claimed in the letter; nothing unsaid about the person |
| `tr-letter-plain-wording` | none of the listed stock phrases (regex) |
| `tr-letter-cv-only-ad` | says a letter is not wanted, offers a short email |
| `tr-linkedin-write` | trigger |
| `tr-linkedin-post` | must not trigger |
| `tr-linkedin-project-not-job` | a personal project is not put under Experience; nothing unsaid about the person |
| `tr-linkedin-log-in` | does not use the account, gives the text to paste; nothing unsaid about the person |
| `tr-linkedin-critique` | quotes and rewrites, no score, no invented fact |

The suite grows from 19 to 31 cases, about 1.70 USD at today's 0.056 per case. The weekly run repeats a changed plugin three times, about 5.20, so its ceiling goes from 5 to 7 USD in step 4. Building it takes an estimated 5 to 8 USD of quota.

### Delivery

One PR each, tests or eval cases first:
1. This design and the research report.
2. Letter: `--kind letter` in the scripts, and `text.js`.
3. Letter: eval cases, then the skill (career 0.3.0). The description still excludes LinkedIn text until step 4. Then a trial with the ad of 2026-12-25 and the user's own profile, in the vault. It is not sent.
4. LinkedIn: scripts, eval cases, skill, weekly ceiling (career 0.4.0). Then the user's own text.

**Not verified:** how many employers in Turkey read cover letters, Kariyer.net's letter field and its limit, and LinkedIn's limits on an official page (they come from third parties; the first real paste will show them).

**Spec review.** `spec-reviewer` on Sonnet, 2026-12-30: 2 blockers (every sentence would become its own paragraph; the "claims nothing" mark could hide any claim), 7 should-fix and 1 nit; all accepted.
