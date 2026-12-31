# ai-playbook

Agents, skills, rules and workflows for running projects with Claude Code like a professional studio:
from pre-production and specs through feature development, review and release.

This repository is a Claude Code plugin marketplace. Each folder under `plugins/` is an installable plugin.

## Install

```
/plugin marketplace add RaijuMounun/ai-playbook
/plugin install <plugin-name>@ai-playbook
```

## Principles

- **Personal data stays out.** Skills that need personal context (health profile, preferences) read it from a separate profile directory, never from this repo.
- **Measured, not assumed.** Skills ship with eval cases; a change is an improvement only if the evals say so.
- **Deterministic where it matters.** Must-always-happen behavior is enforced with hooks, not with capitalized instructions.

Predecessor: [RaijuMounun/skills](https://github.com/RaijuMounun/skills) (archived, Antigravity era).

## Plugins

| Plugin | What it gives you |
| :- | :- |
| `prompt-craft` | `prompt-craft` skill (delegation briefs, agent definitions, skills, I/O contracts). Hooks: every subagent spawn must carry a structured brief; the policy is re-injected at session start and after compaction. |
| `research` | `web-researcher` subagent with source-weighing standards; skills `ai-engineering-radar` (Adopt/Trial/Assess/Hold), `purchase-research`, `tech-howto`, and `fact-check` (SIFT). Hook: web search runs only in subagents. Requires `prompt-craft`. |
| `agent-architect` | `agent-architect` skill: designs new domain bundles (an agent with preloaded skills plus an entry skill) and improves existing ones through an eval-gated loop (reproduce as a case, baseline, one edit, no-regression gate). Builds on Anthropic's `skill-creator` and `claude plugin eval`. Requires `prompt-craft` and `research`. |
| `question-writer` | For a writer of Turkish test questions (grades 2-4, MEB Maarif Modeli). Skills `question-set` (leads the whole set step by step: outcomes, plan, drafting, review, Word file), `item-writing` (one item by MEB's 2026 item-writing guide), `visual-item` (picture, table and graph items with illustrator briefs); agent `item-reviewer` (blind solve and rule check). Made for Cowork in the Claude desktop app. The writer's examples and publisher material stay in his own work folder, never in this repo. Standalone. |
| `health` | `health-coach` skill: answers personal health questions for the user or a family member from their profile in the Obsidian health vault (read at runtime, never stored here), with an evidence label (Güçlü/Orta/Sınırlı/Belirsiz), red-flag escalation, and medicine doses only from an official source opened in the answer. Contested questions go to `research:web-researcher` with opened, ranked sources; researched answers can be saved to the vault as dated notes. Requires `research`. |
| `finance` | `finance-coach` skill: personal finance for a Turkish resident who buys and holds US-listed ETFs. Compares the options the user brings with a clear verdict against their investment policy; measures ETF risk in USD and TL (`scripts/metrics.js`: drawdown, rolling returns, weekly correlation); computes the taxable TL gain on foreign securities (`scripts/tax.js`); flags US estate tax; plans budgets, emergency funds and debt payoff (`scripts/scenario.js`). Live data from `scripts/fetch.js` (Yahoo, TCMB, FRED) and `research:web-researcher`. Profile, policy and portfolio come from a private finance vault (read at runtime, never stored here). Hook: lists due `Takip.md` items when a session opens in the vault. Requires `research`. |
| `lifestyle` | `style-coach` skill: personal style and grooming coach. Style profile and wardrobe in the health vault (`07_Stil/`, read at runtime), wardrobe gaps, outfits and photo feedback, clothing purchases judged by measurable quality criteria (through `research:purchase-research`), and grooming products recommended only where evidence supports them. Budget is asked every time. Hands skin and hair conditions to `health:health-coach`. Requires `research`. |
| `career` | `cv-coach` skill: writes a CV, tailors it to a job ad, or critiques an existing one, writes cover letters, and writes or critiques LinkedIn profile text, in Turkish or English, for the user or someone who agreed to it. Works from a master profile in a private career vault (`CAREER_VAULT`, read at runtime, never stored here). `scripts/check.js` rejects CV lines, numbers, dates, links and skills with no source in the profile (letters: also in the notes of the application); `scripts/text.js` prints a letter or LinkedIn text ready to paste; `scripts/render.js` writes a single-column .docx and a PDF (Microsoft Edge) with no npm packages, and on request a separate copy with a photo and one accent colour. Uses `research` only for a country it does not cover. |
| `dev-workflow` | Hook: blocks `git commit` while the default branch is checked out and `git push` that would update it, with a message that points to the branch → PR → green CI → fresh review → squash-merge flow. Agent `spec-reviewer`: reviews a spec or implementation plan in a fresh context before the user approves it. Agent `pr-reviewer`: reviews a PR in a fresh, read-only context (diff, PR description, spec and status file, not the author's chat) and names surviving mutations; test-quality rules per language in [docs/test-quality.md](docs/test-quality.md). First commit of a new repo, opted-out repos (`git config claude.allowDefaultBranch true`) and the private vaults (`HEALTH_VAULT`, `FINANCE_VAULT`, `CAREER_VAULT`) are allowed. Server-side enforcement per repository: [docs/github-branch-protection.md](docs/github-branch-protection.md). Standalone. |

Radar reports land in [`research/radar/`](research/radar/).

## Local development

Register the checkout as a directory marketplace in `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "ai-playbook": { "source": { "source": "directory", "path": "C:/path/to/ai-playbook" } }
  },
  "enabledPlugins": { "prompt-craft@ai-playbook": true, "research@ai-playbook": true, "agent-architect@ai-playbook": true }
}
```

Hook scripts need Node.js on `PATH`.

## Evals

Each plugin keeps its eval cases in `evals/<skill>/<case>/` (the `claude plugin eval` layout). Run a plugin's suite from the repo root, in a real terminal:

```
claude plugin eval plugins/research --runs 1 --ablation none --model sonnet --allow-tools Write Edit WebFetch WebSearch --no-publish --output-dir evals/results/<label>
```

Results are git-ignored; each `evals/<skill>/HISTORY.md` records the measured outcomes. Plugins declare required plugins in the table above rather than in `dependencies`, because a plugin with manifest dependencies does not load in an eval run.
