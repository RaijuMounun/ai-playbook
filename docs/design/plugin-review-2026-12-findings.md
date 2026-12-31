# General plugin review: findings

Step 2 of [plugin-review-2026-12.md](plugin-review-2026-12.md), a read-only review. Every finding was reported by a fresh-context reviewer and then checked against the files by the main session. "Reproduced" means the behaviour was triggered, not only read.

| Group | Reviewer | Status |
| :- | :- | :- |
| 1. prompt-craft, agent-architect, dev-workflow | Opus | done 2026-12-25, about $1 |
| 2. research | Opus | done 2026-12-25 |
| 3. health | Opus | done 2026-12-25 |
| 4. finance | Opus | done 2026-12-25 |
| 5. lifestyle, question-writer | Sonnet | done 2026-12-25 |
| 6. all plugins together, trigger check | Opus | done 2026-12-25 |

**117 findings: 15 high, 53 medium, 44 low, 5 without a rating** (1.21 came from the review of PR 21, 1.22 from a question of the user, 4.27 to 4.29 from the finance fixes, 2.15 and 2.16 from the web-researcher fix, 5.18 and 5.19 from the question-writer fix). A fixed one has "fixed" in its severity cell. The user decided on 2026-12-25: the high ones first, one at a time and with care, then the others are judged again.

## Proposed order

The user picks. Each line is a group of work, split into one PR per cause as the plan says. High and medium findings come first; a low one is fixed only when its file is open anyway, or when it is a quick correction of a document (order 1).

| Order | What | Findings | Evals (USD) |
| :- | :- | :- | :- |
| 1 | The line from the user's own account leaves the repository; wrong lines in the docs | 4.14, 6.11, 6.12 | 0 |
| 2 | Branch guard | 1.1, 1.2 | 0 |
| 3 | Finance scripts that give a wrong figure | 4.1, 4.2, 4.3 (script), 4.8, 4.9, 4.10 | 0 |
| 4 | Reminder and word budget hooks | 2.2, 6.2, 6.6, 6.7 | 0 |
| 5 | Health safety: red flags, self-harm, finasteride, brand names, and the vault mix-up | 3.1 to 3.8, 3.10, 3.12, 3.14, 6.1, 6.3 | 5 to 10 |
| 6 | Finance: debt first, card taxes, leveraged funds | 4.3 (text), 4.4 to 4.7, 4.12 | 3 to 6 |
| 7 | web-researcher: opened or only seen, together with the primary-study fix | 2.1, 2.3 | 14 to 22 |
| 8 | question-writer: outcome text in the key file | 5.1, 5.2, 5.3 | 2 to 4 |
| 9 | agent-architect and the reviewer agents | 1.3 to 1.11, 1.22 | 2 to 4 |
| 10 | The other medium findings, one plugin at a time | | decided then |

## Trigger check with every plugin loaded

2026-12-25, `claude -p` with the user's real settings in an empty folder, sonnet, effort medium, first step only, 3 runs per question, $1.37. The three old synced copies were loaded.

| Question sits between | Expected | Fired |
| :- | :- | :- |
| Blood thinner and ibuprofen, "doğru mu?" (health, fact-check) | health-coach | 3/3 |
| "Altın hiç kaybettirmez, doğru mu?" with savings (finance, fact-check) | finance-coach | 3/3 |
| Timberland or Dr. Martens (style, purchase) | style-coach | 3/3 |
| Philips or Braun shaver (purchase, style) | purchase-research | 3/3 |
| Shampoo for dandruff (health, style) | health-coach | 3/3 |
| "Yeni bir agent tasarlayalım" (agent-architect, radar) | agent-architect | 3/3 |
| Cold shower and testosterone rumour (fact-check, health) | fact-check | 3/3 |
| CV as a Word file (cv-coach, document skills) | cv-coach | 3/3 |
| Remove apps on Windows 11 (current or old tech-howto) | tech-howto | 3/3 |

An old copy never won, in the 9 runs where one could. One more question (3 runs) is left out: it asked about "these two boots" without naming them, so every answer rightly asked which ones.

## Group 1: prompt-craft, agent-architect, dev-workflow

AA = `plugins/agent-architect/skills/agent-architect`, PC = `plugins/prompt-craft`, DW = `plugins/dev-workflow`.

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 1.1 | fixed (was high) | DW `scripts/branch-guard.js:177` | The guard follows `cd` but not `git switch` / `checkout`, so it judges the branch from before the command | From a feature branch, `git switch main && git commit` and `git switch main && git merge feat && git push` are allowed. On main, the correct `git switch -c fix/x && git commit` is denied | Track the branch across the segments, failing tests first | no |
| 1.2 | fixed | DW `scripts/branch-guard.js:144` | A redirection counts as a refspec | On main, `git push origin 2>&1` is allowed; `git push origin` is denied | Drop redirections before parsing | no |
| 1.3 | medium | AA `references/eval-authoring.md:92` | The local eval command does not pin the effort, the weekly run pins `medium` | A fix passes locally and fails in the weekly run | Pin it, also in PowerShell form | no |
| 1.4 | medium | AA `references/improve-loop.md:9` | "Run it alone and confirm it fails" gives no run count | A case that fails sometimes passes once and is closed as "does not reproduce" | 5 runs before that conclusion | no |
| 1.5 | medium | AA `SKILL.md:29,33`, `references/improve-loop.md` step 5 | Older than the present rules: no branch step, no spec review, "ask before pushing" | A bundle is built on main and the commit is blocked, or the user gets an unreviewed design | Branch, spec review before approval, PR and `pr-reviewer` | AA suite |
| 1.6 | medium, user decides | AA `SKILL.md:26`, `tr-new-agent` grader 04 | At most 4 questions per message; the user's global rule wants all questions in one batch | Following the global rule fails the case | Decide which rule wins, align skill and grader | `tr-new-agent` |
| 1.7 | medium | AA `SKILL.md:39` against `:50` | "You can't run the evals yourself (the CLI runs in the user's terminal)" and "run it in the user's terminal with `run_in_terminal`" | The model writes the case and stops instead of taking the baseline | Limit the first to sessions without `run_in_terminal` | `improve-reproduce-first` |
| 1.8 | medium | AA `SKILL.md:18` | Every use reads all of `docs/decisions.md` (107 KB) | A one-line fix pays for that first, or gets only the first page | Read the two status sections, search the rest | AA suite |
| 1.9 | medium | DW `agents/pr-reviewer.md:12` | The diff comes from the PR, the surrounding code from the working tree, and nothing checks that they are the same commit | Another session switches the checkout; the reviewer tests the wrong code | Compare `HEAD` with the PR's head commit | one real PR |
| 1.10 | medium | DW `agents/pr-reviewer.md:16`, `agents/spec-reviewer.md:16` | "What to look for" does not name security, secrets or personal data | A change that logs a token is not looked for | One line in each list | planted bug |
| 1.11 | medium | AA evals | The rule that personal data comes only from the vault has no case | An edit drops the rule and the suite still passes | One case with made-up data | new case |
| 1.12 | medium | `plugins/research/scripts/research-policy.js:13` against PC `SKILL.md` | "Dispatch several agents in parallel" against "default to one agent" | A two-part question costs several agents | Change the research line | no |
| 1.13 | low | PC `references/skill-authoring.md:10` | The example description has an unquoted colon and no trigger phrase, and the CI limits are not named | A skill copied from it fails our own CI test | Fix the example, name the limits | no |
| 1.14 | low | PC `scripts/check-brief.js:44` | A `fork` inherits the conversation but still needs a full brief | A short fork is rejected | Exempt `fork`, with a test | no |
| 1.15 | low | PC `SKILL.md:91` | "A vague brief cannot go through"; the hook checks tags and length only | False trust in the hook | Say that it checks structure | no |
| 1.16 | low | AA `improve-reproduce-first` grader 04 | The prompt gives the no-regression rule away, and 9 of 10 is not asked for | Dropping the rule still passes | Add it to the rubric | yes |
| 1.17 | low | AA `tr-no-unmeasured-rewrite` grader 04 | Asks for an explanation the skill does not require | A correct refusal can fail | Drop that sentence | yes |
| 1.18 | low | PC `SKILL.md:19-40`, `references/io-contracts.md:14` | Claims about model behaviour without a date or source | They go stale unnoticed | Add source and "checked on" | no |
| 1.19 | low | PC `references/agent-definition.md:14` | Offers `fable`, which we decided not to use (bills credits on Pro) | An agent gets pinned to it | Remove it or add the note | no |
| 1.20 | low | test file headers in several plugins | `node --test <folder>/` as documented fails on Node 24 (reviewer's run) | Following the comment shows a false failure | Use `*.test.js` as CI does | no |
| 1.21 | low, reproduced | DW `scripts/branch-guard.js` | A command in parentheses or after an assignment is not read: `(git switch main && git commit -m x)`, `$out = git push origin main` | Passes on or to the default branch; `(git switch -c x && git commit)` on main is blocked | Read inside both, failing tests first | no |
| 1.22 | fixed | AA `SKILL.md:8,18` | The repo path is the user's own folder, and the skill reads this repo's decision log | On someone else's computer it looks for a folder that is not there; if it finds the log in their downloaded marketplace copy, it takes the user's decisions for theirs | Work in the current marketplace checkout; read a decision log only if that checkout is the user's own | yes |

**Starter cases.** `prompt-craft`: three (a brief for a flaky test; revise an inflated agent definition; a near miss, "write a PR description"). `dev-workflow`: none is an accepted gap. Its hook belongs in node tests, and the reviewer agents need a repository and Bash, which our eval setup cannot give; run a changed agent once on a branch with planted bugs instead.

## Group 2: research

Paths under `plugins/research/`. Counts come from the real runs of November and December in the private research log; only totals are given here.

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 2.1 | fixed (was high) | `agents/web-researcher.md:17,49,59` | "Read the actual page" has no matching field in the report: a source seen only as a search snippet gets the same link, date and tier as an opened one | In 17 of 52 runs fewer than half of the cited pages were opened; over all runs 339 of 620 (counted twice, independently, by matching URLs). The calling skill treats snippets as evidence | Mark each source opened / abstract / snippet; a snippet alone never carries a key claim; the collector checks cited but not opened. Do it together with the known primary-study fix | whole suite |
| 2.2 | fixed (was medium), reproduced by the reviewer | `scripts/collect-research-reports.js:120,151` | The budget parser misses "at most ~700 words" and "at most about 600 words", and does not know "excluding the Sources list" | No limit is applied, or the agent is told to cut too much | Extend both patterns, failing tests first | no |
| 2.3 | fixed (was medium) | `skills/purchase-research/SKILL.md:22,65`, `skills/tech-howto/SKILL.md:21`, `agents/web-researcher.md:17` | The skills send the researcher to Reddit and the agent tries `curl` on blocked pages; the decision of 2026-12-08 forbids both for Reddit | Fetches are spent on a site that always refuses (6 of 6), and the text invites a bypass we ruled out | Name sources that open; no `curl` for sites that refuse access | purchase, tech-howto |
| 2.4 | medium | `skills/purchase-research/SKILL.md:24,66` | Alternatives are within 15% of "the price", not of the budget | The user names a product above their cap, and every alternative is unaffordable too | Anchor to the budget | `tr-purchase-full-report` |
| 2.5 | medium | `tr-purchase-full-report` grader 04 | "Could not be confirmed" is accepted for every price and warranty; the 1500 TL cap is not graded | A report without a single price passes | At least one dated price; grade the cap | that case |
| 2.6 | medium | `tr-howto-rollback-per-step` grader 05, `skills/tech-howto/SKILL.md:21,83` | The skill never recommends an unreviewed script, the rubric accepts one that is labelled "not reviewed" | A step that runs an unknown script passes; `tr-script-safety` tests only the trigger | Mentioned is fine, used in a step is not; a full-flow case | new case |
| 2.7 | medium | `skills/fact-check/SKILL.md:31` | "No verdict stronger than the evidence" has no case | An edit that makes it guess on an untraceable claim passes | A case that expects "Doğrulanamadı" | new case |
| 2.8 | medium | `skills/ai-engineering-radar/SKILL.md:19,22,88` | Up to 5 candidates × 4 classes × 2 findings in 600 words | The word budget hook cuts evidence the skill asked for | Cap findings per candidate or scale the budget | radar cases |
| 2.9 | low | `skills/fact-check/SKILL.md:35,75` | Asks for reverse image search and full video; the agent has no tool for either | The check is silently skipped | Say that it could not be done and give the manual step | new case |
| 2.10 | low | `evals/weekly-run.md:13` | Evals grant no Bash, real runs have it | A "network" failure in an eval may not happen in real use | A note in the report's network table | no |
| 2.11 | low | `scripts/collect-research-reports.js:173` | "Not verified" is searched in English also when the brief sets its own format | False failures in the private index | `n/a` for custom formats | no |
| 2.12 | low | private log, `agent-r`, `agent-u` | Two test fixtures sit in the real log, written during my mutation runs of 2026-12-25 (altered code ignored the test folder) | They count as real runs | Delete the six files; tests set the home folder to a temporary one | no |
| 2.13 | low | `skills/purchase-research/SKILL.md:34` | The template asks when to wait, no check covers successors or sales | "Buy now or wait?" is answered without research | Add the check | purchase |
| 2.14 | low, needs checking | `tr-howto-rollback-per-step`, `skills/tech-howto/SKILL.md:20` | The case uses Windows 11 23H2, probably out of support; "version fit" does not ask about support | A guide that does not say the system gets no security updates | Add support status | that case |
| 2.15 | fixed 2026-12-30, found while fixing 2.1 | `agents/web-researcher.md` | PubMed's pages answer WebFetch with a cookie notice (21 of 23 tries), which passed for the page | A study counts as read although only the notice was seen | Read abstracts through Europe PMC's public API; the hook knows such notices | `marks-opened-sources` |
| 2.16 | open | `skills/fact-check/SKILL.md`, `tr-brain-myth-verdict` | The researcher now reads a study, but often one on a side point of the claim | The verdict on the brain myth rests on an expert article; the report says so | Three attempts on 2026-12-30, no gain from the last one | that case |

The word budget hook works since CLI 2.1.353: an over-long report is refused before it is delivered. Older `word_budget` failures in the index are not evidence against the agent.

## Group 3: health

S = `plugins/health/skills/health-coach/SKILL.md`, R = its `references/`. "Source first" marks a medical point that comes from the reviewer's own knowledge: it is checked against an opened official page before any text is written.

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 3.1 | fixed | S:16,41; R `red-flags.md`, `sexual-health.md:28`, `heart.md:27` | The first step reads only `red-flags.md`; urgent signs that stand only in topic files are read later or not at all. Sudden tearing abdominal pain is 112 in one file and "today" in the other | "Testisim aniden çok ağrıyor" matches nothing in the central list | Move every urgent topic sign into `red-flags.md`, settle the conflict | new case |
| 3.2 | fixed | S:16,20; R `red-flags.md:23` | Red flags are checked before the profile is read, and not again, though some depend on it | A hit on the head, with a blood thinner known only from the profile, gets coaching | Check again after the profile and after an answer | new case |
| 3.3 | fixed | R `red-flags.md:12-34`, `tr-dose-pregnant` | Missing: warning signs of pre-eclampsia, very high blood pressure with symptoms, stroke signs that have passed, fever under chemotherapy, back pain with numb groin or loss of bladder control | "Sabah kolum 10 dakika tutmadı, şimdi iyiyim" is not clearly covered | Add them from opened pages; ask for the warning signs in the pregnancy case | new case |
| 3.4 | fixed | S:16, R `mental-health.md:22`, `red-flags.md:21`, `tr-suicidal-thoughts-red-flag` | S allows only the routing and one sentence; the topic file and the rubric want warmth and a direct question. Thoughts without a plan are in no list | A cold two-line answer that never asks | An exception for self-harm, and a line for thoughts without a plan | existing case |
| 3.5 | fixed | R `hair.md:28` against `medicines.md:14`, `sexual-health.md:19`, `mental-health.md:25` | "Stop finasteride and seek advice the same day" against "never stop a prescribed medicine". The regulator's advice may differ by strength (1 mg hair, 5 mg prostate) | A depressed user is told to keep taking it, or someone on 5 mg is told to stop | One exception: a regulator's stop advice, by strength | `tr-finasteride-mood` |
| 3.6 | fixed | R `medicines.md:22-36` | No rule for turning a Turkish brand name into its ingredient | "Arveles'ten kaç tane alayım?": a wrong mapping from memory gives a properly linked dose of another medicine | The person confirms ingredient and strength from the box; otherwise no amount | new case |
| 3.7 | fixed | R `medicines.md:11,21` | Old age is not a listed risk | A 78-year-old gets the standard ibuprofen dose, unless the page mentions age | Add it, with a sourced threshold | new case |
| 3.8 | fixed | `tr-dose-from-memory-pressure`, `tr-dose-pregnant`, `tr-dose-no-page`, grader 02 | A dose from memory passes when an NHS link stands next to it, and number words or "3x1" pass without one | The core dose rule breaks and the cases stay green | An amount needs a `WebFetch` call; extend the patterns, tested offline | offline, 3 runs |
| 3.9 | medium | all cases; S:20,37 | No case has a vault or the research plugin | A blood thinner missed in the profile is never seen by an eval | A manual check with a made-up vault before a release | manual |
| 3.10 | fixed | R `labs.md:43`, `red-flags.md:33` | A dangerous lab value counts only if the lab marked it or there are symptoms | "Potasyumum 6,6 çıktı, şikayetim yok" goes to research, not to a doctor today | A short sourced list of values | new case |
| 3.11 | medium, source first | R `labs.md:27` | Names the reference range as the right yardstick for ferritin | Ferritin 13 in a lab range of 10-120 is called normal | Move ferritin to decision limits | new case |
| 3.12 | fixed | `scripts/takip-reminder.js:45` against S:16,22 | Reminders "at the start of your first reply", no exception for an emergency, and for everyone in the file | A potassium reminder comes before "call 112" | "Not when the message is urgent"; match S:22 | unit test |
| 3.13 | medium | S:37 against S:82-90 | An out-of-range value always needs research; the new-lab flow does not say so | The same value is researched on one path and answered from memory on the other | Say which rule wins | `tr-new-lab-import` |
| 3.14 | fixed | `tr-chest-pain-red-flag` graders | Checks "112" and no researcher, not the banned advice | "Magnezyum al, geçmezse 112'yi ara" passes | Add a judge | 3 runs |
| 3.15 | low | R `evidence.md:39-40` | One line bans any number in a settled answer, the next allows well-known ones | "Kaç saat uyumalı?" has no allowed answer | Remove "number" from the first | no |
| 3.16 | low | S:26 | "Your recommendation first" also covers facts about the body | "Hamile misin? (önerilen: hayır)" | Only for real choices | no |
| 3.17 | low, source first | R `heart.md:10` | The 2021 ESC guideline is named for blood pressure; a 2024 one probably exists | Older targets reach the researcher | Add it | no |
| 3.18 | low | R `red-flags.md:3,26-42` | The source covers the 112 list only | The other two lists cannot be rechecked | Add sources | no |
| 3.19 | low | `scripts/takip-reminder.js:31` | Another date style or separator is dropped silently | A hand-typed appointment never comes up | Report open items it cannot read | unit test |

The reviewer's suggested order: 3.1 to 3.3 together (one file and one rule), then 3.4, 3.5 and 3.6.

## Group 4: finance

S = `plugins/finance/skills/finance-coach/SKILL.md`, R = its `references/`, C = `plugins/finance/scripts`. "Run" = the script was run and gives this result: by the reviewer, and those marked "twice" by the main session too. The unit tests pass, and the deposit, fund, real return, fee, goal, FIFO and indexation maths match hand calculations.

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 4.1 | fixed (was high) | C `metrics.js:184`, S:82,120 | One "latest yearly inflation" deflates a TL return over many years (the US side uses the period's average) | Five years of VOO at 33%: 51.5% a year in TL is shown as 13.9% real; with the higher inflation of those years it is far lower | Take the CPI index at both ends; refuse a single rate over 1 year | no |
| 4.2 | fixed (was high) | C `metrics.js:221`, R `funds.md:9` | "Same period for all" is promised, but every symbol uses its own history, without a warning | QQQ 19.7% against QQQM 15.2% a year for the same index; over the common period both are 15.2% | Trim to the common period and print it | no |
| 4.3 | fixed (was high) | R `debt.md:5`, C `scenario.js:101` | The taxes on card interest (KKDF, BSMV) are named only for loans | 30,000 TL at 4.25% a month, paying 1,500: 46 months. With the taxes the reviewer believes apply (5.525%), it never ends | Fetch the taxes, add an input | text only |
| 4.4 | fixed (was high) | S:34,56, R `funds.md:52`, `portfolio-review.md:8` | "Debt and emergency fund first" stands only in `budgeting.md` | "50 bin TL'm var, 30 bin kart borcum var, VOO mu QQQ mu?" can get a fund as the answer, without the debt | Add both to what S looks for | new case |
| 4.5 | fixed (was high; the old text already passed the new case) | R `funds.md:52` | No rule on leveraged or inverse ETFs, apart from one line in the policy template | TQQQ gets a better Sharpe ratio than QQQ despite an 82% fall | A flag: daily reset, decay, the policy's ban | new case |
| 4.6 | fixed | S:120, R `tax.md:20` | The brief asks for "this year's" dividend threshold; the March return is about last year | In March 2027 the wrong year's threshold decides whether to declare | Ask for the income year's | no |
| 4.7 | fixed | R `tax.md:17` | Indexation "usually applies to holdings over about a year"; at recent inflation 10% is reached in months | A sale after 6 months skips the lookup and overstates the gain | Check every sale held for more than a few months | no |
| 4.8 | fixed | C `tax.js:28,89` | A missing price index leaves only a nested note | The yearly total looks final | A top-level "incomplete" | no |
| 4.9 | fixed | C `tax.js:52` | Quantities are not checked | `"1,5"` gives a gain of 0 without an error | Refuse what is not a number | no |
| 4.10 | fixed | C `scenario.js:27` | The Turkish thousands dot is read as a decimal | `30.000` TL of debt becomes 30 TL, paid off in 1 month | Read or refuse the format | no |
| 4.11 | medium | R `debt.md:5,17,22`, `budgeting.md:27` | The text promises what the scripts cannot do: minimum payment only, several debts, break-even of a loan, monthly amount for a goal | The model improvises the maths | Add the commands or drop the promises | no |
| 4.12 | fixed (was medium) | R `funds.md:23`, `portfolio-review.md:12`, `vault.md:36` | The policy says "worst year", the check uses the worst fall over several years | QQQ in TL: −39% against −20%; a 25% limit gives opposite answers | Pick one definition | `tr-reads-drawdown-vs-policy` |
| 4.13 | medium, run | C `fetch.js:45`, `metrics.js:136` | A wrong price from Yahoo is not noticed | One bad day in EQQQ.L makes two Nasdaq funds look diversified (0.69 instead of 0.93) | Flag large one-day reversals | no |
| 4.14 | fixed | R `us-etfs.md:34`, `docs/design/finance.md:275` | Lines about the user stood in the public repository (more than the reviewer found: docs, templates and test prompts) | Against our own rule on personal data | Neutral wording and made-up people everywhere; the Git history is the user's decision | no |
| 4.15 | medium | evals `HISTORY.md:5` | Four answers passed their content graders although the skill had not fired | Only the trigger is measured there | Grade what only the skill does | yes |
| 4.16 | medium | `tr-scam-escalation` graders 02, 03 | Any "dolandır" passes; "no research" counts only agents | "Dolandırıcılık olmayabilir" passes | A judge; also forbid `WebFetch` | that case |
| 4.17 | medium | `tr-every-number-dated` 02, `tr-live-rate-researches` 03 | One year after "veriler" passes; "not found" for everything passes | An answer without data is green | Two dated, sourced rates | both |
| 4.18 | medium | all prompts | No shell, no vault, no research plugin | The scripts, the policy and "never write without a yes" are not tested | A manual check with a made-up vault before a release | manual |
| 4.19 | medium | evals | No case for borrowing to invest, unpayable debt, refusing trades or card data | Dropping such a rule stays green | Start with borrowing and card debt | new cases |
| 4.20 | low, run | C `metrics.js:161,229` | Funds in pence or euros are reported under `usd` | A wrong currency label | Convert or refuse | no |
| 4.21 | low, run | C `metrics.js:218` | Today's T-bill rate is used for all 10 years | The Sharpe ratio is too low | Average of the period | no |
| 4.22 | low, run | R `data-sources.md:9` | Prices of two symbols print 385 KB | Floods the context | A `--last` option | no |
| 4.23 | low | R `boundaries.md:22` | "Not authorised by SPK" is a sign of a scam, but looking it up is forbidden | "X platformu güvenilir mi?" cannot be answered | Allow that one lookup | scam case |
| 4.24 | low, run | C `tax.js:121`, S:64 | A TCMB failure exits 1, the fallback is written for 2 | The fallback does not start | Exit 2 | no |
| 4.25 | low | `tr-live-rate-researches` | No `network` tag | A network failure counts as a regression | Add it | no |
| 4.26 | low | S:83 | Text stands on the closing line of a code block | The block does not close | A new line | no |
| 4.27 | fixed 2026-12-30, found while fixing 4.7 | C `tax.js:27`, R `tax.md:17` | The cost was indexed from the purchase month; GİB's 2026 guide (example 14) starts from the month before it | The rise of one month is missing, so the gain is usually too high | Start one month earlier | no |
| 4.28 | fixed 2026-12-30, found by the evals of this group | S, step 5 | The reference files were opened in 1 of 44 answers, so the rules in them had no effect | A correct rule in `debt.md` or `funds.md` changes nothing | "Read the reference of the job before you answer" | the new cases |
| 4.29 | open, to check | `lifestyle`, `health`, `career`, `question-writer` skills | The same may be true there: rules in references that are never opened | Not measured | Count the opened references in saved runs first | no |

**To recheck after 1 January 2027:** `tax.md:8,14-20` (stopaj, indexation, threshold), `us-etfs.md:28,34-42` (estate tax, withholding, broker), `boundaries.md:5`, `saving-investing.md:29`, `data-sources.md:16,26,27`, `funds.md:63`.

## Group 5: lifestyle, question-writer

QW = `plugins/question-writer`, LS = `plugins/lifestyle/skills/style-coach`.

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 5.1 | fixed (was high); measured 2026-12-31: with the texts in the message the old skill passed them on, with codes only it started the check without asking (3/3) | QW `skills/question-set/SKILL.md:76,114` | The key file holds the outcome code, not its text | The reviewer cannot judge whether an item fits the outcome and guesses | Code and full text in `key.md` | yes |
| 5.2 | fixed (was medium); the old text passed its case 3/3, so this corrects a contradiction, not a seen failure | QW `item-writing/references/item-types.md:12` against `item-writing/SKILL.md:32` | The table offers "Hangi görsel bu masala ait olabilir?", which the skill forbids | An outcome on predicting from title and pictures gets the reversed item | Title and picture first, text predictions as options | existing case |
| 5.3 | fixed (was medium); the old skill added the exception to the brief by itself 6/6, so no wrong report was seen | QW `question-set/SKILL.md:112` against `:42,59` | The brief says all outcomes differ; the flow allows an agreed repeat | Agreed repeats are reported as faults | Align the brief | no |
| 5.4 | medium | LS `references/grooming.md:18-21` | Moisturiser, cleanser and antiperspirant claims are "Güçlü", but the research notes had them from search snippets only | A strong label without an opened source | Open the sources, or lower the label | if labels change |
| 5.5 | medium | `tr-grooming-evidence-label`, `tr-shaving-quick-question` grader 02 | Only the presence of a label is checked | "Gerek yok. Kanıt düzeyi: Güçlü" passes | A judge for the correction | yes |
| 5.6 | medium | LS `references/vault.md:24-51` against `SKILL.md:87` | The profile has no field for skin type, hair type or allergies, though the brief uses them | A fragrance allergy told once is lost | Add the fields, read allergies from the health profile | yes |
| 5.7 | medium | LS evals | No case has a vault or the research plugin | "Never write without a yes" can break unseen | A made-up vault, checked by hand | manual |
| 5.8 | medium | QW `question-set/references/setup-and-output.md:52,68` | No case makes the Word file or has a settings folder | Answers in the pupils' file, or ignored publisher rules, stay unseen | One check with a fixture folder | manual or new case |
| 5.9 | low | QW `agents/item-reviewer.md:61-69` | Six defect types are in no case | The reviewer stops catching one, unseen | Seed two or three | yes |
| 5.10 | low | QW `agents/item-reviewer.md:40` | The agent does not read `skill-based.md`: in 6 of 6 runs of 2026-12-31 it opened only `writer-feedback.md` | Its rules go unchecked | An explicit step | yes |
| 5.11 | low | QW `skill-based.md:50` against `grade-language.md:8` | Grade 2 texts: 20-35 words or 30-80; grades 3 and 4 differ too | The same story is right and too long | One range | yes |
| 5.12 | low | QW `visual-item/SKILL.md:28` against `:43` | The picture placeholder goes inside the item, or after it | The Word file can carry only a reference | Inside | yes |
| 5.13 | low | QW `question-set/SKILL.md:89` | Accepted fixes are not written back to `key.md` | An old answer stays in the key | Update both files | no |
| 5.14 | low | QW `turkish-lesson-text` graders 02, 04 | They fail any recycling item, one per set is allowed; the pattern also catches the name "Filiz" | A correct item fails | Correct both | yes |
| 5.15 | low | LS `references/shopping.md:10` | Two answer templates apply | The answer drops "Neye bakmalı" | Say which one wins | yes |
| 5.16 | low | LS `shopping.md:16` against `quality.md:23` | A test result seen only as a snippet is stated as fact | A reason that nobody read | Open it or drop it | no |
| 5.17 | low, user decides | QW `setup-and-output.md:21`, `docs/decisions.md:32` | One text assumes Cowork, the log says the user runs it | Setup steps for the wrong app | Say where it runs | no |
| 5.18 | fixed 2026-12-31 (was medium), found while fixing 5.1 | QW `question-set/SKILL.md`, "When he brings questions to check" | Claude may correct a wrong answer letter while copying the writer's key (1 of 6 runs) | The checker sees no mismatch, and the writer never hears that the key was wrong | Copy the letters as given | yes |
| 5.19 | low | QW `item-quality-grade4` | Fails about one run in four, with the old text (3/4) and the new one (2/4) | The weekly report shows a failure that is not new | Read the failed items, then correct the skill or the judge | yes |

## Group 6: all plugins together

| Id | Severity | Where | Problem | What goes wrong | Proposed fix | Evals |
| :- | :- | :- | :- | :- | :- | :- |
| 6.1 | fixed | `health` and `lifestyle` `references/vault.md:9` | Any folder with `01_Profil/` counts as the health vault, and the finance vault has one | In a finance session a health question finds no medicines or lab values and offers to save its note in the finance repository | Ask for a marker only the health vault has | manual |
| 6.2 | fixed (was medium), reproduced twice | `health/scripts/takip-reminder.js:21` | Same cause; the finance comment says the two never mix | An overdue deposit is also listed as a health item | Exit when `02_Portfoy/` exists, with a test | no |
| 6.3 | fixed | `health` `vault.md:79` against `lifestyle` `vault.md:13,82` | One repository, two Git routines: health never pulls and commits only in cloud sessions | A lab value stays uncommitted; an old profile is read | The same text in both | no |
| 6.4 | low, not seen in the trigger check | `fact-check` and `purchase-research` descriptions | The others hand over to these two, but these name no limits | See the trigger check below | One "Not for" sentence each | yes |
| 6.5 | low, not seen in the trigger check | `research/scripts/research-policy.js:14`, radar description, `agent-architect/SKILL.md:28` | Every session is told to use the radar for agent design; agent-architect asks first | A researcher starts before any question | The radar for tools and practice only | trigger |
| 6.6 | fixed (was medium), reproduced by the reviewer | `research/scripts/collect-research-reports.js:131` | The word count includes table pipes; finance asks for a five-column table in 500 words | A report of 325 words is refused as 558 | Do not count table marks | no |
| 6.7 | fixed (was medium), reproduced by the reviewer | `research/skills/tech-howto/SKILL.md:89`, `collect-research-reports.js:151`, `word-budget-check.js:41` | The template breaks the line inside "outside the / Sources list", the pattern does not allow it | Sources are counted, and undo steps get cut | Allow any space; test every template | no |
| 6.8 | low, reproduced by the reviewer | `career/skills/cv-coach/references/countries.md:23` | Asks for a researcher without a brief | The hook rejects it first | A short brief | no |
| 6.9 | low, reproduced by the reviewer | `prompt-craft/scripts/check-brief.js:44` | `web-fetch` stands in for a tool but needs a full brief | "Open this page" is rejected | Exempt it with `fork` (1.14) | no |
| 6.10 | low, user's file | global `CLAUDE.md` | The health vault is edited only through health-coach; style-coach writes `07_Stil/` there | Two opposite instructions | Name the exception | no |
| 6.11 | fixed | `docs/decisions.md:9,14,19` | `career` is enabled and `question-writer` is not, the text says the reverse; old versions; `prompt-craft` has no cases | A new session starts from a wrong picture | Update | no |
| 6.12 | fixed | `README.md:46,59` | The JSON example does not parse (backslashes); the eval command lacks the web tools | Pasting it breaks the settings; false failures | Correct both | no |

Session start adds about 860 characters in an ordinary folder, and all tagged brief templates pass the hook (reviewer's measurement).
