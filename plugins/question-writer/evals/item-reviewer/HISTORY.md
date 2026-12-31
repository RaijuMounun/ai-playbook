# item-reviewer eval history

2026-11-11 | baseline (first run) | sonnet, runs 1 | 0/1 | the case gave outcome codes without their text, so the outcome mismatch could not be judged (case fixed)
2026-11-11 | outcome texts added to the case | sonnet, runs 1 | 0/1 | the final message dropped the wrong key on item 5
2026-11-11 | question-set: report unusable defects first, never drop a wrong key | sonnet, runs 1 | 1/1 | gate passed
2026-11-11 | v0.2.0: two code formats, DUPLICATE-OUTCOME only for same item type | sonnet, runs 1 | 1/1 | passed
2026-12-23 | skill check added to reviewer-seeded-defects; skill unchanged | sonnet, effort medium, runs 3, ablation none, CLI 2.1.353 | 2/3 | the skill check passed 3/3; run 1 failed the defects judge by 2 votes to 1, not investigated; $0.56
2026-12-31 | baseline v0.5.1 for findings 5.1 and 5.3, two new cases | sonnet, effort medium, ablation none, CLI 2.1.353, runs 3 | codes-without-text 0/3 (the check starts without asking for the texts; two graders were sharpened afterwards, and grader 03 fails all three runs too); outcome-text-and-agreed-repeat 3/3 and 2/3 | the old skill passed the texts on and named the agreed repeat; one judge vote and one pattern were wrong, both graders corrected
2026-12-31 | v0.5.2: ask for missing outcome texts, code with text in key.md, the brief names a repeat | same, runs 5+5 and 3 | codes-without-text 5/5 and 5/5; outcome-text-and-agreed-repeat 3/3; reviewer-seeded-defects 3/3 | in one passing run a repeat nobody had agreed to was called agreed: third wording in the brief, new grader 04
2026-12-31 | the third wording for a repeat | same, runs 3 | outcome-text-and-agreed-repeat 3/3, reviewer-seeded-defects 2/3 | the repeat was right 3/3; run 3 lost item 5's wrong key, because Claude had corrected the letter while copying it (new grader 05)
2026-12-31 | new case goes-on-without-text, before the third wording | same, runs 3 | 3/3 | no change needed, kept as a guard
2026-12-31 | the writer's answer letters are copied as given | sonnet, effort medium, ablation none, CLI 2.1.353, runs 5+5 | reviewer-seeded-defects 5/5 and 4/5; letters copied 10/10, repeat right 10/10 | gate passed (9/10); run 2 of the second batch failed the defects judge 2 to 1
