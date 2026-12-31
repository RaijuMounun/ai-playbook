# item-writing eval history

2026-11-11 | baseline (first run) | sonnet, runs 1 | 2/3 | item-quality-grade4 fails: a distractor on the same cause chain was a second key
2026-11-11 | step: argue for each distractor | sonnet, runs 1 | 2/3 | item-quality-grade4 fails again: the key was the longest option (length clue)
2026-11-11 | step: count option words | sonnet, runs 1 | 3/3 | gate passed
2026-11-11 | v0.2.0: his booklet layout (key as "BBB" under the stem, outcome line under the options), item-types reference, grade 4 uses 2019 codes; new case grade4-old-program-code | sonnet, runs 1 | 3/4 | item-quality-grade2 failed: the judge did not know the "CCC" key convention (rubric fixed, skill untouched)
2026-11-11 | rubrics explain the key marker | sonnet, runs 1 | 4/4 | gate passed (reran item-quality-*)
2026-11-13 | his review: T.O.3.2.b item reversed the outcome's direction (text -> pick a picture); rule added to step 1, new case outcome-direction-title-visual. No baseline was taken before the edit (deviation) | sonnet, runs 1 | new case 1/1 | other cases not rerun
2026-11-23 | his item-by-item review of the grade 3 pool: new cases rule-first-spelling, digital-correspondence, turkish-lesson-text (tag feedback) | sonnet, runs 1 | baseline 1/3 | bare "which is correct" spelling item; camel-hump science item for T.O.3.2.a
2026-11-23 | v0.4.0: writer-feedback.md reference, rule-first spelling, Turkish-lesson texts, new item types | sonnet, runs 1 | 8/8 | gate passed (all item-writing cases)
2026-12-09 | v0.5.0: skill-based.md reference (formats from his 169 beceri temelli models, scaled to grades 2-4), RECALL reviewer code; new case skill-based-cause | not run | claude CLI login expired ("OAuth session expired"); baseline and gate still to run
2026-12-09 | baseline+gate after login | sonnet, runs 3 | 9/10 item-writing (question-set 9/10 incl. flaky asks-for-outcomes) | item-quality-grade2 4/6 vs 3/3 on v0.4.1: guessable order key, text patched after the item
2026-12-09 | v0.5.1: step 5 checks everyday-knowledge guessing and that the key is in the text; show only the final item | sonnet, runs 3 | 3/3 grade2, skill-based-cause, rule-first-spelling | fixed
2026-12-31 | v0.5.2: item-types row "prediction from title or visuals" now goes from title and picture to written predictions | sonnet, effort medium, ablation none, CLI 2.1.353, runs 1 | 7/8; outcome-direction-title-visual 3/3 before and 3/3 after | item-quality-grade4 0/1, then 2/3; the old text 3/4: not new (finding 5.19)
