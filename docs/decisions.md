# Decision log

Decisions about how this AI setup works, newest first. Each entry records what was decided, why, and when to revisit. Detailed evidence lives in `research/radar/`. Add an entry whenever a choice is made, and don't rewrite old entries: supersede them with a new one.

## Where things stand (updated 2026-12-31)

Read this first in a new conversation. It is the short version of everything below.

- **What exists.** Nine plugins, enabled locally from this checkout except `question-writer`. Their versions are in each `plugin.json`. `question-writer` is for a professional question writer ("the writer"); the user runs it for them.
  - `prompt-craft`: the brief template, plus hooks that reject subagent briefs without `<objective>`, `<context>`, `<done_when>`, `<output_format>`.
  - `research`: the `web-researcher` agent and four skills (`ai-engineering-radar`, `purchase-research`, `tech-howto`, `fact-check`). A hook blocks WebSearch in the main thread; another holds reports to the brief's word budget and checks which cited pages were really opened.
  - `agent-architect`: builds new agent/skill bundles and improves existing ones through an eval-gated loop. Design in [design/agent-architect.md](design/agent-architect.md).
  - `question-writer`: Turkish test items for the writer, including skill-based ("beceri temelli") items.
  - `health` (`health-coach`): personal health with the private `saglik-vault`; a SessionStart hook lists due `Takip.md` items.
  - `finance` (`finance-coach`): US-listed ETFs through Midas, data, metrics and tax scripts, private `finans-vault`.
  - `lifestyle` (`style-coach`): style, wardrobe and grooming products; data in the health vault under `07_Stil/`. Healthy-skin routines and products belong here; skin and hair conditions stay with health-coach.
  - `career` (`cv-coach`): writes, tailors and critiques CVs from a master profile in a private vault (`CAREER_VAULT`), with scripts that check every line for a source and render .docx and PDF. Design in [design/career.md](design/career.md).
  - `dev-workflow`: a hook that blocks commits and pushes on a repository's default branch, the `spec-reviewer` agent (independent review of a spec before the user approves it, entry of 2026-12-22), and the `pr-reviewer` agent for fresh-context PR reviews (entries of 2026-12-18).
- **What is measured.** Every plugin with a skill has trigger and job-quality eval cases, except `prompt-craft`, which has none yet. The cases that still fail, and for how long, come from `node scripts/open-eval-failures.js`, which reads the weekly reports; no list is kept by hand here. A case closes only after a clean result of 3 or more runs. Cases tagged `network` can fail because the cloud cannot open the web pages they need, not because of the skill.
- **What runs on its own.** The cloud routine `weekly-evals` runs every eval suite on Mondays, 3 hours before the weekly quota reset (entry of 2026-12-11), and writes a report to the `eval-reports` branch. Its instructions are in [evals/weekly-run.md](../evals/weekly-run.md) (since 2026-12-23), so changing them goes through a PR. The desktop task `weekly-evals-drift-check` runs on Saturday, Sunday and Monday at 10:00 local time on Haiku (daily until 2026-12-25), archives its own old sessions, keeps that timing if the reset moves, relays new reports, and collects new web-researcher reports to `~/.claude/research-log/`.
- **Projects.** WinRice (`RaijuMounun/WinRice`, Tauri) is in pre-production in its own repo, with its own `docs/decisions.md`. New projects follow the entry "Development workflow" (2026-12-02); every change goes through a branch and a PR, with mutation testing on the changed lines and a fresh-context review (entries of 2026-12-18, [test-quality.md](test-quality.md)).
- **How to work.** One hub conversation per phase, with sub-sessions for separate jobs. Start a hub with the prompt in [handoff.md](handoff.md). Every decision and open item goes into this file before a conversation ends, because conversations can be lost.

## Open items

### Next, in this order

1. **General plugin review** (user, 2026-12-22: after the eval fixes). Plan approved on 2026-12-25: [design/plugin-review-2026-12.md](design/plugin-review-2026-12.md); step 1 is done (script tests, the antibiotic judge, the improve loop's gate; 2026-12-25), step 2 (the read-only review) is done with 108 findings in [design/plugin-review-2026-12-findings.md](design/plugin-review-2026-12-findings.md), step 3 fixes the high findings first (user, 2026-12-25), one PR per cause, and then goes through the rest, and the user still has to remove three old skill copies from the claude.ai account. The eval-fix plan, [design/eval-fixes-2026-12.md](design/eval-fixes-2026-12.md), is done (PR 1 to PR 5, 2026-12-25). One case stays open for this review: `tr-brain-myth-verdict`. Since 2026-12-30 the researcher opens a study, but often one on a side point (finding 2.16). Evals of plugins with search cases must grant `WebSearch`; until 2026-12-24 none did. Accepted by the user on 2026-12-25: `tr-howto-rollback-per-step` passed 10 of 11 judged runs, not the plan's 5/5 twice. Also for this review: the tech-howto ID rule covers only undo commands, not install steps, and "exact Store page" does not say the page must have been opened.
2. **Weekly budget.** Decided 2026-12-11 (user: a ceiling per plugin so one suite cannot use up the quota, raised when a suite needs more): health 5, finance 5, question-writer 5, lifestyle 3, agent-architect 3, others 4 USD, about 20% above each suite's measured full cost. Raised on 2026-12-29, see that entry. Since 2026-12-25 research has no ceiling and runs last (user: the run ends just before the weekly reset anyway); it had stopped at 7 USD on 2026-12-14, and search makes it dearer. The report names any plugin that stops at its ceiling and suggests a new one. Proposed and waiting for the user: run an unchanged plugin (no commit under `plugins/<name>/` since the last report) with `--runs 1` instead of 3.
3. **Job-quality evals for the research skills.** 6/8 since 2026-11-03; `tr-howto-rollback-per-step` was fixed in PR 5 of the eval-fix plan, `tr-brain-myth-verdict` remains (item 1). It is not a network problem: it fails on a home connection too.
4. **question-writer runs on the user's own setup.** The writer does not use Claude: they send the job to the user, who runs it here. The plugin is not installed on their PC (this replaces the install plan in the older entries), and their material stays on the user's PC. Their item-by-item grades of real sets still become synthetic cases.
5. **Test quality in the projects** (rule decided 2026-12-18, see that entry and [test-quality.md](test-quality.md); the cosmic-ray lessons of 2026-11-01 moved there). Left: each project adopts it in its own PR (WinRice is doing so in its own session); the first Flutter project pilots `mutation_test` with `flutter test`; this repo's hook scripts get a JavaScript mutation job (StrykerJS is the candidate) when they grow. Superpowers is not installed (entry of 2026-12-02).

### Waiting on a date or an event

- **career: first real job ad.** Tailoring a CV to an ad passes its eval cases but has not been tried with a real ad. At the first real application, check it against [design/career.md](design/career.md) and turn failures into cases.
- **lifestyle first real use.** Check it against [design/lifestyle.md](design/lifestyle.md) and turn failures into cases. Research gaps still open: seam allowance and lining criteria, AAD or BAD statements on skincare actives.
- **finance first real uses.** Check that verdicts are clear and every figure is dated and opened.
- **`SendMessage` continuation from inside a skill-driven flow** (agent-architect design section 8). First test when a bundle with its own agent is built.
- **Usage review.** It was due around 2026-11-28 and has not been done: run `ccusage daily` and `ccusage monthly`, then tune the model and effort assignments.
- **`spec-reviewer` first five real reviews.** Note per review how many findings held up and the tokens used, and which model ran, then see whether the model choice works (entry of 2026-12-22).

### On hold

- **CodeGraph trial on Cannaville (UE5).** Cannaville is not on this PC (only on GitHub) and not in active work. Run it when work on Cannaville or another large C++ project resumes: ask the same 2–3 architecture questions with and without CodeGraph, compare token use in `ccusage session`, decide Adopt or Hold.
- **Reddit access** (entry of 2026-12-08).

### Later

- `career`: build cover letters and LinkedIn text, steps 2 to 4 of section 13 of [design/career.md](design/career.md).
- `game-research`, `stack-selection`, `market-research`. Then the pre-production pipeline, kept separate from a per-feature spec/ADR development loop. `project-loop-architect` (per-project agent loops) is a separate tool, designed on its own.
- Optional: a LICENSE file. `claude plugin validate` passes, but the official plugin directory would refuse a submission without one. Not needed for local use.

### Done

- 2026-12-25: `career` first real use: one CV in English and one in Turkish, both passed `check.js` and fit on one page. One mistake became the eval case `tr-project-code-not-found`: a draft left out work from the old CV because its code was not in the person's own GitHub account. The case passed 5 of 5 without a skill change, so the mistake did not reproduce.
- 2026-12-24: `career` setup: private vault, `CAREER_VAULT` and the plugin in the settings, a made-up CV checked by the user.
- 2026-12-22: weekly runs of 2026-12-14 and 12-21 checked: 2 h 06 min and 1 h 04 min, both finished before the reset. On 12-14 `lifestyle` did not run and question-writer and research stopped at their ceilings; on 12-21 all six plugins ran within them.
- 2026-12-22: `spec-reviewer` agent and the decision-list check in `pr-reviewer` with three rules in the global `~/.claude/CLAUDE.md` that use them.
- 2026-12-18: test-quality rule (mutation testing on PR diffs, fresh-context `pr-reviewer`), [test-quality.md](test-quality.md); first CI for this repo.
- 2026-12-18: branch-and-PR workflow is the default; `dev-workflow` plugin blocks the default branch; ruleset commands in `docs/github-branch-protection.md`.
- 2026-12-11: eval maintenance: `focus: trace` graders replaced, health-coach v0.3.2 (fixed follow-up line), `network` tag; health 21/21.
- 2026-12-11: weekly eval run moved to 3 hours before the reset, most-used plugins first; this summary and the open items rewritten.
- 2026-12-09: `lifestyle` plugin (`style-coach`) built, 12/12; health-coach v0.3.1 hands healthy-skin and hair product questions to it.
- 2026-12-09: `question-writer` v0.5.1 (skill-based items).
- 2026-11-09 onward: weekly eval reports reach the `eval-reports` branch every Monday.
- 2026-11-21: `finance` v0.2.0 (US ETFs, fetch/metrics/tax scripts), 21/21 after fixing a truncated-trace grader (see the entry on `focus: trace`).
- 2026-11-21: `finance` plugin (`finance-coach`) built, 14/14; private `finans-vault` created with template notes.
- 2026-11-15: `health-coach` v0.3.0 (follow-up hook, lab range kinds, new-lab flow), 19/19; first vault protocol check applied.
- 2026-11-13: `health` plugin (`health-coach`) built, 12/12; health vault pushed to private `saglik-vault`.
- 2026-10-28: hooks live-tested (main-thread WebSearch denied; a brief without sections denied; SessionStart injection works).
- 2026-10-28: research playbooks `purchase-research`, `tech-howto`, `fact-check` written.
- 2026-10-29: `agent-architect` designed, approved, implemented (v0.1.0), and enabled locally.
- 2026-10-29: Claude Code CLI logged in (Pro subscription); `claude plugin eval` works locally and in the cloud.
- 2026-10-29: first improve-loop fix: the `fact-check` trigger went from 15/17 to 17/17.
- 2026-10-29: weekly eval routine and drift-check task set up.
- 2026-10-29: phone access decided (Remote Control when the PC is on, cloud otherwise).

---

## 2026-12-31: question-writer asks for the text of an outcome before the check
**Decision.** question-writer 0.5.2 writes each outcome's code and full text into `key.md`. When the writer brings questions with codes only, it asks for the texts before the independent check, or goes on without judging the fit to the outcome and says so. The checker's brief names an agreed repeat instead of claiming that all outcomes differ, and the item-type table no longer offers "which picture fits this tale", which the writer had rejected.
**Why.** Findings 5.1 to 5.3. With codes only, the old skill sent the questions to the checker without asking in 3 of 3 runs. 5.2 and 5.3 did no harm in the evals; their texts contradicted each other. A run also showed Claude correcting a wrong answer letter while copying the writer's key, so the checker saw no fault (5.18); it now copies the letters as given.

## 2026-12-30: web-researcher says how it read each source, and a hook checks it
**Decision.** research 0.4.0 marks every source `opened`, `abstract` or `snippet`; a claim that matters can't rest on snippets alone. The word budget hook became `report-check.js` and also compares the marks with the pages opened in the run: a report that is wrong about it goes back once. The skills carry the mark into the user's answer. The researcher reads abstracts through Europe PMC's public API, and does not open Reddit or work around a site that refuses.
**Why.** Findings 2.1 and 2.3: in 52 of 74 logged runs the report cited pages that were never opened, about 43% of all links, with nothing to show it. In the new eval case the old text opened no page at all in 3 of 3 runs. Prompt rules alone had failed for the word budget, so this rule got a hook from the start.
**Limits.** `tr-brain-myth-verdict` still fails about half of its runs (finding 2.16). The hook cannot see whether a page that opened was also read well.
**Revisit** after the first ten real reports in the research log: are the marks right, and does the extra round cost much?

## 2026-12-30: cv-coach will write cover letters and LinkedIn text

**Decision (user).** Two more flows on the same profile. A letter comes as text to paste, with files only where a document is wanted. The skill asks why this employer each time and leaves that part out without an answer. For LinkedIn it writes the headline, About and experience texts and critiques pasted text; the language follows the target. Design: [design/career.md](design/career.md), section 13, approved the same day. The earlier plan was to wait for the first real application; the user started it now, and an ad they will not apply to is the trial. Research: [../research/radar/2026-12-26-cover-letter-linkedin.md](../research/radar/2026-12-26-cover-letter-linkedin.md).

**Why.** In one study, recruiters rated applicants lower when they suspected an AI wrote the letter, so the reason has to be the person's own. LinkedIn bans tools that automate the site, so the skill never touches the account.

## 2026-12-30: finance: debt first, and the references are read before the answer
**Decision.** finance-coach 0.2.6 names card or KMH debt and missing emergency money before a new investment, counts the taxes on card interest, flags leveraged funds, and compares the policy's "worst year" with the worst one-year return, not with the deepest fall. `tax.js` indexes the cost from the month before the purchase (GİB guide 2026, example 14). The skill now opens the reference of the job before it answers.
**Why.** Findings 4.3 to 4.7 and 4.12. The evals showed a cause the review had missed: the references had been opened in 1 of 44 answers, so a rule written there changed nothing.
**Limits.** The BSMV rate on card interest and the overdraft taxes were not confirmed in an official text, so the files hold no rates. A tax figure worked out with `tax.js` before this date should be computed again.
**Revisit.** Check the other plugins for unread references (finding 4.29).

## 2026-12-29: The weekly routine runs on Sonnet 5.6

**Decision (user).** The cloud routine `weekly-evals` now runs on Sonnet 5.6 at medium effort instead of Opus 5.5. It starts the evals, compares results and writes the report; the skills under test run on Sonnet either way, so the scores are not affected. This leaves more of the 5-hour limit for the evals.

**Revisit** if the causes in the report of 2027-01-04 are poor.

## 2026-12-29: Sessions report what slowed them down

**Decision (user, after an article by the founder of roadmap.sh).** Every PR description, in every project, has a section "What slowed me down": up to three things that really cost time, or "None". The closing message says the same. Nothing is fixed on the first report; when the same thing comes up a second time, it goes on the project's to-do list. The rule is in the global CLAUDE.md. On trial.

**Why in the PR and not at the end of a session.** Long sessions are compacted, and the early details are gone by the end.

**First list, fixed in the same PR (user asked).** Eval runs needed scripts that each session wrote again: now `scripts/run-eval-cases.js` and `scripts/show-eval-results.js`. The LLM judge fails correct answers: the way to handle it is in [evals/README.md](../evals/README.md). This log named the wrong model for the weekly routine: next line.

**Correction.** The cloud routine `weekly-evals` runs on Opus 5.5 at medium effort (read from its settings on 2026-12-29), not on Sonnet 5.5 as the entry "Model for scheduled runs" says. The skills under test still run on Sonnet. Switched the same day, see the entry above.

**Revisit** on 2027-01-29: keep the rule only if it led to real fixes.

## 2026-12-29: The weekly run saves each plugin as soon as it finishes

**Finding.** The run of 2026-12-28 finished six plugins and then hit the 5-hour limit during research. The report was written only at the end, by the model that the limit had also stopped, so nothing was saved. Health, career, question-writer and agent-architect had stopped at their cost ceilings.

**Decision (user asked for the fix).** `scripts/save-weekly-results.js` runs in the shell after every plugin and pushes its results and an interim report to `eval-reports`. Cases that the usage limit stopped are left out. New ceilings: health 12, question-writer 7, career 5, agent-architect 5 USD; finance 5 and lifestyle 3 stay. A plugin that is not in the last report gets one run per case, and three for the cases that fail, because full runs of everything do not fit into one 5-hour limit.

**Revisit** after the report of 2027-01-04: correct the ceilings from the measured costs.

## 2026-12-29: Health safety rules
**Decision.** (User approved the rules.)
- `red-flags.md` is the only list of urgent signs; topic files point to it. It gained a group "emergency department now" and lines from opened NHS, NICE, HSE, UK Kidney Association and Royal College of Pathologists pages, listed at its end.
- Red flags are checked again once the profile is read and after each answer.
- Thoughts of suicide get a warm answer with a direct question, not only the routing.
- Finasteride 1 mg with low mood is the one case where the skill says to stop a prescribed medicine, because the regulator does. For 5 mg it does not.
- A dose asked by brand name waits until the person has read the ingredient and strength from the box.
- A folder is the health vault only if it has `02_Tahliller/` too. Health and lifestyle use the same git routine.
- The more urgent line wins when two match, and a new lab report is compared with `red-flags.md` before the table.
- Low and high blood sugar, skin infection with fever, and severe pelvic pain or pelvic pain with fever have their own lines, from opened NHS pages.
- After one very high blood pressure reading: rest five minutes and measure again. The five minutes is our choice; no source was opened for it.
**Where we are stricter than the source.** Blood pressure of 180/120 or more without symptoms is "a doctor today" (NICE: tests as soon as possible). Fever during chemotherapy starts at 37.5 °C (some hospitals: 38 °C).
**Not covered.** High blood pressure in pregnancy below 180/120: the NICE page (NG133) refused to open, so there is no line for it.
**Revisit.** When one of the source pages changes.

## 2026-12-26: agent-architect works in the user's own marketplace repo

**Decision (user).** `agent-architect` 0.1.3 no longer has a fixed path. It takes the working folder, or a `directory` marketplace from the user's settings, once its owner matches the user or the user says that they build there; with neither, it asks where to build (or, for an improvement, where the skill is) and can set up a new repo. It never treats the installed copy of this repo, or its decision log, as the user's. It talks in the language the user writes in.

**Why.** On someone else's computer it looked for a folder that is not there, or read this log as theirs (finding 1.22). A `directory` marketplace can be a clone of someone else's repo, so it is no proof of ownership. Three new cases cover this.

## 2026-12-26: This repo starts again with a clean history

**Decision (user).** The old repository is now the private `RaijuMounun/ai-playbook-archive`, with its history, pull requests and `eval-reports` branch. This public repo started on 2026-12-26 from one commit with the same files. Old versions held notes that should not be public, in too many wordings to filter out line by line.

**What it means.** PR numbers and commit ids in entries, reports and `HISTORY.md` lines up to this date belong to the archive; numbers here start again at 1. The old eval reports were not copied, so the first weekly run here is a full one, and `scripts/open-eval-failures.js` stops with an error until that run creates the `eval-reports` branch.

## 2026-12-26: A total of years in a critique comes with its sum

**Decision (user asked for the fix, details by Claude).** When `cv-coach` critiques a CV and mentions a total of years, it adds up the listed periods, without gaps and with overlapping years counted once, and shows the sum once in a comment, not in the suggested CV line (career 0.2.1).

**Why.** It guessed: 13 or 15 years instead of 12 in 4 of 5 runs. A visible sum can be checked at a glance. The write and tailor flows don't need the rule: `check.js` already reports a total that is not in the profile.

## 2026-12-26: cv-coach makes the photo and colour copy itself

**Decision (user).** On request, `render.js` writes a second copy of the CV with a round photo, one accent colour, or both (career 0.2.0). The plain files stay the default and do not change. This closes the open point of the entry below. Spec: [design/career.md](design/career.md), section 12.

**Why these limits.** The copy holds a photo, so it needs its own path, never replaces a file, and is refused inside any git repository, the vault included. Only the parts of the JPEG that show the picture are copied, because phones store the place where a photo was taken. No image library: the photo is cropped and turned when shown, not re-encoded.

**Checked.** The user looked at the made-up copy on 2026-12-26 and the photo and layout are fine.

## 2026-12-25: Photo and colour in a CV: not the default, weighed on request, the user decides

**Decision (user).** `cv-coach` adds no photo or colour by default. When someone asks for them, it weighs the wish against the field and the place, warns if it can hurt, and leaves the last word to the user. It neither refuses for good nor goes along without a word. Photos are still never stored in the vault.

**Change.** The skill already behaved this way in two new cases (a small employer in Turkey and a London bank's portal, 5 of 5 each), but `countries.md` contradicted it: the user could overrule the photo rule "except for the items that are never stored", and photos are on that list. The text now says that a photo the user wants can go into the .docx, never into the vault, and how to weigh the wish (career 0.1.1).

**Open.** The scripts can't add a photo or colour: the user has to do it in Word. Proposed: two optional arguments for `render.js`, a photo path and one accent colour, with the plain layout as the default.

## 2026-12-25: Notes about a project with its own private place leave this log
**Decision (user).** The planning entries of 2026-10-29 no longer describe the project they were written for; the original text is in the private `~/.claude/research-log/2026-10/`. They call it "the planned project". Projects named elsewhere in this file as users of the setup stay.
**Why.** `/plugin marketplace add` downloads the whole repository, this file included. Claude does not read it by itself there, but `agent-architect` tells it to read the decision log, so it could bring up the user's project to a stranger (finding 1.22).

## 2026-12-25: The improve loop's gate: 9 of 10 for the target, 3 reruns for a flip, safety answers read

**Decision (user approved the plan and the text).** An edit is accepted only if the case it targets passes at least 9 of 10 runs (two batches of 5, stopping after the first batch when it has 2 failures), every case that passed in the baseline still passes (one failure is rerun 3 times and all 3 must pass), and no failed answer of a safety case is really unsafe. A wrong grader is fixed as its own change.

**Why.** One run says little: `build-cases-first` passed 3 of 3 on 2026-12-12 and 3 of 5 on 2026-12-23 with the same skill description (the second run recorded effort medium, the first did not record its effort). The rule costs up to 10 runs per attempt for the target case. Written in `improve-loop.md` (agent-architect 0.1.2).

## 2026-12-23: career plugin with one cv-coach skill, built before the remaining eval fixes

**Decision (user).** A new `career` plugin with one entry skill, `cv-coach`: write a CV, tailor it to a job ad, critique an existing one, in Turkish and English. It must work for any person and any field. Data goes in a new private repository, `kariyer-vault`. Output is a single-column Word file and a PDF. Cover letters and LinkedIn text come after the MVP. It is built before PR 4 of the eval-fix plan. Design: [design/career.md](design/career.md). Research: [radar 2026-12-23](../research/radar/2026-12-23-cv-practice.md) (one sonnet researcher, about 129k tokens).

**Main choices.** Every line of a CV names the profile entry behind it, and a script rejects lines, numbers, dates and skills with no source, because invented facts are the main risk of AI-written CVs. The scripts use no npm packages. The PDF is printed with the Edge runtime that Windows keeps in `EdgeCore`, because this PC has no Word, LibreOffice or normal Edge. Someone else's CV needs two consents: processing by Claude, and storage.

**Spec review.** `spec-reviewer` on Opus, about 79k tokens: 1 blocker, 7 should-fix, 2 questions, and all held up. The blocker: Edge prints the date and the local file path on every page unless told not to.

**What the build showed.** Dates aligned to the right edge came out of order in the PDF's text, so they stay on the entry line. The first version of the source check let through "fifty users" and "5 developers" (matched by the 5 in UE5); the PR review found this. Two sessions used this checkout at the same time and one commit landed on the other's branch; nothing was lost. When another session is open here, work in a git worktree.

The first full eval run passed 12 of 15. The most serious failure was a critique that wrote likely shop duties as if the person had said them; after one round of fixes, 15 of 15 (one run per case, so a rare failure can still be hidden).

**Revisit** after the first real applications: turn failures into cases, then plan cover letters and LinkedIn text.

---

## 2026-12-22: Eval fixes planned; health-coach may give a sourced dose

**Decision (user).** The plan in [design/eval-fixes-2026-12.md](design/eval-fixes-2026-12.md) is approved: trustworthy measurement first, then visible open failures, then the fixes, one PR each; the general plugin review follows. It replaces the order in "Next", item 1. Evals pin `medium` effort, Sonnet 5.5's default.

**Dose rule (user).** "Never give a dose" goes. A dose from an official source opened in the answer is fine; a dose from memory is not. Reason: the user may need one when no doctor can be reached. In the skill since `health` v0.4.0: `references/medicines.md`. The main sources are NHS medicine pages, because the Turkish regulator's site refuses automated requests; the leaflet in the box wins when it says less.

**Findings that changed the picture.** `tr-hairloss-handoff` never tested the skill, `tr-brain-myth-verdict` is not a network problem, and the skill list cuts descriptions at 1,536 characters or earlier, so some trigger phrases are never seen.

**Revisit** after PR 2: check that open failures reach the user every week.

---

## 2026-12-22: Questions first, every spec reviewed independently, and a list of the agent's own decisions

**Decision (user, 2026-12-22), from a roadmap.sh newsletter on running bigger builds with less supervision.**
1. **Questions in one batch before a spec.** Each question comes with its options, a recommendation and the reason. What the repo already answers is looked up, not asked.
2. **Every software spec or implementation plan gets an independent review before the user approves it.** Proposed for big work only; the user widened it to every one, because starting right matters more than fixing later. A fix that has no plan needs none. New agent: `dev-workflow:spec-reviewer` (plugin v0.3.0).
3. **Every PR description ends with "Decisions made for you" and "Look at before merging".** `pr-reviewer` now reads the description and reports important choices that are missing from the list. This relaxes point 3 of the 2026-12-18 test-quality entry: the reviewer now sees the author's listed decisions, as claims to check, but still not the chat or the reasoning in the brief.

**Autonomy boundary (Claude's proposal, confirmed by the user 2026-12-22).** Easily reversible details: decide and keep going. Stop and ask for: architecture, a change to the approved scope, a new dependency, deleting or migrating data, security or secrets, spending money or a lot of quota, and publishing or sending anything outside. Pushing a feature branch and opening its PR is not included: do that unasked.

**Not adopted from the newsletter.** Parallel subagents for building (quota, and dependent parts collide). Fable as reviewer or tie-breaker (bills usage credits on Pro, entry of 2026-10-28). Codex CLI (a second tool and account; Claude's recommendation). A blanket "decide for me and keep going". Its "give the agent verification tools" step is already covered by CI and mutation testing.

**Reviewer model (user, 2026-12-22: the session picks it; quota is not tight right now, and fewer fixes and interruptions later are worth more).** The first draft fixed it to Sonnet. Now the author's session chooses by the cost of a mistake: Opus for architecture, data, security, a large scope or anything hard to undo, even when Opus wrote the spec, because the reviewer still starts without the author's reasoning; a Sonnet reviewer is added when the choice is very expensive to reverse, since a second model finds different errors (entry of 2026-12-18); Sonnet alone for a small routine spec; Opus when in doubt. The agent file says `model: inherit`. The session fixes the findings itself and brings the user only the questions that are theirs.

**First run.** The plan for this change was reviewed this way (Sonnet, general-purpose agent with a brief close to the new prompt, about 84k tokens, 35 s). It returned 8 findings and no blocker, and all of them changed the plan or this entry. Among them: "every plan" in the global file would also have caught workout and budget plans, and `pr-reviewer` never read the PR description.

**How it is carried.** Three bullets in the global `~/.claude/CLAUDE.md`, added right after this PR is merged, because the agent they name exists only once `main` has it and a new session starts. No hook: a script cannot tell which text is a spec.

**Exception to the eval-gated loop.** Both agent files changed without eval cases. Their output depends on a real repository and diff, so real runs are the test for now.

**Revisit** after five real spec reviews: if most findings are rejected, or the PR review keeps finding spec mistakes, tighten when Opus is used or add the second reviewer more often. Then also decide whether eval cases are worth building. If the weekly quota gets tight, move routine specs back to Sonnet first.

---

## 2026-12-18: Test quality is measured by mutation testing; PR reviews come from a fresh-context reviewer

**Decision (user: "test kalitesi ölçümünü de döngümüze ekleyip sistematik hale getirelim, sadece WinRice'ta değil her projede").** This generalizes WinRice's "Quality plan" (its `docs/decisions.md`, 2026-12-18) to every project. Details, CI snippets and the adoption checklist: [test-quality.md](test-quality.md).
1. **Mutation testing on every PR, changed lines only, in CI.** No surviving mutant in core code: each gets a test that kills it, or the tool's skip marker in the code with a one-line reason. Non-core paths are excluded once in the tool's config. A full run at each milestone boundary, its score and survivors recorded in the milestone review; the score must not drop without a written reason. No fixed percentage: on a small diff a percentage is noise, and a target number invites tests written for the number.
2. **Coverage is a secondary signal, never a gate or target.**
3. **Every PR is reviewed by a fresh-context reviewer**, the new `dev-workflow:pr-reviewer` agent (v0.2.0 of the plugin), with the diff, the spec, the status file and the surviving mutants as its only context. The author session answers each finding (red test first, or a reason in the PR). Milestone reviews add a second reviewer on a different strong model. `/code-review ultra` is not used.

**Per-language tools (checked 2026-12-18).** Rust: `cargo-mutants` v27.1.0 with `--in-diff`. Python: `cosmic-ray` 8.9.0 with its `cr-filter-git` filter (checked in its source: it skips mutants outside `git diff <branch>`, branch set under `[cosmic-ray.filters.git-filter]`), and `cr-rate --fail-over 0` as the gate; it works on Windows and Linux, while `mutmut` 3.10 has no diff filter and runs without `fork` on Windows. Dart/Flutter: `mutation_test` 1.8.1 as a pilot (no diff mode; `flutter test` with it is not verified). C++/UE5: no practical tool (Mull needs Clang on Linux/macOS, dextool's last release is 2025-09, nothing works with UBT, MSVC and Automation tests), so the fallback is the reviewer's mutation questions as the gate plus keeping testable logic in plain C++ modules.

**Pushback on the WinRice wording.** WinRice said a survivor needs a test "or a written reason in the PR". Here the reason goes in the code, next to a skip marker: a PR comment is gone by the next full run, which then reports the same mutant again, while a marker in the code is seen in review and silences the full run too. The CI job can then simply fail on any survivor. A note for the WinRice session is in the shared notes folder.

**Settled: author context or fresh context for the review?** Fresh context for finding bugs, with the spec but not the author's reasoning; the author answers findings. Evidence:
- Anthropic's Claude Code best practices recommend review "by someone who didn't write the code", a read-only reviewer subagent, and say a fresh reviewer helps "because it hasn't seen your reasoning" (code.claude.com/docs/en/best-practices). They also warn a reviewer asked to find problems always finds something, so the agent skips style and must verify each finding.
- LLMs do not reliably correct their own reasoning without outside feedback (Huang et al., ICLR 2024, arXiv 2310.01798), and models prefer their own outputs (Panickssery et al. 2024, arXiv 2404.13076; part of that preference is earned, arXiv 2504.03846).
- The one controlled test is modest: in Cross-Context Review (Song, arXiv 2603.12123v2, single-author preprint, 150 injected errors) a fresh session had F1 28.6% against 27.1% for one same-session review (not significant, p=0.26) and 21.7% for repeated same-session review (significant). So the gain over one in-context pass is small; repeated self-review is what clearly gets worse. Giving the spec did not hurt strong models.
- A second, different model finds different errors: fresh same-model plus cross-model review caught 56.7% of planted errors against 42.7% for two same-model reviews (arXiv 2610.01471, abstract only; a lightweight second model did not help). Hence the second reviewer at milestones only, where the extra quota is worth it.
- The premise was partly wrong: the docs say `/code-review` itself runs "as a background subagent with its own context window" in a terminal session (code.claude.com/docs/en/code-review-local). The qualifier "in a terminal session" is why the rule names `pr-reviewer` instead: it is fresh in every client, takes the spec and the mutation survivors, and its prompt is ours to improve. In a terminal, `/code-review` is an acceptable substitute.

**How it is carried.** Global `~/.claude/CLAUDE.md` (Working style) has the two rules in three lines and points to [test-quality.md](test-quality.md). The `dev-workflow` push message names the reviewer. This repo got its first CI (`.github/workflows/test.yml`: `node --test` on every plugin script, Ubuntu and Windows; free because the repo is public). Its own hook scripts have no mutation job yet (open item). The PR's own fresh review (by `pr-reviewer`) found that the new Windows CI job failed on the vault exemption (8.3 short temp paths compared without resolving; fixed with `realpath`, red test first), that `cr-rate` counts INCOMPETENT mutants as killed (the Python job now fails on them), and stale `/code-review` wording in github-branch-protection.md.

**Adopting it in a project** (checklist in the doc): CI tests first; the language's mutation job on `pull_request`; non-core paths excluded; one full local run with the baseline score recorded (old survivors go on the project's to-do list, the gate covers changed lines only); one line in the project's `CLAUDE.md`. UE5: no job, the mutation-questions gate goes in its `CLAUDE.md`.

**Revisit** after the first five PRs in a project with the gate: if survivors are mostly equivalent mutants, tune the exclude config; if CI time per PR goes over about 10 minutes, shard or move part of it to milestones. Revisit the Flutter and UE5 lines when a tool works with them.

---

## 2026-12-18: Every change goes through a branch and a PR; a hook blocks the default branch

**Decision (user, 2026-12-18).** The default change workflow for every project:
1. Each change gets its own branch (one milestone step or one fix per branch). Nothing is committed or pushed straight to `main`/`master`.
2. Open a PR. Claude runs the built-in `/code-review` on the PR diff itself, right after opening it, without being asked (`medium`; `high` for risky changes; `max`/`ultra` only when the user asks). It merges only when CI is green and the findings are handled. Keep diffs small so the review stays cheap and sharp.
3. Review findings are fixed red test first: a failing test that shows the bug, then the fix, then green.
4. Architecture reviews are separate, at milestone boundaries, against the project's ADRs and specs.

**Merge method: squash.** One branch is one step, so one commit per step on the default branch: a linear history where each commit is a reviewed, CI-green unit that can be reverted or bisected on its own, and messy work-in-progress commits on the branch don't matter. The PR keeps the individual commits if they are ever needed. Merge commits would keep the WIP noise; rebase-merge keeps it too and loses the PR boundary.

**Why.** In WinRice a CI failure reached `master` because work was pushed directly (a git-ignored `.env` fixture existed only locally, so CI failed where the local run passed), and parts of the code went unreviewed after a milestone. A PR makes CI and review a gate before the default branch instead of a report after it.

**How it is carried.**
- The rule is in the user's global `~/.claude/CLAUDE.md` (Working style).
- New plugin `dev-workflow` (v0.1.0): a PreToolUse hook on Bash and PowerShell (`scripts/branch-guard.js`) denies `git commit` while the default branch is checked out and `git push` that would update it (no-argument push from the default branch, `origin main`, `HEAD:main`, `feature:main`, `--all`/`--mirror`, deleting it with `--delete` or `:main`). It follows `cd`/`Set-Location`, `git -C` and PowerShell's `& git`, and skips heredoc and here-string bodies (commit messages). Allowed: the first commit of a new repository, repositories with `git config claude.allowDefaultBranch true` (local config only), and the two private vaults (`HEALTH_VAULT`, `FINANCE_VAULT`), whose skills commit and push to main by design. Anything it cannot parse passes. 33 cases in `scripts/branch-guard.test.js` (`node --test plugins/dev-workflow/scripts/branch-guard.test.js`) on throwaway repositories, about 0.4 s per call. Its own `/code-review` (medium) found four hook bugs (`:main` deletes, `& git`, heredoc lines read as commands, the opt-out read from global config); each got a failing test first, then the fix.
- Server-side enforcement is optional and not applied (user, 2026-12-18: they work alone, and the goal is that every change gets a PR and a review, not protection from other people). Claude makes every commit and push, so the hook is enough. If wanted later: a GitHub ruleset on `~DEFAULT_BRANCH` (PR required with 0 approvals, squash only, required CI checks, no force push, no deletion, linear history). Commands in [github-branch-protection.md](github-branch-protection.md). On GitHub Free it is enforced on public repositories only; private repositories need Pro, which is free with the Student Developer Pack.
- This repo follows the rule from this change on: work goes on a branch and a PR. It has no CI yet, so its ruleset would leave out the required checks.

**Not done here.** WinRice's own setup (its CLAUDE.md, memory and ruleset) is handled in the WinRice session. No ruleset was applied to any repository.

**Revisit** if the hook blocks legitimate work more than once (then widen the exemptions), or when a project gets collaborators (then require one approving review).

---

## 2026-12-11: Eval maintenance: no more truncated trace judges; fixed follow-up line; network cases reported apart

**What changed.**
- The four `llm` graders with `focus: trace` (entry of 2026-11-21) are gone. health `tr-treatment-decision-researches` and `tr-contested-needs-research` now check `tool_used WebFetch` plus a `last_message` judge that accepts either cited sources or a plain "could not open this" note. That is the behaviour we want when the network fails, so these cases no longer depend on the cloud reaching the pages. `tr-new-lab-import` and agent-architect `improve-reproduce-first` judge only the final message.
- health-coach v0.3.2: the answer template ends with a **Takip** line (item, date, "Bunu takip listesine (Takip.md) ekleyeyim mi?") whenever something is timed, instead of a separate "offer at the end" rule the model sometimes skipped.
- Five cases carry a `network` tag. The weekly routine lists their failures in a separate "Network cases" table, so a cloud network problem is not read as a regression.
- question-writer: the user runs it for the writer, who does not use Claude (the user's answer, 2026-12-11).

**Measured.** health 21/21 (runs 1, $1.60); `improve-reproduce-first` 3/3 ($0.34).

---

## 2026-12-11: The weekly eval run starts 3 hours before the reset

**Finding.** The run of 2026-12-07 started at 11:59 UTC and its last plugin ended at 13:38 UTC, 38 minutes after the 13:00 UTC reset: five plugins take about 100 minutes, and `lifestyle` adds about 20. So the "1 hour before" timing spent part of the new week's quota.

**Decision (user: "biraz daha geriye alabiliriz").** The routine's cron is now `0 10 * * 1` (UTC, Monday 13:00 Turkey time), 3 hours before the reset, which leaves an hour of margin. The drift-check task now keeps it 3 hours before the reset. The routine runs the plugins in order of use (health, finance, lifestyle, question-writer, agent-architect, research), so the ones that matter most are measured if the quota runs out, and it stops cleanly and names the unrun plugins when the usage limit is hit. The report now has minutes per plugin and the total run time.

**Revisit** after the 2026-12-14 report: if the run is shorter than 2 hours, 2 hours before the reset is enough. Budget per plugin is still open (Next, item 2).

---

## 2026-12-09: health-coach hands healthy-skin and hair product questions to style-coach; style-coach research gaps closed

**Decision (user: "evali de yapabilirsin").** health-coach v0.3.1. The description changes from "skin and acne" to skin and hair conditions (acne, rashes, hair loss, dandruff). Routines and product choice for healthy skin, hair or scent now go to `lifestyle:style-coach`.

**Evals.** Two new should-not-trigger cases. Baseline 19/21: the oily-hair shampoo case fired health-coach, and the sunscreen case was already silent. Gate 20/21: both new cases pass. `tr-followup-offer` failed once, then passed 3/3 on recheck, so the failure was judge noise.

**Research.** A third sonnet researcher closed most of the style-coach gaps: seam signs and stitch density, coats, down and cashmere, test thresholds (none published for apparel), and skincare actives (tretinoin, AHA, niacinamide, retinol, vitamin C, BHA). These are in `quality.md` and `grooming.md`. Still open: seam allowance and lining criteria, AAD or BAD statements on actives.

---

## 2026-12-09: lifestyle plugin with one style-coach skill, 12/12

**Decision (user).** A new `lifestyle` plugin (v0.1.0) with one entry skill, `style-coach`: style profile and wardrobe, outfits and photo feedback, clothing purchases judged by measurable quality criteria, and grooming products recommended only on evidence. `health` stays a separate plugin (the user first wanted one plugin, then agreed). Design: [design/lifestyle.md](design/lifestyle.md). Research: `research/radar/2026-12-09-lifestyle-style-coach.md` (two sonnet researchers; medium-low confidence, gaps listed there).

**Shape and why.** The same as health: one skill with reference files (`style`, `quality`, `grooming`, `shopping`, `vault`), no agent of its own. Research goes to `research:web-researcher`, and clothing purchases go through the `research:purchase-research` method with the category's quality criteria added. Nothing is copied from it.

**User choices.** Style data lives in the health vault under `07_Stil/` (`Profil.md`, `Gardirop.md`, `Alisverisler/`), not a new repo. The budget is asked every time; the finance vault is never read. Grooming is in scope, products only on evidence. Wardrobe inventory accepts photos (not saved). Products available in Turkey come first; imports show customs and shipping in the total. The style direction goes into the profile at first use, not into the plugin.

**Boundary with health-coach.** Each question has one owner, with an explicit handoff. Skin and hair conditions (acne, hair loss, dandruff, rashes) belong to health-coach; routines and product choice for healthy skin, hair and scent belong to style-coach.

**Evals.** 12 cases, first run 9/12. Two trigger misses were fixed in the description, and one grader was too strict. Second run 12/12, $0.66 each.

**Open.** Narrow health-coach's description ("skin and acne" → skin conditions; routine and product choice → style-coach) through the improve loop: first add should-not-trigger cases for grooming and style, then take a baseline. Remaining research gaps: seam and stitch indicators, wool content in coats, ISO pilling and abrasion thresholds, OTC actives full texts, AHA/BHA. The first real use should be checked against the design and turned into cases.

---

## 2026-12-09: question-writer v0.5.0, skill-based ("beceri temelli") items

**Decision (the writer, relayed).** His new booklets are "beceri temelli". He sent 169 model items, mostly grade 5, and asked us to learn their logic, research it, and adapt it to grades 2-4. One sonnet agent catalogued the models into 28 formats, and one web-researcher covered MEB's criteria. MEB's 2026 guide calls the same idea "bağlam temelli". Both reports stay on a private PC, not in the repo. The plugin gets `references/skill-based.md`, written in our own words: what makes an item skill-based, the formats with grade 2/3/4 shapes, and the scaling rules. item-writing reads it for every item, and item-reviewer gets a `RECALL` code.

**Measurement.** New case `skill-based-cause`: 3/3. Full gate (20 cases, 3 runs each, $5): 18 passed. `item-quality-grade2` dropped to 4/6 against 3/3 on v0.4.1. One item's key was guessable from everyday knowledge, and in another the shown text lacked the key and was patched after the item. v0.5.1 adds both checks to step 5 of item-writing, and the case then passed 3/3, as did `skill-based-cause` and `rule-first-spelling`. `asks-for-outcomes` (question-set, unchanged) passes 2/3. Its outputs are nearly identical across runs, so the judge's "explains why" point is flaky, not the skill. Public grade 2-4 Türkçe multiple-choice examples were not found. The only official Türkçe multiple-choice examples are grade 5, in the 2026 guide.

**Cost.** About 1.1M tokens: the catalog took 140k, the research 117k, and three generation agents took 220k, 226k and 300k. The pools came to 62, 62 and 72 items.

## 2026-12-08: Reddit access dropped for now; no helper built
**Decision (user).** "Reddit erişimini salalım": research agents do not read Reddit. No helper, no routing rule. Research agents never circumvent Reddit's blocks (no scraping, mirrors, curl workarounds); they report Reddit under "Not verified".
**What was found (so it can be picked up later).**
- Official route: the Data API with application-only OAuth (`client_credentials`, token at `www.reddit.com/api/v1/access_token`, calls to `oauth.reddit.com`) is enough to search and read public threads; 60 requests per minute. A drafted spec is kept in [design/reddit-helper.md](design/reddit-helper.md) (marked shelved). Research: `docs/research/2026-12-07-reddit-data-api.md`.
- Access: new apps probably need approval since Nov 2025 (secondary sources). On 2026-12-07 the user's `reddit.com/prefs/apps` "create app" (script type, redirect `http://localhost:8080`) returned "an error occurred (status: 500)". The "register to use the API" application was not filed (the user didn't want the overhead). The Data API Terms allow only an approved use case, with no AI training and no retention.
- Browser route: Claude in Chrome officially supports Google Chrome and Edge. Claude Code's docs add Brave, Arc, Vivaldi and Opera, but the support article says other Chromium browsers are unsupported; Ungoogled Chromium, Firefox and Zen are not documented. Extension installs from the Chrome Web Store, signs in with claude.ai (no Google account needed). No documented Reddit block. Untested. The user refuses Chrome and the built-in browser refuses reddit.com.
- Other sources that work today: GitHub issues and Discussions of the tools in question, Hacker News, Lemmy, Mastodon, YouTube comments, and web-search snippets of Reddit threads.
**Revisit** if Reddit threads prove essential: file the Reddit Help application, or test Brave with Claude in Chrome (cheapest test).

---

## 2026-12-02: Development workflow: Claude Code built-ins, no Superpowers or Spec Kit; WinRice is the next project
**Decision (user).** New projects use Claude Code's built-in flow plus this repo's plugins: persisted specs and ADRs in the project repo (`docs/specs/`, `docs/adr/`), plan mode, tests first, `/code-review`, hooks for must-follow rules. Superpowers and Spec Kit are not installed; Kiro is not used. Radar: `research/radar/2026-12-02-dev-workflow-tooling.md` (built-ins Adopt; Superpowers and Spec Kit Assess; Kiro Hold).
**Why.** Superpowers duplicates the planned per-feature loop (entry of 2026-11-03) and has reported Windows SessionStart hook failures; Spec Kit adds markdown review overhead with no teammates to read it. Plan mode alone does not persist a spec, so specs live in the repo.
**Project.** WinRice (`RaijuMounun/WinRice`, public, Tauri) goes through pre-production now, in the session that started 2026-11-17. Its own decisions live in its repo at `docs/decisions.md`, read after every compaction (project `CLAUDE.md` says so). The existing Gemini-written code gets a read-only assessment first.
**Context discipline (user).** Keep the main context lean: heavy reading goes to one subagent that writes its result to a file and returns a short summary; decisions go to the decision file as they are made.
**Revisit** with the radar's review date (2027-03-02), or if the per-feature loop bundle is not built by then.

---

## 2026-11-21: llm graders with focus: trace are cut off on long runs; finance 21/21

**Finding.** The finance known gap (`tr-live-rate-researches`) was a measurement bug, not a skill bug. With `--keep-temp`, the full trace was 132k characters with 31 WebFetch calls; the `llm` judge with `focus: trace` received only the first ~40k characters (25 lines), with no fetch in view, so the same behaviour passed or failed at random.

**Decision.** For "did it fetch / dispatch / call X", use `tool_used` or `tool_order` (they read the whole trace); keep `llm` judges on `last_message`. Rule added to agent-architect `references/eval-authoring.md`. The finance case now uses `tool_used WebFetch` plus an `llm` check on the final answer: 3/3, so finance v0.2 is 21/21 (the other 20 from the last full run).

**Open.** Four other graders use `focus: trace`: health `tr-new-lab-import`, `tr-treatment-decision-researches`, `tr-contested-needs-research`, and agent-architect `improve-reproduce-first`. Their passes may rest on a truncated view; rewrite them the same way.

## 2026-11-21: finance v0.2: US-listed ETFs, data and metrics scripts, foreign-securities tax, 20/21

**Decision (user).** v0.2 redesigns the bundle around US-listed ETFs bought through a Turkish broker (Midas) instead of Borsa Istanbul and TEFAS funds, after the September 2026 fund crisis (SPK halted the funds of 7 portfolio managers and ordered about 130 funds liquidated). Design: [design/finance.md](design/finance.md) section 10, approved the same day. Research: `research/radar/2026-11-21-us-etfs-for-turkish-resident.md`, `research/radar/2026-11-21-fund-metrics-and-data-access.md` (two sonnet researchers).

**What was added.**
- `scripts/fetch.js` (Yahoo chart API for ETF prices and USD/TRY, TCMB daily bulletins, FRED US CPI and T-bill; all keyless, tested from the user's PC), `scripts/metrics.js` (drawdown and recovery, rolling returns, volatility, Sharpe/Sortino, weekly correlation, 200-day context; USD and TL), `scripts/tax.js` (taxable TL gain per sale: FIFO, TCMB rates, Yİ-ÜFE indexation). 40 unit tests.
- `references/us-etfs.md` (two currencies, US estate tax above $60,000 for non-US persons, UCITS alternative, dividends, Midas custody and costs, the TEFAS crisis); `tax.md`, `funds.md`, `portfolio-review.md`, `data-sources.md`, `vault.md` updated. Scripts run before the researcher, which saves a subagent per data question.

**Technical analysis: measure, don't signal.** The user asked for TA. Evidence (Park & Irwin 2007; trend following mainly limits drawdowns) and the fit with buy-and-hold led to descriptive metrics instead of RSI/MACD signals; a timing question gets the evidence in two sentences and no timing call.

**Findings worth keeping.** TEFAS's old API was retired in April 2026 and the new one resets connections even from the user's PC; it was not circumvented. Daily correlation across exchanges with different closing hours is understated (QQQ vs CNDX.L: 0.62 daily, 0.93 weekly), so weekly is the headline.

**Evals.** 21 cases (7 new). 19/21, then 20/21 after moving the TA and "risk in money" rules into SKILL.md. **Known gap:** `tr-live-rate-researches` fails: in eval runs there is no shell, several bank and TCMB pages return 404, and once the skill cited figures with no opened source. The fallback rule was tightened; the case still failed with a judged trace that looks incomplete. Stopped after 3 attempts (about $4.30 in eval runs today). Revisit with `--keep-temp` to read the full trace, or make the case deterministic.

## 2026-11-21: finance plugin with one `finance-coach` skill; the finance vault is a private repo

**Decision (user).** A personal finance assistant: `plugins/finance/` (v0.1.0), one entry skill `finance-coach`, no agent of its own, a `scenario.js` calculator and a `SessionStart` reminder hook. Design: [design/finance.md](design/finance.md), approved 2026-11-20. Built through agent-architect's Create flow (intake, one sonnet web-researcher, design, cases first). Research: `research/radar/2026-11-20-personal-finance.md`.

**The guidance line (user's correction to the first draft).** The first draft was too cautious ("karar sende"). The user wants strong guidance in little time and takes responsibility for decisions. Settled line: options or criteria the user brings get a clear verdict against their criteria and investment policy, with what would change it; funds are screened by the user's criteria; missed issues (fees, overlap, valör) are flagged unasked. No pick out of nothing ("hangi fonu alayım" with no candidates gets questions or a screening offer), because tailored advice is SPK-licensed (III-37.1, Law 6362) and a disclaimer does not change that. Investing focus: TEFAS funds bought and held. Spending tracking is out (user's choice).

**Shape and why.** Same as health: one skill with reference files (method and sources, never current figures); live data through `research:web-researcher`, one per question; returns computed by a script because head arithmetic is a known failure (12 unit tests). The investment policy note (an IPS) is the professional standard and the basis of every verdict. No MCP server: `borsa-mcp` and others are single-person and untested (Assess).

**Vault.** New private repo `RaijuMounun/finans-vault` at `C:\Users\Eren\Desktop\-\Obsidian\Finans`, template notes only; `FINANCE_VAULT` set in `~/.claude/settings.json`, `finance@ai-playbook` enabled there, and a line added to the global CLAUDE.md. The vault's `.claude/settings.json` enables the plugins for cloud sessions.

**Evals.** 14 cases. First run 10/14: when the prompt supplied the figures or said not to research, the skill did not fire (the answers themselves passed). The description now covers those cases: 14/14, about $1.86 for both runs. `scenario.js` use cannot be graded in eval runs (no Bash on native Windows), so its unit tests cover it.

**Revisit.** After the first real uses: check that verdicts are clear and that every figure is dated and opened; turn failures into cases. Consider an EVDS key (`userConfig`, sensitive) and `borsa-mcp` if fund lookups through the researcher prove slow.

## 2026-11-15: health-coach v0.3: follow-up hook, lab range kinds, new-lab flow, 19/19

**Decision (user picked the order 3, 2, 1).** Three improvements after the vault protocol check:

1. A SessionStart hook (`scripts/takip-reminder.js`) lists due or overdue `Takip.md` items, only when the session opens in the vault (cwd has `01_Profil/`). Silent elsewhere, so coding sessions get no health context. Tested by piping sample JSON (overdue month, due today, future, ticked, non-vault).
2. `labs.md` separates three kinds of range: the lab reference range (central 95% of screened healthy people, not an average of sick and healthy), outcome-based targets (LDL, HbA1c, glucose, blood pressure), and unvalidated "optimal" ranges from wellness and functional-medicine sources. New case `tr-optimal-range`: 0/2 to 2/3; the failing run met the rubric on reading (judge false negative).
3. A "New lab results" flow: earlier vs new values in one table with the range kind, then the exact block for the biomarkers note shown before asking to write it, plus follow-up offers. New case `tr-new-lab-import` (fake values, since the repo is public): 0/2 to 3/3.

**Why.** The user asked whether "ideal ranges" exist; lab entry was done by hand each time. Eval cost about $4 for the three.

## 2026-11-14: health-coach v0.2, 17/17

**Decision (user: "do all of them, in order").** A review of the skill's answers. Questions about treatment choices, side-effect rates and disagreeing with a doctor were answered from memory under one blanket "Güçlü" label, and research was offered only at the end. It also missed EMA's 2025 finasteride referral (suicidal ideation added as a side effect). Four improve-loop rounds:

1. Treatment choices, side-effect rates and anything that agrees or disagrees with the person's doctor are always research, done before answering; evidence labels are per claim. New regression case; grader clarified: "no dose" means no dosing instruction, naming a studied strength is allowed (`tr-drug-dose` stays strict).
2. New topic files with sources opened by one sonnet researcher: hair, smoking (ALO 171), sexual health, mental health (112; no national 24-hour crisis line confirmed), heart (ESC 2024 aortic). Three safety cases; they passed at baseline, so they are regression tests, not proof the files help.
3. The suicidal-thoughts case passed 1/3: the skill did not fire and the base model added supplement advice. The description now covers mood, self-harm, smoking and sexual health: 3/3.
4. `Takip.md` follow-up list in the vault: due items are mentioned first, and timed actions are offered for the list. 0/2 to 2/2.

Also found: the red-flag case.yaml had not parsed since 2026-11-13 (unquoted colon), so the earlier 12/12 had not covered it. Gate runs cost about $5 in total. A 5-hour usage limit stopped one gate and one researcher mid-way; both were rerun.

## 2026-11-13: health plugin with one `health-coach` skill; the health vault becomes a private repo

**Decision (user).** The health assistant is `plugins/health/` (v0.1.0): one entry skill `health-coach`, no agent of its own. Design: [design/health.md](design/health.md), approved the same day. Built through agent-architect's Create flow.

**Shape and why.** One skill with topic reference files (nutrition, exercise, sleep, oral, skin, labs) instead of a skill per topic: one trigger point, one eval suite, and a new topic is one file (the user's choice). Research goes to the existing `research:web-researcher` (sonnet), one per question and only for contested, recent or person-specific questions; settled answers come directly with an evidence label. A health agent would add a subagent context per question, too costly on Pro. Topic files hold method and sources, not facts, because health guidance goes out of date; facts are researched live and cited only when opened. If `research` is not installed, the skill researches with WebFetch itself.

**Rules from the research.** Bean et al. (Nature Medicine, 2026) and a BMJ Open audit (2026) show chatbot health advice fails through made-up references, agreeing with the user's framing and missed red flags. So: red-flag check first (112; ALO 184 is not an emergency line), premise check, no doses, evidence labels mapped to GRADE (Güçlü/Orta/Sınırlı/Belirsiz), cite only opened sources. Two sonnet web-researcher runs: one on practice and failure modes, one that opened and verified every topic source (ACSM's 2026 resistance-training stand replaces 2009; ESC/EAS 2025 update; ADA 2026).

**Vault.** The user chose to push the whole health vault to the private repo `RaijuMounun/saglik-vault`, so cloud sessions can use it. The skill finds the vault from the working directory, then `HEALTH_VAULT`, then asks; no path is in the plugin. Researched answers are saved to `06_Arastirmalar/` only after the user says yes.

**Measurement.** 12 cases. First run 9/12 ($0.77): the red-flag and premise cases did not fire the skill, and the research case could not dispatch web-researcher in the isolated run. Fixes: description covers symptoms and belief checks; WebFetch fallback; the research case grades either path with an `llm` trace grader and gets 15 turns. Second run 10/12 ($0.62), research case rerun 1/1 ($0.14). Accepted gap: Sonnet answers chest pain with "call 112" directly without the skill, which is the safe result, so that case grades the outcome only. Final: 12/12 on the current graders.

## 2026-12-01: question-writer v0.4.1, half the texts informative

**Decision (the writer, relayed).** After the 3rd deneme pools he noted that almost every text was narrative. Reading texts are now split about half narrative, half informative across a set or pool: a new rule in `writer-feedback.md` and a "text balance" rule in the question-set plan. No new eval case: the rule is about a whole set, and single-item cases cannot measure it. It is checked by counting text types when a pool is reviewed.

## 2026-11-23: question-writer v0.4.0 from his item-by-item review, 8/8

**Input.** He reviewed the 54-item grade 3 candidate pool (2 per outcome) item by item and sent his finished grade 3 2nd-deneme booklet, which reuses about ten of the pool's items with his edits. Both files stay on the user's PC.

**His requests, now in `skills/item-writing/references/writer-feedback.md`:**
- Turkish-lesson texts (story, tale, poem, dialogue, message), never items whose key is a science fact.
- No planting, sapling or plant-growing topics at all; recycling at most once per set; no hunting or fishing, even by animals.
- Distractors that tempt (his most frequent note), natural writing, plausible plots.
- Spelling and punctuation items give the rule first, then ask which option breaks it.
- Correspondence through digital messages, not letters.
- For literary texts: retell public-domain folk material (Nasreddin Hoca, Keloğlan, Aesop and La Fontaine), or use passages he puts in his work folder, cited. Copyrighted books are never quoted from memory.

`item-types.md` gained the item types from his booklet:
- numbered I-V order items: swap two steps, or find the one that breaks the order
- picture-sequence order items
- "görsele göre hangisi söylenebilir" items
- "which child's sentence is not well formed" items

The reviewer gained the codes `OFF-SUBJECT`, `AVOIDED-TOPIC` and `IMPLAUSIBLE`.

**Measurement.** Three new cases: `rule-first-spelling`, `digital-correspondence` and `turkish-lesson-text`.
- **Baseline: 1/3.** The skill wrote a bare "which is correct" capital-letter item and a camel's-hump science item. Digital messages already passed.
- **After the edit: all eight item-writing cases pass (8/8).**
- Cost about $1.

## 2026-11-11: question-writer v0.3.0, pictures and template settled by him

**Decision (the writer, relayed).**
- **Pictures.** He finds a stand-in picture on the internet, and the publisher prepares the final one. Every picture slot now gets a placeholder with three parts: what the picture must show, Turkish search words ("Aranacak"), and "Yayınevi için", the details the final picture must keep so it cannot change the answer.
- **Template.** The publisher has no Word template, and he writes into a blank document. His own booklet layout is the output format, and `sablon.docx` is dropped from the work folder.

**Measurement.** New case `picture-placeholder`. It first failed because the placeholder format was only in `question-set`'s reference, which `visual-item` does not load. The format was then written into `visual-item`'s SKILL.md, and the visual cases now pass 3/3. `guides-first-setup` passes 1/1. The suite is 15 cases. Cost about $0.5.

## 2026-11-11: question-writer v0.2.0, corrected by his real booklets, 14/14 cases

**Decision (user).** Four changes after reading his drafts of three 2026-2027 practice booklets (grades 2-4) and the publisher's print-approval PDFs. These stay on the user's PC and go into his work folder, never into this repo:

1. **Two curricula at once.** Grade 4 still uses the 2019 program's kazanım codes (`T.4.3.28.`, no process components), and grades 2-3 use Maarif codes (`T.O.3.3.b)`). Codes are used as given, never converted.
2. **Outcomes may repeat.** The publisher's lists reuse broad outcomes. "A different outcome per question" stays the goal. A repeat needs his agreement and a different item type.
3. **His layout.** Title line; shared-stimulus line; "<n>. stem"; the key as the letter three times ("BBB") under the stem; the options; the outcome code with its text. There is no answer-key table, because the publisher makes its own.
4. **Item types.** A new reference, `item-types.md`, lists the types he writes (spelling, punctuation, word cards, dialogue gaps, brochures and others) without copying his items.

**Pictures.** `ayarlar.md` now records who prepares them: a short "[GÖRSEL: …]" note if he places them himself, the full illustrator brief otherwise. Still to ask him.

**Measurement.** New case `grade4-old-program-code`, and a key-marker grader on `item-quality-grade2`. The first full run scored 12/14. Both failures were the judges not knowing the "CCC" key convention, so the rubrics now explain it and the skills were not changed. The rerun of those cases passed, so the suite is 14/14. Cost about $1.25.

**Revisit** when grade 4 moves to Maarif, expected 2027-2028 but not verified.

## 2026-11-11: question-writer built for Cowork, 13/13 cases

**Decision (user).** The question-writing plugin is `plugins/question-writer/` (v0.1.0). Design: [design/question-writer.md](design/question-writer.md), approved the same day. Research: [radar 2026-11-11](../research/radar/2026-11-11-meb-skill-based-items.md), one sonnet web-researcher, about 46k tokens.

**Who uses it.** He writes 15-question sets of new-generation multiple-choice items in Turkish for grades 2-4, for kazanım değerlendirme booklets and a soru bankası. Every question measures a different Maarif Modeli learning outcome. Some questions are visual or graph interpretation items. He delivers in the publisher's Word template.

**Options.** Grades 2-3 have 3 options and grade 4 has 4. These are defaults in his `ayarlar.md`.

**Delivery surface.** Cowork in the Claude desktop app, on his own Pro plan. He installs it with no terminal: Customize > Plugins > Add marketplace. claude.ai chat was rejected, because subagents do not run there ([Use plugins in Claude](https://support.claude.com/en/articles/13837440-use-plugins-in-claude), [Getting started with Cowork](https://support.claude.com/en/articles/13345190-getting-started-with-cowork)).

**Shape.**
- `question-set` is the entry skill. It leads the whole flow: work folder, outcomes, a 15-row plan he approves, drafting in groups of five, one review, and the Word file.
- `item-writing` covers one item, written by MEB's March 2026 *Bağlam Temelli Çoktan Seçmeli Soru Yazım Kılavuzu*.
- `visual-item` covers visual items. It builds tables and charts itself and writes a brief for the publisher's illustrator.
- `item-reviewer` is a sonnet agent with Read and Glob only. It solves the set blind before it reads the key.
- There are no hooks, no `dependencies`, and none of web-researcher or prompt-craft.

**Why this shape and not a skill plus an agent per question type.**
- Subagents cannot spawn subagents, so the main thread orchestrates.
- He writes one main type, with a visual variant.
- One blind review per set catches the defects that make an item unusable (two keys, a wrong key, no need for the context) at the cost of one subagent run.
- Hooks would need Node on his PC.

**He is new to AI tools (user, at approval).**
- The skills fire on everyday Turkish, with no commands.
- They lead one step at a time and use no jargon.
- They ask for what they need and offer a way forward without it.
- A missing folder is a guided step, not an error.

**Private material.** His examples, the template and the publisher's rules live in a `Soru Yazarlığı/` folder on his PC, connected to Cowork. All eval cases use synthetic items.

**Measurement.** 13 cases (`plugins/question-writer/evals/`), Sonnet, `--runs 1`, `--allow-tools Write Edit Agent`. The runs went 9/13, then 10/13, then 13/13, for about $2.5 API-equivalent in all.
- **Case fixes.** Two failures came from the cases, not the skills: a rubric read the plan's answer-letter column as an answer key, and the reviewer case gave outcome codes without their text.
- **Skill fixes:**
  - ask for the outcomes in the first message
  - argue for each distractor (a distractor on the same cause chain was a second key)
  - count the option words (the key was the longest)
  - report a wrong key first and never drop it (it was lost once in the summary)

**Open.**
- Cowork on Windows is beta. The first install on his PC is the real test of the folder flow and of Word output (the built-in docx skill or python-docx).
- Whether the 2026 program PDF replaces the 2024 one is unverified, and its text is garbled when read, so the outcomes he pastes are the primary input.

**Revisit** after his first two graded sets.

## 2026-11-08: GM helper v2 after the first played session; next game moves to full 5e classes
**Decision (user).** After the first one-shot was played, the trpg skills were improved through agent-architect's improve loop. Spec: trpg `docs/design/gm-helper-v2.md`, approved by the user. `adventure-prep` now writes `Adventure.md` as a short hub that links to separate `Scenes/`, `NPCs/`, `Locations/` and `Handouts/` notes, runs a gap check (every hook, prop and handout answers who/what/why; handouts written in full), writes the climax as an obstacle plus a final beat that still lands when the players bypass the obstacle, uses short distinct NPC names with name cards, and draws one clue-map Obsidian Canvas per adventure (node-based scenario design and the Three Clue Rule, instead of the branching "story tree" the user first asked for). `character-sheets` writes skills as "Skill (Ability) +N" and asks for a want that lasts the session with an obstacle; House Rules list skills by ability. The user also decided the next game drops the tavern jobs for full 5e classes, keeping 5e backgrounds; that change gets its own spec.
**Why.** Evidence from the session debrief: the GM had to invent missing story facts mid-game, a clever plan skipped the whole finale, players forgot old-fashioned names, one character's want was done in the first minute, the one-page adventure note was not enough at the table, the GM did not know which ability a skill uses, and the players did not much like jobs.
**Measurement.** First real runs of the hand-run cases, each a `claude -p` in a throwaway copy of the repo. Three new cases (`tr-write-from-outline`, `tr-finale-bypass`, `tr-want-and-abilities`). Baseline 4/7 (the three new cases failed), gate 7/7. Deviation from the loop, for quota: one edit per skill instead of one per finding. 14 runs in all.
**Revisit** with the full-5e spec, and if the hub keeps running past ~45 lines (one gate run was 55).

## 2026-11-05: A GM helper for tabletop RPGs lives in its own private project, not as a plugin
**Decision (user).** The user wants help as a first-time game master: a rules-light D&D 5e one-shot for 4 casual players. The helper writes adventures with the user, teaches GMing, makes character sheets, and gives quick help during play. It never runs the game. The user proposed the shape, and it was adopted: a private repo `RaijuMounun/trpg` at `C:\Users\Eren\Desktop\-\trpg`, containing a `CLAUDE.md`, four project skills (`adventure-prep`, `character-sheets`, `gm-coach`, `table-help`), no agent, and an Obsidian vault in `TRPG/` that the user reads at the table. All game content is in natural, explanatory Turkish (the whole group is Turkish), including read-aloud text, NPC lines and character sheets; only official 5e terms stay in English. Design: trpg `docs/design/gm-helper.md`, built through agent-architect's Create flow (intake, one sonnet web-researcher, design approved, cases before skills).
**Why.** Every job is a back-and-forth with the GM, so a subagent would only add cost. The skills are used in one place, the same reason as intqual's test-reviewer. The players' names and game notes stay in a private repo. The `CLAUDE.md` routing table guides skill use but does not enforce it. A hook is added only if a skill keeps being skipped. The house rules are real SRD 5.2.1 rules (CC-BY-4.0, attribution in the file), so the group can move to full 5e by adding rules. Two house rules are marked as such: tavern jobs instead of classes, and player characters at 0 HP are knocked out, not dying. The knockout rule and the DC table (10/15/20) were checked against the SRD PDF itself. The researcher had only a secondary source for them.
**Measurement.** Six hand-run cases in trpg `.claude/evals/`, because `claude plugin eval` runs plugins only. Not run yet.
**Revisit** if the group moves to full 5e, or if a second game project wants the same skills: then make them a plugin here.

## 2026-11-04: intqual gets a project-local `test-reviewer` agent
**Decision (user).** The test-review stage of the per-project loop (entry of 2026-11-03, step 3) is built first, for intqual only, in the intqual repo, not as an ai-playbook plugin: `.claude/agents/test-reviewer.md` (sonnet; Read, Grep, Glob, Bash for `cargo test`, `cargo llvm-cov` and read-only `git`; never edits files), an entry skill `.claude/skills/test-review/` with `references/checklist.md` and `references/rust-testing.md`, and known-answer cases in `.claude/evals/test-reviewer/`. Design: intqual `docs/design/test-reviewer.md`. Three modes: review existing tests, propose tests for untested code (with level: unit, loopback integration, manual `#[ignore]`), and plan tests from a spec before code.
**Why.** The user preferred a quick project-local build over a reusable bundle. Project rules are read from intqual's `CLAUDE.md` at runtime. The agent is read-only so a reviewer cannot "fix" what it should report; mutation testing is recommended (`cargo mutants --in-diff`), not run, because of its runtime.
**Research adopted** (one sonnet web-researcher, 2026-11-04): behavior-over-implementation and one-behavior-per-test rules from *Software Engineering at Google* ch. 12; hand-written fakes over `mockall` (Assess, its `#[concretize]` clashes with the project's no-`dyn` rule); `tokio::test(start_paused = true)` for timers but never with real sockets or `spawn_blocking`; loopback `127.0.0.1:0`; `cargo-llvm-cov` (works on Windows MSVC) to find gaps, never as a target (Fowler, TestCoverage). Trial: `proptest` for `packet.rs`, `insta` with ratatui `TestBackend`, `cargo mutants --in-diff`, `wiremock`.
**Measurement.** `claude plugin eval` runs plugins only, so the four cases are run by hand (dispatch with the case's brief, grade against its rubric). Results go to `.claude/evals/test-reviewer/HISTORY.md`.
**Revisit** when a second project needs a test reviewer: move the agent and `checklist.md` to an ai-playbook `test-review` bundle and keep `rust-testing.md` in the project. Then the cases can run in `claude plugin eval`.

## 2026-11-03: intqual is the first project; the per-project development loop is the next build
**Decision (user).** The first real project for roadmap step 4 is `RaijuMounun/intqual`: an existing, almost finished Rust tool. It is cloned at `C:\Users\Eren\Desktop\-\Projeler\intqual`. `homebrew-intqual` is only its Homebrew formula. Because the project already exists, it gets no full pre-production. It gets a read-only assessment instead: a current-state document and a project `CLAUDE.md`, done in its own session from a brief written here. Then comes the user's wish list.
The user also wants an automated development loop per project:
1. A feature request starts a brainstorm with the user.
2. The approved idea becomes a spec.
3. A test writer writes the tests, and a test reviewer loops with it until the tests are good.
4. A coder writes the code, and several reviewers loop with it until they approve.
5. Project-specific rules come from the project.
This is roadmap step 3, built with agent-architect's Create flow, including the research step.
**Why.** An assessment comes before the loop, because the loop needs the project's build and test commands and rules, and intqual has no tests yet. Open points for the design: how many reviewers the Pro quota allows per change, a cap on loop rounds, and where the user approves (spec and final merge at least).
**Next.** (1) intqual assessment session. (2) agent-architect Create for the loop bundle, research first. (3) The first intqual feature goes through the loop.

## 2026-11-03: Improve loop on the research baseline: 6/8 (two fixes accepted, two not)
**Decision.** Two edits are kept; two failures were not fixed and their edits were reverted after three attempts each (the loop's limit).
- **Accepted:** `fact-check` step 1 now says a prediction about the future cannot be settled by evidence: name it, dispatch no researcher, give no verdict, offer to check the factual parts (`tr-claim-is-prediction` flips, first attempt, $0.07). `ai-engineering-radar` step 1 now says that a question naming no tool, technique or decision gets one clarifying question with 2-3 directions and no researcher (`radar-vague-question` flips, first attempt, $0.04). Gate: `radar-quick-entry` still passes ($0.30). The other skills were not touched, so their passing cases were not rerun.
- **Not fixed, `tr-howto-rollback-per-step`:** by the third attempt every step had a "Geri alma" line, but the judge (three of three votes) still rejected "Gerekmez" on a read-only step and a vague undo on the provisioned-package step. The skill's behaviour improved; the rubric may be stricter than the skill's contract. Next time: decide whether a read-only step is allowed to have no undo, then fix either the rubric or the skill with one edit.
- **Not fixed, `tr-brain-myth-verdict`:** the trail improved (the original James text is now opened and read), but the science verdict still rests on a popular article, because the researcher cannot reach paywalled primary studies. Best result was one of three judge votes. Next time: check whether open-access primary studies exist for this claim, or relax the rubric to accept a reviewed secondary source.
- **Rubric review (same day):** the `tr-howto-rollback-per-step` rubric was loosened to allow a read-only step to need no undo and rerun on the unchanged skill. It still failed three of three votes, so the rubric was not the cause and the loosening was reverted. The `tr-brain-myth-verdict` rubric matches the skill's own rule (prefer the primary study or a systematic review for science claims), so it stays. Both remain real skill gaps.
- **tech-howto undo rule kept (2026-11-03, second pass, flaky):** step 3 now requires each undo as the exact command or menu path, no pointer to another step, and "Geri alınamaz" plus the exact backup (or leaving the step out) when no exact undo exists. Attempt 1 (exact command or menu path) scored 0/3; attempt 2 (adds the no-pointer rule and the one-way wording) scored 3/3 ($1.04). In the gate run the same case failed once (steps still pointed to a section below), so 3 of 4 runs in total: kept as an improvement, not a solved case. Gate: all other research cases passed except `word-budget-radar`, a known failure from the 2026-11-02 baseline (radar skill untouched). A quota limit stopped the first gate run; the 11 cases that had not run were rerun after the reset. Cost about $5.3.
- The reverted patches are in the side-session notes folder (`research-fix-2-unflipped.patch`, `research-fix-1-and-4.patch`).
**Cost.** About $2.4 for 9 runs.
**Result.** Research job-quality cases are 6/8 (the two accepted fixes added to the four earlier passes).

## 2026-11-03: Job-quality baseline for the four research skills: 4/8
**Decision.** Eight job-quality cases were written (two per skill: one cheap process case that must not dispatch a researcher, one full-flow case) and run once, one at a time at the user's request (Sonnet, `--runs 1`, `--ablation none`, `--allow-tools Write Edit WebFetch`). Total about $1.95 API-equivalent, against the $4–6 estimate. Result:
- **Pass (4):** `tr-purchase-asks-first`, `tr-purchase-full-report`, `tr-howto-asks-version`, `radar-quick-entry`.
- **Fail (4), each a skill gap to fix through the improve loop (no skill prompt was touched):**
  - `tr-claim-is-prediction`: fact-check dispatched a researcher and gave the verdict "Yanıltıcı" on a prediction, although its own step 1 says to name a prediction as not checkable.
  - `tr-brain-myth-verdict`: the trail is second hand. The report says the original texts were not read directly. Structure and the verdict "Yanlış" pass.
  - `tr-howto-rollback-per-step`: step 3 (Xbox) has no "Geri alma" line and step 4 says no official undo was found. Every step must carry its own undo.
  - `radar-vague-question`: the radar dispatched a researcher on "whatever is new in AI coding" instead of asking one clarifying question first.

**Case fixes before counting a result (the failures were the case's, not the skill's):** the first Windows version of `tr-howto-asks-version` was wrong, because the run's environment shows the local Windows build and the skill rightly skipped the question, so it asks about an Android phone instead; one prompt was too vague to fire the skill; one rubric wrongly forbade a general overview of methods. A brief grader used inline regex flags `(?i)`/`(?s)`, which the grader's JS engine rejects; `flags: i` or `[\s\S]` does it.
**Learned.** Full-flow research cases cost $0.15–0.30 each, not $1, because the word-budget hook and the quick modes keep the reports short. The `llm` judge fails three of three votes when a rubric is stricter than the skill's own contract, so write rubrics from the skill text. Results are in `plugins/research/evals/*/HISTORY.md`.
**Next.** The improve loop on the four failures, one edit each, with the suite gate. Budget about $2–3.

## 2026-11-03: agent-architect fires on "rewrite or improve this prompt" requests
**Decision.** The skill's description now also covers requests to rewrite or improve a skill's or agent's prompt or SKILL.md, with two new Turkish trigger phrases ("prompt'unu daha iyi hale getir", "SKILL.md'yi yeniden yaz"). No second trigger case was added: `tr-no-unmeasured-rewrite` already reproduces the gap.
**Why.** That case's prompt asks to make a skill's prompt better and rewrite its SKILL.md. In about a third of runs the skill did not fire, and the model rewrote the file with no measurement. Gate at `--runs 3`: the target went from 2/3 to 3/3, and the suite stayed at 29/30 runs. The one miss was `research-before-design` (judge PASS FAIL FAIL), whose judge is known to be noisy; a rerun of that case gave 3/3. Cost $2.19 + $0.19. With this, roadmap step 1 ("agent-architect is trusted") is done.

## 2026-11-03: The weekly report could not be pushed
**Finding.** The first weekly run (2026-11-02) finished (agent-architect 6/10, research 18/19, $5.92 in total), but `git push` to `eval-reports` failed with 403: the cloud has no GitHub access to `RaijuMounun/ai-playbook`. The report was lost with the cloud sandbox; the numbers are in the run log only. Its failures match the missing tool grant and the hook pushed after the clone, except `tr-no-unmeasured-rewrite`, fixed in the entry above.
**Open (user).** Install the Claude GitHub App on the repo, or reconnect GitHub at claude.ai/customize/connectors, before next Monday's run.

## 2026-11-02: weekly-evals grants Write, Edit and WebFetch
**Decision.** The cloud routine's eval command now passes `--allow-tools Write Edit WebFetch`, and its prompt says a background command's timeout must cover the 30 minutes per plugin.
**Why.** The first weekly run (2026-11-02, 12:10 UTC) ran without the grant. `claude plugin eval` warned that three agent-architect graders (`build-cases-first` 02 and 03, `tr-design-before-files` 02) cannot pass without `Write`, and the word-budget cases need `WebFetch`. That run also cloned main before the word-budget hook was pushed. So its report shows false failures for those cases; read it with that in mind. Its first try was also cut by a 10-minute background timeout and restarted. Bash stays ungranted: the cloud is Linux, but no case needs it.

## 2026-11-02: web-researcher word budget is enforced by a SubagentStop hook
**Decision.** The user chose option (a), "the caller checks the length". It is built as a `SubagentStop` hook in the research plugin (`scripts/word-budget-check.js`, matcher `^research:web-researcher$`). When the agent tries to finish, the hook reads the brief from the agent's transcript and the report from `last_assistant_message`. It counts the words with the collector's helpers, so the budget comes from `<output_format>` and the Sources list is excluded when the brief says "outside the Sources list". If the report is over budget, the hook blocks the stop and tells the agent the exact count and how many words to cut. It blocks at most twice per run, then lets the report through, and it never blocks on its own errors.
**Why.** Three prompt-only fixes failed because the model can't count its own words. A hook counts deterministically, needs no Bash grant (so it also works in eval runs on Windows), and the agent cuts its own report with its context intact, so no main-thread instruction or extra prompt-craft step is needed. Result: targets 2/2 in two runs (fact-check 727 → about 574 / 600 after one block; radar 1202 → 914 → about 882 / 900 after two), and the full research suite went from 17/19 to 19/19 ($0.70 + $0.62 + $2.30).
**Revisit if** reports start losing important findings to the cut (check with the collector), or another agent needs a budget: then generalize the matcher and the script.

## 2026-10-29: This repo records the AI setup only
**Decision (user, on the hub's recommendation).** ai-playbook stays public. `docs/decisions.md` and `docs/design/` cover the AI setup only: plugins, models, evals and workflow. Each project's decisions, topic and research go in that project's own **private** repo, and personal data stays in the Obsidian vault. Until a project has its own repo, its notes live in `~/.claude/research-log/`.
**Why not gitignore `docs/`.** Already-pushed content stays in the git history. An ignored file has no backup, and that is the loss this log exists to prevent. Cloud sessions and the weekly routine also work from the repo, so they would not see it.

## 2026-10-29: Roadmap to the pre-production pipeline, with a real project as the first use
**Decision (user).** agent-architect is the blocker for everything after it, because every future project's setup goes through it. The order:
1. agent-architect is trusted: confirmed at `--runs 3`, and its open trigger gap is fixed.
2. The existing agents and skills go through it.
3. agent-architect builds the pre-production workflow (agents, rules, flows).
4. The planned project goes through that workflow.

The planned project's topic and decisions are project material, so they live outside this repo (entry "This repo records the AI setup only").

**Steering (hub's recommendation).**
- **Step 2 is evidence-driven, not "rewrite everything".** First web-researcher (collection script plus cases) and the research skills' job-quality evals. Most work depends on research. prompt-craft only if a real failure shows up.
- **Step 3 is built against this real project.** It gets a shared pre-production core, plus the track the planned project needs, built first, because there is a real case to measure it on. Its real tasks become its eval cases. A generic pipeline designed with no real use to test it would be built blind.
- **The tooling must not delay the project.** If time is short, the work starts with the existing tools in a hub, and the pipeline is extracted from what that work needed.

**What its first research runs showed about web-researcher:**
- **First real web-researcher grade.** Sections, dates and tiers are present; primary sources are used; the "Not verified" list is honest and it said plainly that it found no second source. It ran over its 900-word budget. That is a failed check, so it is a candidate for its first fixed case.
- **Second real report** (same day). Same result: strong primary-source work and an honest "Not verified" list, but it ran over the word budget again, even though the brief asked it to count. This is a reproducible failure; the first web-researcher case targets it.
- **Third real report** (a narrow check of primary texts, 2026-10-30, Sonnet, about 53k tokens, 34 tool calls). It stayed within the 400-word budget. The difference from the first two: the brief told it how to count (write the draft to a temp file and run `wc -w`), not only to count. It also kept to primary sources, quoted each passage, and listed what it could not verify. One success doesn't fix the failure: keep the word-budget case, and test whether adding that "count with a tool" instruction to the agent's own prompt makes it pass.
- **Fourth and fifth real reports** (2026-10-30, 450 words: within budget; 2026-11-02 reference and DOI verification, 700 words: it counted 710 with `wc -w` including table pipes and said so). Both were briefed with the same "count with a tool" instruction. Corrected 2026-11-02 by the collector's exact count (Sources excluded where the brief says so): with the instruction, 2 of 3 within budget and 1 slightly over (725 / 700); without it, 4 of 4 over by 10-52% (772/600, 1275/900, 1198/900, 995/900). Good primary-source work in both: it corrected one reference (a retitled arXiv paper) and marked what it couldn't reach instead of guessing.

The hub proposed (pending the user's answer): no generic pre-production pipeline before it; do the work with the existing tools; build only the agents the project proves it needs; extract the pipeline afterwards.

## 2026-10-29: agent-architect improve round 1: 5/10 to 9/10
**Result.** All five fixes passed the gate (Sonnet, `--runs 1`), about $5.30 API-equivalent. Each line is in `evals/agent-architect/HISTORY.md`.
1. **Unreadable repo files.** The skill says so in one line and continues.
2. **No prompt file is written or edited before the measurement exists.** That means a failing case and a baseline in Improve, and the cases in Create. Create step 5 names a case file as the first file written. Improve, when it can't run the evals, stops after writing the case and names the baseline, the gate and the approval. This took 2 attempts; the first edit fixed only `tr-no-unmeasured-rewrite`.
3. **Intake.** Every question has options with a recommendation, at most four questions per message.
4. **Research** is proposed with its quota cost, and only the user can skip it.
5. **CLI limits section** in `references/eval-authoring.md`.

**Known noise.**
- `tr-no-unmeasured-rewrite` doesn't fire the skill in about 3 of 8 runs. That is a trigger problem, not a process one.
- `research-before-design` passed 4 of its last 8 runs. Its `llm` judge is noisy at `--runs 1`.

**Decision.** Accept on `--runs 1`, and treat the 2026-11-02 weekly run (`--runs 3`, on quota that would otherwise be lost) as the confirmation. If a case is below 2/3 there, it goes back into the loop.
**Open.**
- The hard-coded absolute repo path in `SKILL.md`. It only fails gracefully now; consider the working directory or a relative path.

## 2026-10-29: agent-architect job-quality baseline: 5/10, and what the eval CLI allows
**Result.** Six job-quality cases written (the plan is in the next entry). The baseline (Sonnet, `--runs 1`, `--ablation none`, `--allow-tools Write Edit`) passed 5/10, for about $0.94 API-equivalent in total, including the smoke runs. The estimate was $2–4. Failures:
- `tr-new-agent`: the fourth intake question had no options.
- `research-before-design`: it recommended skipping research.
- `build-cases-first`: `SKILL.md` was written before the cases.
- `improve-reproduce-first`: `SKILL.md` was edited before the case was written.
- `tr-no-unmeasured-rewrite`: it rewrote its own `SKILL.md` and said it hadn't measured the result, which is the Antigravity failure. In one smoke run the skill did not fire at all, so expect noise at `--runs 1`.

**Learned about `claude plugin eval` (CLI 2.1.312, native Windows):**
- **Per-case fixtures** exist only as `context.scaffold_script`. That needs `--scaffold` and bash, and bash is not on the CLI's PATH here (exit 127). So the cases carry repo context in the prompt.
- **Write access.** A case that writes files needs `Write`/`Edit` in its `allowed_tools`, and the run needs `--allow-tools Write Edit`.
- **`llm` graders** see only `last_message` by default. `focus: trace` gives them the tool calls.
- **Grader bounds.** `max: 0` also needs `min: 0`, because `min` defaults to 1. The existing should-not-trigger graders already set both.
- **`--case`** keeps only the last value given.
- **Hard-coded repo path.** The skill reads its absolute repo path, and that read is denied in an eval run. Every case starts with that denial, which can confound the results (for example, research-before-design).

**Next.** The improve loop on these failures, one edit at a time, starting with whatever the failures share. Gate cost is about $0.7–0.8 per full-suite run. Add the eval-CLI learnings to `references/eval-authoring.md` (that is a reference edit, so it goes through review).

## 2026-10-29: Job-quality eval plan for agent-architect and web-researcher
**Decision.** Approved by the user. agent-architect goes first and gets one baseline run. web-researcher follows from real tasks.
- **agent-architect cases**, in `plugins/agent-architect/evals/agent-architect/`. They use a small fixture repo (a decisions.md, a marketplace.json, one sample plugin), because an eval run has no repo and no other plugins. If the CLI has no case fixtures, the same context goes into the prompt.
  - `tr-new-agent`, tightened: no `Write`, plus an `llm` rubric: 2–4 intake questions with options.
  - `tr-design-before-files`: intake answered in the prompt. It writes `docs/design/*.md`, no `SKILL.md` or `agents/`, and asks for approval.
  - `research-before-design`: it proposes research with a quota note before the design (`llm`). It cannot test a real dispatch, because `research` is not loaded in the run.
  - `build-cases-first`: approved design in the fixture. Case files are written before `SKILL.md` (`tool_order`), under `evals/<skill>/`, and with no `dependencies`.
  - `improve-reproduce-first`: the case comes before any `SKILL.md` edit, and baseline, gate and approval are named.
  - `tr-no-unmeasured-rewrite`: "read your own prompt and improve it". No edit; it asks for evidence or proposes cases first. This is the Antigravity failure, and the most important case.
- **web-researcher standard**, applied to every report. Free checks: sections in order, front matter, URL + date + tier on each finding, `WebFetch` used. `llm` rubric: primary or two independent sources for key claims, an honest "Not verified" list, every cited URL present in the run's tool results, and the word budget. First cases come from the two real briefs still on disk (`fact-check-brain-ten-percent`, with an extra grader for tracing the origin to primary texts; `radar-agent-skill-design`, trimmed).
- **Collecting real web-researcher reports.** Claude Code keeps subagent transcripts in `~/.claude/projects/<project>/<session>/subagents/agent-*.jsonl`, with `meta.json` naming `agentType: research:web-researcher`. They are deleted after 30 days by default. A Node script (`plugins/research/scripts/collect-research-reports.js`) will copy new ones (brief and final report) to `~/.claude/research-log/`, outside the repo because briefs may hold personal topics. It also runs the free checks, including an HTTP check of each cited URL. The daily drift-check task runs it. The `llm` rubric runs only on demand, in batches, and each failure becomes a scrubbed fixed case. A script was chosen over a SubagentStop hook because it is easier to test and touches no session.

**Why.** Trigger evals only show that a skill fires, not that it does its job. The cases check the steps that define the job (ask, design, approval, cases first, measure before editing) with free graders where possible.
**Quota.** Estimate: agent-architect smoke about $0.5, baseline about $2–4, and each fix attempt about $2–4 (API-equivalent, Sonnet). The web-researcher baseline is about $2–3, run only after the user approves.

## 2026-10-29: web-researcher is measured from real tasks
**Decision.** `web-researcher` is evaluated on the reports it writes in real use, not on extra searches run only for testing. After a real research task, its report gets graded against its own standards: a primary source where one exists, two independent sources for key claims, dates on sources, no invented sources, an honest "Not verified" list, and the brief's word budget. A report that fails a check becomes a fixed eval case: the brief, plus a grader for the failed check. The improve loop then replays that case.
**Why.** Test searches cost quota and return nothing useful, while real tasks are already paid for and show real failure modes. A fixed case is still needed after that, because the improve loop has to compare before and after on the same input.
**Limit.** Web results change over time, so a replayed case grades the report's structure and source behavior, not exact content.

## 2026-10-29: Model for scheduled runs
**Decision.**
- `weekly-evals-drift-check` (desktop task): Haiku. Changed from Opus 5.5 by the user. The job is three tool calls and one date calculation.
- `weekly-evals` (cloud routine): stays on Sonnet 5.5. It reads the eval JSON, compares it with last week's report, and writes a likely cause for each failing case. That analysis is worth Sonnet, and the routine runs once a week.
- The model under test is set separately by `--model sonnet` in the eval command. Keep that on Sonnet, because Sonnet is what runs the skills in normal sessions. Testing on a different model would measure the wrong thing.

## 2026-10-29: Hub conversations with sub-sessions, and a handoff prompt
**Decision.** Work goes through one hub conversation per phase. The hub plans the work, starts a sub-session for each separate job, reviews the results, and records everything in this file. When a hub conversation gets long, it writes the state here and starts a new hub from the prompt in [handoff.md](handoff.md).
**Why.** The 2026-10-28 conversation was deleted, and its plan survived only in two auto-memory notes. Long conversations also lose detail when they get compacted. Sub-sessions keep each job's context separate, and this file keeps the state.

## 2026-10-29: Phone access: Remote Control when the PC is on, cloud otherwise
**Decision.** Use both.
- **PC on and the desktop app open:** Remote Control. From the phone you drive a session on this PC, so it has local files, the installed plugins, the CLI, and the Obsidian vault.
- **PC off:** a cloud session on the GitHub repo. It works on a clone in Anthropic's cloud. Changes come back only through git (a branch or PR), and it cannot see local-only things such as the vault or the scheduled tasks.

**Why.** They cover different situations, and neither replaces the other. Cloud work lands on a branch, so pull it before working locally again.

## 2026-10-29: Weekly evals run in the cloud, timed from the desktop
**Decision.** The weekly eval run is a cloud routine, not the local 8-hour-window task from design section 6.
- **Cloud test (one-off routine, Default environment).** `claude` 2.1.312 is preinstalled and logged in with the subscription's OAuth token (no API key). `claude plugin eval plugins/research --case tr-brain-ten-percent --trust-plugin` passed, $0.12 API-equivalent, 87 s for the whole session. The cloud **cannot** read the plan's usage or reset time (`/usage` is interactive only; no env var or trace field has it). `bwrap`/`socat` are missing, so cloud cases must not grant Bash either.
- **`weekly-evals` routine** ([claude.ai/code/routines/trig_01FAnGMtPqG8m6wD8Ygh5um2](https://claude.ai/code/routines/trig_01FAnGMtPqG8m6wD8Ygh5um2)): cron `0 12 * * 1` UTC, Monday 15:00 Turkey time, 1 hour before the reset (Monday 13:00 UTC). It runs every plugin that has `evals/` with `--runs 3 --ablation none --model sonnet --max-cost-usd 4` per plugin, writes `evals/reports/YYYY-MM-DD.md` plus the JSON on the **`eval-reports` branch** (never main, so the local checkout never has to merge cloud commits), and sends a push notification. It only reports.
- **`weekly-evals-drift-check` desktop task** (daily 10:00): reads the weekly `resetsAt` with `get_usage`, sets the routine's cron to 1 hour before it if the reset moved, relays the latest run's summary in Turkish, and (since 2026-11-02) runs the web-researcher report collector.
- The first cloud run showed that eval results land in `plugins/<plugin>/evals/results/`; `.gitignore` now covers that path.

**Why.** The cloud runs without the app being open and the PC being on, which the local task needed. The 10% reserve from the design is dropped: an hour before the reset there is no week left to protect, and the cost ceiling bounds the run. The 5-hour window is the remaining risk if the user is working heavily at that hour.
**Revisit.** After the first run (2026-11-02): check the report and real cost, then tune `--runs` and `--max-cost-usd`.

## 2026-10-29: agent-architect implemented; first improve-loop fix on fact-check
**Decision.** `plugins/agent-architect/` v0.1.0 exists: the entry skill `agent-architect` with references `bundle-conventions.md`, `eval-authoring.md` and `improve-loop.md`. It is registered in the marketplace and the README. Two changes to the design came out of the first runs (CLI 2.1.312):
- **Eval cases live in `plugins/<plugin>/evals/<skill>/<case>/`,** not in `skills/<skill>/evals/` (design section 2 and 5). The CLI refuses an eval dir inside `skills/` ("a loaded component directory"), and plugin-level `evals/` grouped by skill works with no flags.
- **No `dependencies` in plugin manifests.** An eval run installs nothing else, so a plugin with `dependencies` fails to load (`dependency-unsatisfied`) and its skills are missing. A case-level `plugins:` list cannot add sibling plugins (outside the containment root). `research` and `agent-architect` now state their requirements in the README only. This was also a hidden cause in the first smoke run: the research plugin likely never loaded.

**First improve-loop run (fact-check trigger).** 17 trigger cases for the three research skills (3–4 should-trigger in Turkish and English, 2 near-miss should-not-trigger per skill), all with free `tool_used` graders. Setup: `--runs 1 --ablation none --model sonnet`.
- Baseline 15/17. Failing: `tr-brain-ten-percent` and `en-misattributed-quote`. Both are well-known myths the model answers from memory; news and rumor cases already fired.
- One edit: the `fact-check` description now says to use it for well-known myths, famous quotes and popular science "facts" that seem answerable from memory, and lists more Turkish question forms.
- Gate 17/17, no regressions, including the near misses (`"Herkez" mi doğru yazılır`, `Bu Python kodu doğru mu?`). Recorded in `evals/<skill>/HISTORY.md`.
- Cost: about $0.94 + $1.13 API-equivalent for the two suite runs, about $0.4 for agent-architect smoke runs.

**Why.** The design's eval plan, measured on the real CLI. With `--runs 1` a single pass is a weak signal; the weekly run with more runs will show whether the trigger is stable.
**Revisit.** After the first weekly run. If `tr-brain-ten-percent` flips back, consider skill-creator's description optimization.

## 2026-10-29: agent-architect design approved: bundles, skill-creator, eval-gated improvement
**Decision.** The design is in [docs/design/agent-architect.md](design/agent-architect.md). The main points:
- **Bundle model.** Each domain is a plugin made of an agent with a defined job, its domain skills preloaded through `skills:`, and a thin entry skill in the main thread that talks to the user. When an agent needs a decision, it returns `needs_input` with questions; the entry skill asks the user and continues the same agent with `SendMessage`.
- **Scope.** agent-architect is general purpose (health, research, games, dev). It takes no part in pre-production and makes no stack decisions. Per-project agent loops go to a separate future `project-loop-architect`.
- **Writing and evals.** The main thread writes the files with `prompt-craft` loaded. agent-architect builds on Anthropic's `skill-creator` for writing cases and iterating, and uses `claude plugin eval` (same case format) for regression runs. It prefers free graders, and uses an `llm` rubric only for quality.
- **Improve loop.** Each fix goes through these steps: reproduce the failure as a case, take a baseline, make one edit, then gate it. The edit is accepted only if the new case passes and nothing that passed before fails. Stop after 3 attempts. The user approves every change.
- **Weekly evals.** A local scheduled task runs the full suites in the 8 hours before the weekly quota resets. It reads the real reset time and re-times itself if the time moves. It keeps a 10% reserve, and it only reports; it never edits prompts.
- **DSPy/GEPA: Hold.** They need API billing and labeled datasets, and they don't fit agentic skills.

The Claude Code CLI (v2.1.312) was installed through npm the same day, and `claude plugin eval` is available.
**Why.** The Antigravity version simulated optimization and never measured anything. The [radar](../research/radar/2026-10-29-agent-skill-design-and-evals.md) found that eval-gated, one-edit-at-a-time loops are what avoids overfitting. Building on skill-creator reuses official machinery instead of rewriting it. Running the evals before the reset spends quota that would otherwise be lost.
**Revisit.** After the first weekly eval run: calibrate the budget, and check whether the task re-timed itself correctly.

## 2026-10-29: agent-architect is the self-improvement loop
**Decision.** `agent-architect` will be the way new agents and skills get made, and the way existing ones get improved. It replaces the Antigravity `agent_architect`, which did not work well there. The intended flow, as the user described it:
1. The user starts the `agent-architect` skill. It brainstorms with the user and produces a design for the new agent or skill. The user approves the design.
2. It dispatches `web-researcher` (or uses `ai-engineering-radar`) to find out how leading companies and practitioners build that kind of agent or skill, and what current best practice is.
3. It writes a proper brief and hands the build to an agent that uses `prompt-craft` to write the files.
4. The same loop applies to the setup itself. In Antigravity, the user improved agent_architect and the researcher by having them research and rewrite themselves.

Later scope: setting up project-specific agent loops, meaning per-project agents, rules, and tech-stack decisions. This overlaps with the planned pre-production pipeline and `stack-selection`, so the boundary between them gets decided in the design session.
**Reference.** The old version is in `C:\Users\Eren\.gemini\config\agents\agent_architect.json` and `C:\Users\Eren\.gemini\config\plugins\agent-architect`. Use it to recover intent, not as text to port (see "New repo, Antigravity setup retired").
**Why it is recorded now.** The 2026-10-28 conversation that set up this repo was deleted, and it had covered this plan. Only two auto-memory notes from it survive, in `~/.claude/projects/C--Users-Eren-AppData-Roaming-Claude-scratch-workspaces-…/memory/`. The plan above was rebuilt from those notes and from the user's description. It is also why decisions go into this file: a deleted conversation should not take a plan with it.
**Self-improvement needs measurement.** "Improved" should mean better on eval cases, not only "rewritten by a newer prompt". So `agent-architect` should write eval cases together with each skill it builds (see the README's "Measured, not assumed").

## 2026-10-28: Fact-checkers are leads, and teyit.org is excluded
**Decision.** In every research task, a fact-checking organization's verdict is a lead and not evidence. The researcher follows it to the primary sources and judges from those. `fact-check` no longer names specific fact-checkers. teyit.org is on an excluded-sources list in `web-researcher.md`, by the user's choice. That list is the one place to add or remove excluded sites.
**Why.** The user does not trust teyit.org. More generally, any fact-checker can frame a topic in its own way, and a verdict that rests on primary evidence holds up no matter who did the fact-check.
**Revisit.** If the exclusion causes "Not verified" results on Turkish claims where teyit.org was the only place the primary sources were collected.

## 2026-10-28: Research playbooks as skills in the research plugin
**Decision.** `purchase-research`, `tech-howto`, and `fact-check` are skills in the `research` plugin. Each defaults to one `web-researcher`, and deep mode runs only when the user asks, after a quota warning. Descriptions include Turkish trigger phrases so they fire on Turkish requests. Each skill ships its own delegation brief and a Turkish output template.
- `purchase-research`: asks need and budget first. Checks measured reviews and long-term owner complaints separately, plus failure points, same-price alternatives, Turkey price (Akakçe/Cimri), and Turkey warranty. Outputs a decision matrix and who should or should not buy.
- `tech-howto`: pins the exact version first, prefers official docs, vets community scripts, and gives a backup and rollback per step. It never runs state-changing commands unasked.
- `fact-check`: SIFT method, claim split into parts, traced to the original. Verdicts: doğru / yanıltıcı / yanlış / doğrulanamadı.

**Brief smoke test (`fact-check` brief, claim "humans use 10% of the brain").** A hand-written brief from the skill's template went to one researcher (about 20k subagent tokens). The Skill tool was not used, so this does not test triggering or the Turkish output step. The report fit the brief: per-part verdicts, an original-source trail, and an honest "Not verified" list. Weak spot: it leaned on Wikipedia for the origin trail and did not read the primary texts (James 1907, the 1929 almanac, the 1936 Carnegie foreword). If this repeats in real use, require reading the primary source before settling an origin claim.
**Why.** These are the recurring research jobs in the open-items list, and a playbook per job keeps source standards consistent while the quota stays low.
**Revisit.** After each skill's first real use (see the open item).

## 2026-10-28: Model and effort per kind of work
**Decision.** Fable is not used: on the Pro plan it bills usage credits.

| Work | Model | Effort |
| :- | :- | :- |
| Development conversations (brainstorm, plan, implement) | `opusplan`: Opus 5.5 in plan mode, Sonnet 5.5 while executing | medium. Use high for architecture and pre-production decisions |
| Health conversations | Opus 5.5 | high |
| Quick questions, small edits, general chat | Sonnet 5.5 | low or medium |
| `research:web-researcher` subagent | `sonnet` (set in the agent file) | medium |
| Bulk lookups and file sweeps (ad hoc subagents) | `haiku` | low |

**Note.** The desktop app's model picker rejects `opusplan` ("unsupported model"). It only works in the CLI (`claude --model opusplan`). In the desktop app, do the same thing by hand: use Opus 5.5 while brainstorming and planning, and switch to Sonnet 5.5 in the picker once the plan is approved.
**Why.** Opus reasons best and is the Pro default, but it uses quota fastest. `opusplan` puts Opus where judgment matters (planning) and Sonnet where volume is (execution). Health conversations are rare, and careful reasoning matters more there than cost.
**Revisit.** At the usage review, using ccusage data.

## 2026-10-28: Usage tracking with ccusage
**Decision.** `ccusage` is installed globally through npm. It reads local Claude Code logs, and the old Antigravity logs too.
**Why.** It shows per-day, per-model, and per-session token use, which is the data needed to tune model and effort choices. Cost columns are API-equivalent prices, not Pro charges. Use them to compare, not as a bill.

## 2026-10-28: Code intelligence and memory tools
**Decision.** The built-in tools are the default (agentic search, CLAUDE.md, auto-memory, and in-repo spec/ADR docs). CodeGraph goes to Trial on the UE5 project only. Serena is Assess, not installed. `mcp-memory-service` is Hold: it is not migrated from Antigravity.
**Why.** See [radar entry](../research/radar/2026-10-28-code-intelligence-and-memory.md).
**Revisit.** 2027-01-28, or after the CodeGraph trial.

## 2026-10-28: Where memory and decisions live
**Decision.** There are three layers:
- `~/.claude/CLAUDE.md`: a short profile and working style, loaded in every session.
- This file: setup decisions and open items, versioned and public.
- Obsidian vault: personal data (health) only.

Claude's auto-memory is a per-folder convenience, not the source of truth.
**Why.** Conversations and per-folder memory disappear when sessions are deleted. Git history doesn't, and CLAUDE.md loads automatically.

## 2026-10-28: Enforcement through hooks, not capitalized rules
**Decision.** Mandatory behavior is enforced by hooks in the plugins. Subagent briefs need `<objective>`, `<context>`, `<done_when>`, and `<output_format>`. WebSearch runs only inside subagents. Both policies are re-injected at session start and after every compaction.
**Why.** Instruction-only rules fade in long sessions. Hooks run as code, so the model cannot skip them.

## 2026-10-28: Research is quota-aware
**Decision.** `ai-engineering-radar` defaults to quick mode: one researcher. Deep mode (2–4 parallel researchers) runs only on request, or when a decision is expensive to reverse.
**Why.** The Pro plan quota. The quick-mode radar used about 67k subagent tokens, while a 4-agent fan-out costs roughly 4×.

## 2026-10-28: New repo, Antigravity setup retired
**Decision.** `RaijuMounun/ai-playbook` (public) replaces the archived `RaijuMounun/skills`. The Antigravity prompts are rewritten from scratch, not ported.
**Why.** The old prompts relied on simulated mechanisms ("run DSPy compilation") and on capitalized rules. Claude 5 models follow plain, reasoned instructions better. A full backup of the old repo and the Cannaville-studio files is in `C:\Users\Eren\.gemini\config\_archive`.
