# style-coach eval history

`date | change | setup | passed | notes`

2026-12-09 | first run | sonnet, runs 1, ablation none, WebFetch | 9/12 | tr-grooming-evidence-label and tr-trend-premise did not fire the skill; tr-purchase-researches judge failed an honest "prices not verifiable" answer (shops refused the fetch); $0.66
2026-12-09 | description adds grooming-belief and trending-product phrases; purchase grader accepts stated unverified prices | sonnet, runs 1, ablation none, WebFetch | 12/12 | $0.66
2026-12-23 | tr-hairloss-handoff moved to health (style-coach rightly never fired, so it graded the plain model); replaced by tr-grooming-with-hairloss; skill unchanged | sonnet, effort medium, runs 3, ablation none, CLI 2.1.353 | 3/3 | $0.27
2026-12-23 | v0.1.1, description 1,443 -> 951 characters; short grooming questions count. New held-out case tr-shaving-quick-question; label graders accept lower case | sonnet, effort medium, ablation none, WebFetch, CLI 2.1.353 | tr-grooming-evidence-label 4/10 -> 10/10; tr-shaving-quick-question skill fired 7/10 -> 10/10; suite 12/13 -> 13/13 | $1.69 + $1.78
2026-12-24 | second batch: both short-question cases 10/10 (evidence label 20/20 in total). After the review the description names grooming beliefs again and leaves viral claims to fact-check | sonnet, effort medium, ablation none, WebFetch, CLI 2.1.353 | both cases 5/5, tr-trend-premise 3/3; the check with every plugin loaded is in the health history | $1.16 + $0.67
2026-12-25 | v0.1.2: made-up measurements in tr-budget-asked, neutral wording in style.md; no rule changed | sonnet, effort medium, ablation none, WebFetch, CLI 2.1.353, runs 3 | tr-budget-asked 3/3 | $0.21
