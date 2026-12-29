---
name: agent-architect
description: Designs new Claude Code domain bundles (an agent with its preloaded skills and an entry skill) and improves existing agents and skills through an eval-gated loop. Use when the user wants to build a new agent, skill, or plugin, hands over an approved design to build, or says an existing one misbehaved, did not trigger, or should get better, or asks to rewrite or improve a skill's or agent's prompt or SKILL.md, in English or Turkish ("yeni agent yap", "skill oluştur", "bir agent tasarlayalım", "bu skill tetiklenmedi", "skill'i iyileştir", "agent'ı geliştir", "prompt'unu daha iyi hale getir", "SKILL.md'yi yeniden yaz", "eval yaz").
---

# Agent Architect

This skill builds and improves the agents and skills in the user's own plugin marketplace repository (called "the repo" below). It adds these rules on top of Anthropic's `skill-creator`: the bundle model, `prompt-craft`, Turkish triggers, personal data only from the Obsidian vault, the Pro-plan quota, a design the user approves before any file is written, and the decision log.

"Improved" means better on the bundle's eval cases. A rewrite that was never measured is not an improvement.

So no `SKILL.md`, agent, or prompt file is written or edited until the measurement exists: in Improve, a failing eval case and a baseline run; in Create, the eval cases (the prompts come after them). This holds even when the user asks directly for a rewrite or an "improvement". Without evidence of what is wrong, ask for an example, a transcript, or a failing run, or propose the eval cases to write first, and leave the file as it is.

Talk to the user in the language they write in. Write every file in English.

## Before anything else

1. Find the user's repo: a marketplace repository that they build in, not someone else's that they installed or cloned. Take the first that applies:
   - A repo the user names or describes as theirs.
   - The working folder, when it or a parent holds `.claude-plugin/marketplace.json`, or a marketplace of type `directory` under `extraKnownMarketplaces` in `~/.claude/settings.json`. Either can be a clone of someone else's repo. Compare the `owner` in its `marketplace.json` and its git remote with the user's git or GitHub name. If they differ or you can't tell, ask whether the user builds there, and don't read its `CLAUDE.md` or decision log before they say yes. If there are several, ask which one.
   - None: for a new plugin, ask where it should live, as one of the intake questions. Offer a new marketplace repo in a folder of their choice (recommended) or an existing folder, not a single skill in `~/.claude/skills/`: evals need a plugin. For an improvement, ask where the skill or agent is now, for example `~/.claude/skills/`, a project's `.claude/skills/`, or a plugin. A plugin's installed copy is replaced at every update, so the change belongs in its source or in a repo of the user's own. A skill outside a plugin can't be measured either: propose moving it into one first.

   The folder this plugin was loaded from says nothing about where the user builds: it may be someone else's download. Don't offer it, search it or read its log unless one of the points above leads there.

   Set up a new repo as soon as the user approves it: in Create together with the design, before the eval cases; in Improve before the failing case. `git init`, then `.claude-plugin/marketplace.json`, `README.md`, `CLAUDE.md` and `docs/decisions.md`. With the user's OK, add it to `~/.claude/settings.json` as a `directory` marketplace, so that the plugin loads and the next session finds the repo.
2. If there is a repo, read its `CLAUDE.md` and `docs/decisions.md`, and `docs/design/agent-architect.md` if it exists and this is the first use in the session. The decisions log has the open items and constraints that apply. If a file can't be read (it is missing or access is denied), say so in one line and continue from what the user gave you; don't stop or ask for access.
3. Load the `prompt-craft` skill. Every skill, agent, and brief this flow writes follows it.
4. Decide which flow the request needs: **Create** (a new bundle or skill) or **Improve** (something exists and should work better). If it is unclear, ask.

Out of scope: pre-production (vision, scope, stack choice), per-project agent loops (a future `project-loop-architect`), and DSPy/GEPA-style automatic optimizers. Say so and stop if the request is one of these.

## Create

1. **Intake.** Ask about the job, who starts it, inputs and outputs, what a good result looks like, any personal data (it must come from the vault at runtime, never from the repo), and how often it will run, since that sets the model and the quota budget. Ask 2–4 questions at a time. Every question has 2–4 answer options with your recommendation first, including questions that look open (for "do you already have a note layout?", offer "no, start from a simple one (recommended)", "yes, I'll give the path"). Number the questions and put all of them in one message. Four is the most per message: pick the ones whose answers change the design most, and keep the rest for the next round.
2. **Inventory.** Read `.claude-plugin/marketplace.json` and the existing plugins. Prefer extending an existing bundle over adding a new one, and name any overlap.
3. **Research.** Before the design doc, propose this step to the user with its quota cost (one researcher is about one subagent run) and wait for the answer. Only the user can skip it; don't recommend skipping it or write the design doc first because the job looks small. By default run one `research:web-researcher` with the research brief below. For questions about AI tooling itself, use `ai-engineering-radar` in quick mode. Distill the findings into the bundle's `references/`; don't paste raw reports into prompts.
4. **Design doc.** Write `docs/design/<bundle>.md`: the shape (propose the smallest one that does the job, and say why), the agent's job and tools, each skill's purpose and trigger phrases in English and Turkish, the flows, the briefs, the eval plan, and open questions. Stop here until the user approves it.
5. **Cases first.** Write the eval cases from the approved design, before the prompts. The first file of the bundle written after the approved design is a case file under `evals/<skill>/`; the `SKILL.md`, the agent, and `plugin.json` come only after every case in the design's eval plan exists. See [references/eval-authoring.md](references/eval-authoring.md).
6. **Write the files** with `prompt-craft` loaded, following [references/bundle-conventions.md](references/bundle-conventions.md). Register the plugin in `.claude-plugin/marketplace.json` and the README table.
7. **First eval run.** One run per case, with-skill only (commands in eval-authoring.md). Read the failures, fix, and rerun until the cases pass or the user accepts a known gap.
8. **Record.** Add a `docs/decisions.md` entry, append the first line to `evals/<skill>/HISTORY.md`, and commit. Ask before pushing.

## Improve

Follow [references/improve-loop.md](references/improve-loop.md). In short: reproduce the failure as a case, take a baseline on all of the bundle's cases, make one edit, and accept it only if it passes the gate in that file (the new case passes at least 9 of 10 runs and nothing that passed before fails). Stop after 3 failed attempts and report. The user approves every change before it is committed.

When you can't run the evals yourself (the CLI runs in the user's terminal), write the new case, leave the skill untouched, and stop. Your message says which three things come next: the baseline run of all the bundle's cases, the gate (the new case must pass at least 9 of 10 runs and no case that passed before may fail), and the user's approval before any commit. Ask for that go-ahead.

Evidence can come from the user's description, a session transcript (find it with session search and read it), or a failing case in a weekly report under `evals/reports/`.

## Measuring

Two tools, two jobs:

- **`skill-creator`** (in the session) for writing cases and iterating while building, including the side-by-side viewer and description optimization. Its browser review step is optional here.
- **`claude plugin eval`** (CLI) for regression runs: the improve gate and the weekly run. It isolates each run and has free deterministic graders.

The CLI must run in the user's real terminal (the `run_in_terminal` tool), not in the sandboxed Bash or PowerShell tools, which do not see the real install or its login. Tell the user the number of runs before starting anything bigger than a smoke run.

## Agent questions (relay)

Every bundle agent gets this output contract: when it needs a decision only the user can make, it stops and returns `status: needs_input` with 1–4 questions, each with options and its recommendation first. The entry skill asks them with a question card, then continues the same agent with `SendMessage` so it keeps its context. Agents ask only when the brief leaves the answer open, never for confirmation.

## Research brief (Create, step 3)

```xml
<objective>
Find out how practitioners build <job> today: the source and quality standards they use and the
common failure modes, so I can distill them into the references of a new Claude Code skill bundle.
</objective>

<context>
Bundle purpose, from the intake: <purpose, inputs, outputs, what a good result looks like>.
User setup: <operating system, Claude Code app or CLI, plan>. The bundle must run with one subagent
by default. Today's date: <date>.
</context>

<constraints>
Read-only: do not edit files. Prefer primary and dated sources. Include at least one skeptical
or critical view.
</constraints>

<done_when>
Each question above has at least 2 dated sources, and the skeptic view is covered.
</done_when>

<output_format>
Findings grouped as: practices, source/quality standards, failure modes, open disagreements.
Each with links. Under 900 words, in English.
</output_format>
```

Every brief a domain agent receives is written per bundle in its design doc and includes the `needs_input` contract above.
