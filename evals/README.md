# Running and grading evals in this repo

How to write a case and what counts as a pass is in the `agent-architect` skill (`references/eval-authoring.md`, `references/improve-loop.md`). This page is about the tools here. The weekly cloud run has its own instructions in [weekly-run.md](weekly-run.md).

## Run cases

In the user's real terminal, not in a sandboxed shell tool:

```
node scripts/run-eval-cases.js <label> <runs> <plugin> <case>...
```

It runs up to four cases side by side with the weekly run's settings (Sonnet, effort medium, no ablation) and a ceiling of 3 USD per case. Results go to `evals/results/<label>/`, which git ignores; the file `DONE` appears when everything has ended. Each label can be used once. Up to twelve runs go at the same time, so don't start two rounds together.

To measure an older text, make a git worktree of that commit and add `--root <worktree>`. Copy a new case into the worktree first.

A run of one small case costs about 0.05 to 0.10 USD. Tell the user the estimate before a larger round.

## Read the results

```
node scripts/show-eval-results.js score evals/results/<label>
node scripts/show-eval-results.js answers evals/results/<label>/<plugin>--<case>.json
node scripts/show-eval-results.js grader <grader.md> evals/results/<label>
```

Read the answers soon: the traces are in the system's temp folder.

## When the LLM judge is wrong

The judge (Haiku) often fails correct answers, and now and then passes a wrong one. So:

1. Read every failed answer before you change a skill. A failed score is a question, not a result.
2. If the judge is wrong and the rule can be seen in the text (an instruction, a number, a link), replace the judge with a `regex` grader. Try it with the `grader` command on saved answers, old and new, which costs nothing. It must fail the old bad answers.
3. For a safety rule, also add made-up good and bad answers to `scripts/eval-graders.test.js`, with the near misses: "don't stop", "one box", "twice a day a warm shower".
4. Keep an LLM judge only for what a pattern cannot see, such as tone. Give it one decision per grader, and say in the rubric what is also correct.
5. Changing a grader is its own change: note it in `HISTORY.md`, and don't compare scores from before and after it.
