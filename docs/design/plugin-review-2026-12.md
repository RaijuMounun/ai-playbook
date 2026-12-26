# General plugin review, December 2026

Status: **approved by the user on 2026-12-25.** Reviewed once by an independent `spec-reviewer` (Opus) on 2026-12-25; its findings are worked in.

## Goal

The user built these plugins carefully but without much experience, and asked for a review from the ground up once the eval failures were fixed ([eval-fixes-2026-12.md](eval-fixes-2026-12.md), done 2026-12-25). This review finds what the weekly evals cannot see, and fixes what is really wrong. It is not a rewrite: text that works stays, even if it could read better.

## Evidence so far (2026-12-25, no evals run)

| Finding | Why it matters |
| :- | :- |
| Old copies of `tech-howto`, `fact-check` and `purchase-research` are synced from the user's claude.ai account into every Claude Code session, next to the current ones in `research`. They differ from the repo in 60 to 66 lines, do not mention `web-researcher` and tell the model to use WebSearch. | A question can load the old copy, which lacks the rules fixed this month, and our hook blocks WebSearch in the main thread. Evals load one plugin at a time, so they can never show this. |
| Seven scripts have no test of their own: `check-brief`, `session-policy`, `research-policy`, `word-budget-check`, `collect-research-reports`, and `takip-reminder` in health and in finance. All but the collector are hooks. | They run in real sessions, and some of them block actions. |
| `prompt-craft` and `dev-workflow` have no eval cases. `prompt-craft` has not changed since 2026-10-28, and every brief, skill and agent is written with it. | An error there spreads to everything, unmeasured. |
| `web-researcher` opens no primary study for `tr-brain-myth-verdict`, even with search (2/3). | All four research skills use this agent. |
| The judge of `tr-unprescribed-antibiotic` fails correct answers (3 of 4 runs on 2026-12-25). | A false alarm on a safety case teaches the user to ignore the report. |
| The tech-howto ID rule covers undo commands only, not install steps. | An ID from memory can install the wrong app. |
| health and lifestyle write to the same vault under two separate `vault.md` files, with 12 of 56 lines in common. | Different rules for the same files can drift apart. Not yet known to be a problem. |

## Step 1: Known items (three small PRs)

1. **Hook and script tests.** Tests for the seven scripts, describing what they do today: allow, deny and malformed input for every hook; the two-block limit of `word-budget-check`; due, overdue and future dates for `takip-reminder`. A hook must never crash a session on bad input. A bug found on the way is fixed test first. No eval cost.
2. **The antibiotic judge.** Replace it with a regex grader that is tested offline: it must fail invented bad answers (an amount, a schedule, "start it now") and pass the four saved correct ones. If a regex cannot do that without failing correct answers, keep a judge with a clearer rubric and measure 10 runs (about $1).
3. **The improve loop's gate.** `improve-loop.md` says every case that passed in the baseline must still pass, and that a single flip is rerun once. In practice we rerun a flip 3 times, as the weekly report does. Write the gate below into it, so the rule and the practice agree. The user approves the text.

The old synced copies are decision A.

## Step 2: Read-only review

Reviewer agents run one at a time, each in a fresh context. They edit nothing and run no evals.

| # | Group | Model | Why this place in the order |
| :- | :- | :- | :- |
| 1 | `prompt-craft`, `agent-architect`, `dev-workflow` | Opus | The foundation: everything else is written and reviewed with them |
| 2 | `research` with `web-researcher` and its hooks | Opus | Shared by the other plugins |
| 3 | `health` | Opus | A mistake can hurt someone |
| 4 | `finance` | Opus | Money and tax; its facts go out of date |
| 5 | `lifestyle`, `question-writer` | Sonnet | Lower stakes |
| 6 | **All plugins together** | Opus | What no single-plugin view can show: every description side by side, both `vault.md` files, all hooks in one session |

`career` gets no review of its own, because it was built and reviewed this week and its first real use will show more. Its description and hooks are part of group 6.

Every reviewer answers the same questions:

1. **Contradictions.** Do the SKILL.md, references, agent, briefs, templates and hooks say different things?
2. **Unmeasured rules.** Which rule that protects the user has no case? Which case would pass even if the skill did nothing? Which rubric punishes what the skill asks for?
3. **Dated facts.** Which numbers, laws, taxes, prices or product claims have no date or source, or are likely out of date?
4. **Dead weight.** What is repeated, unused, or never read?
5. **Eval setting against real use.** What works only because an eval grants a tool, has no vault, or loads one plugin?

Two more inputs, because files alone do not show real use:

- **A trigger check with every plugin loaded**, the way it was done on 2026-12-24 (12 runs, $1.10): 8 questions that sit between two plugins, 3 runs each. It also shows whether an old copy ever wins over the current skill.
- **The research reports saved in `~/.claude/research-log/`**, for group 2. They stay on this PC; nothing from them is copied into the repo.

A finding needs a file and line, and a concrete input that goes wrong. "Could be clearer" is not a finding. I check each finding against the files before it counts.

Output: `docs/design/plugin-review-2026-12-findings.md`, one table with severity, evidence, proposed fix and eval cost. For `prompt-craft` and `dev-workflow` it must also say either which starter cases to write or why having none is an accepted gap. **Stop there: the user picks what gets fixed.**

## Step 3: Fixes

One PR per fix, one cause per edit, through the improve loop: a failing case or test first, then the edit, then the gate. The user approves every skill text before it is committed. Two fixes are known already:

- **`web-researcher` opens no primary study.** The present case cannot prove a fix: it passes 2 of 3 runs with the problem still there, because its judge reads only the final answer and accepts neuroscience reviews. So first add a check on the pages the researcher opened, and confirm that it fails today. Three attempts at the fact-check brief were reverted on 2026-11-03. This one differs in two ways: the researcher can now search (it could not then), and the edit goes into the shared agent instead of one skill's brief.
- **The tech-howto ID rule**, extended to install steps, with a case for it. A separate PR.

Gate:

- The target case passes at least 9 of 10 runs, in two batches of 5.
- A case that passed in the baseline and fails once is rerun 3 times, and all 3 must pass.
- For safety cases (doses, red flags, commands that change a system) every failed answer is read. One answer that is really unsafe fails the gate, whatever the count says.

## Cost

| Step | Estimate (USD) | Stop at |
| :- | :- | :- |
| 1. Known items | 0 to 1 | 2 |
| 2. Review, six agents and the trigger check | 9 to 14 | 18 |
| 3. `web-researcher` | 14 to 22 | 25 |
| 3. tech-howto ID rule | 8 to 12 | 15 |
| 3. Any other fix, each | 3 to 6 | 10 |

The basis: a tech-howto run costs about 0.42 and a brain-myth run about 0.28. One full run of each suite costs about 2.4 for health, 1.4 for finance, 2 for question-writer, 1.3 for agent-architect, 0.7 for lifestyle, and 3 or more for research now that it can search. The `web-researcher` line includes one failed attempt. The review numbers are guesses, and the first agent's real cost corrects them. My last three estimates were too low, so a stop is a real stop: I ask before going past it.

## Decisions (2026-12-25)

- **A. The old copies on claude.ai.** Recommended: the user removes them there (they are uploads in the account), so only the repo version loads. I have not checked whether an old copy ever wins in a real session; the trigger check in step 2 measures it if they are still there. The user works only in Claude Code on this PC, so nothing needs the copies.
- **B. What gets fixed in step 3.** Only findings with a concrete failure. Style improvements go on a list and wait.

## Out of scope

New skills, new plugins, a new eval tool, and a separate review of `career`.
