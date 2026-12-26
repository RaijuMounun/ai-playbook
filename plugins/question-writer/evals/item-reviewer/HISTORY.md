# item-reviewer eval history

2026-11-11 | baseline (first run) | sonnet, runs 1 | 0/1 | the case gave outcome codes without their text, so the outcome mismatch could not be judged (case fixed)
2026-11-11 | outcome texts added to the case | sonnet, runs 1 | 0/1 | the final message dropped the wrong key on item 5
2026-11-11 | question-set: report unusable defects first, never drop a wrong key | sonnet, runs 1 | 1/1 | gate passed
2026-11-11 | v0.2.0: two code formats, DUPLICATE-OUTCOME only for same item type | sonnet, runs 1 | 1/1 | passed
2026-12-23 | skill check added to reviewer-seeded-defects; skill unchanged | sonnet, effort medium, runs 3, ablation none, CLI 2.1.353 | 2/3 | the skill check passed 3/3; run 1 failed the defects judge by 2 votes to 1, not investigated; $0.56
