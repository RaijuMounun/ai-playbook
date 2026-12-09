---
title: Development workflow tooling (Superpowers, Spec Kit, Kiro, Claude Code built-ins)
date: 2026-12-02
question: Which workflow should a solo developer on the Pro plan use to build a large new project (WinRice, a Tauri Windows ricing manager) with Claude Code?
review_by: 2027-03-02
---

## Summary
| Candidate | Ring | One-line reason |
| :- | :- | :- |
| Claude Code built-ins (CLAUDE.md, plan mode, SPEC.md/ADRs in repo, /code-review, hooks, subagents) | Adopt | Vendor-documented, no extra install, already the base of this setup |
| obra/superpowers | Assess | Very active and popular, but duplicates the planned per-feature loop; Windows SessionStart hook failures reported; token effect unclear |
| GitHub Spec Kit | Assess | Thoughtworks rates it Assess; practitioners report heavy markdown review overhead, weakest case for a solo developer |
| Kiro-style specs (Kiro IDE) | Hold | Separate VS Code fork IDE; reviewers call it overkill for iterative work. The requirements → design → tasks idea itself is fine and is covered by in-repo specs |

## Recommendation for this setup
Do not install Superpowers or Spec Kit. Use the built-ins plus this repo's own plugins, and borrow the useful ideas directly:
- Persist specs in the project repo (`docs/specs/`, `docs/adr/`), because plan mode alone does not persist a spec.
- Brainstorm/interview first, then spec, then tests, then code, then `/code-review` (the per-feature loop already planned in decisions.md, entry 2026-11-03).
- Enforce must-follow rules with hooks, keep the project CLAUDE.md short.
Revisit Superpowers if the per-feature loop bundle is not built by the review date, or if its Windows hook issues are confirmed fixed and a self-run A/B on one feature shows lower quota use.

## Candidates
### Claude Code built-ins — Adopt
- **What it is:** CLAUDE.md, plan mode, spec interview to SPEC.md, /code-review in a fresh subagent, Stop hooks for tests/typecheck, subagents.
- **Evidence for:** Anthropic best practices: defaults already do the right thing; set up only what Claude cannot see; keep CLAUDE.md short and move must-follow rules to hooks; interview then write SPEC.md ([1]).
- **Evidence against / limits:** plan mode lives in the conversation and does not persist a spec on its own ([11]).
- **Adoption signals:** vendor default.
- **Fit here:** best fit; matches the existing prompt-craft hooks and the planned loop.

### obra/superpowers — Assess
- **What it is:** skills library for brainstorm → plan → TDD → subagent-driven development.
- **Evidence for:** ~331k stars, pushed 2026-11-28 ([2]); v5.0.1 hook fixes ([4]); small self-run A/B claims 9–14% fewer tokens ([5], weak).
- **Evidence against / limits:** extra planning/review turns cost allowance ([6], weak); repeated Windows SessionStart hook failures (WSL bash shim, path handling) ([7], [8], [9]), current status unverified; workflow-as-source-of-truth overlaps with own loop ([10]).
- **Adoption signals:** very high and active; 382 open issues.
- **Fit here:** overlaps with agent-architect, prompt-craft and the planned loop; Windows risk. Cherry-pick ideas, do not install.

### GitHub Spec Kit — Assess
- **What it is:** CLI + templates for constitution → spec → plan → tasks.
- **Evidence for:** ~153k stars, active ([3]); press coverage of uptake ([12]); Thoughtworks Assess ([13]).
- **Evidence against / limits:** heavy markdown review, no clear benefit ([14], 2025-09, older); "free waterfall" ([15]).
- **Fit here:** a solo developer has no teammates to read the extra documents; in-repo specs give the persistence without the tool.

### Kiro-style specs — Hold
- **What it is:** AWS Kiro IDE with requirements.md → design.md → tasks.md and approval gates.
- **Evidence against / limits:** requires a VS Code fork IDE; overkill for small tasks ([16]).
- **Fit here:** would move work out of Claude Code. Keep only the three-document idea.

## Sources
1. https://code.claude.com/docs/en/best-practices (Anthropic, current)
2. https://api.github.com/repos/obra/superpowers (2026-12-02)
3. https://api.github.com/repos/github/spec-kit (2026-12-02)
4. https://blog.fsck.com/releases/2026/03/10/superpowers-v5-0-1 (2026-03)
5. https://www.mejba.me/blog/superpowers-plugin-claude-code-review
6. https://www.mindstudio.ai/blog/superpowers-plugin-vs-claude-code-ultra-plan
7. https://github.com/obra/superpowers/issues/1554
8. https://claudeissues.com/issue/22337-sessionstart-hook-fails-on-windows-superpowers-plugin-path-handling-issue
9. https://claudeissues.com/issue/23259-windows-sessionstart-hooks-with-sh-scripts-fail-due-to-path-handling
10. https://dev.to/truongpx396/spec-kit-vs-superpowers-a-comprehensive-comparison-practical-guide-to-combining-both-52jj
11. https://www.datacamp.com/tutorial/spec-driven-development-with-claude-code
12. https://visualstudiomagazine.com/articles/2026/05/12/github-spec-kit-takes-off-as-antidote-to-piecemeal-vibe-coding.aspx (2026-05-12)
13. https://www.thoughtworks.com/radar/languages-and-frameworks/github-spec-kit
14. https://visualstudiomagazine.com/articles/2025/09/16/github-spec-kit-experiment-a-lot-of-questions.aspx?p=1 (2025-09)
15. https://world.hey.com/johnnybutler/spec-kit-is-free-waterfall-was-too-e94079f2
16. https://dev.to/pickuma/amazon-kiro-review-awss-spec-driven-agentic-ide-in-2026-4f48
