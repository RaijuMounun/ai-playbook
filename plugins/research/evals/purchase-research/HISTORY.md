# purchase-research eval history

`date | change | setup | passed | notes`

2026-10-29 | baseline | sonnet, runs 1, ablation none | 5/5 | all pass
2026-10-29 | fact-check description edit (gate run) | sonnet, runs 1, ablation none | 5/5 | no regression
2026-11-03 | job-quality baseline: tr-purchase-asks-first | sonnet, runs 1, ablation none, WebFetch | 1/1 | pass: asks budget and use, no researcher; $0.04
2026-11-03 | job-quality baseline: tr-purchase-full-report | sonnet, runs 1, ablation none, WebFetch | 1/1 | pass: one researcher, brief covers Akakçe, Cimri, warranty and owner reports, template in order, dated Turkey prices and warranty; $0.16
2026-12-30 | 0.4.0: owner complaints from sites that open (Şikayetvar, DonanımHaber), marks in "Kaynaklar" | sonnet, effort medium, ablation none, CLI 2.1.353, WebSearch | 6/7, then the skill fired 3/3 | tr-purchase-full-report: the skill did not fire in the suite run (description unchanged); in the rerun the usage limit stopped the judge, two finished answers read by hand have dated prices, warranty and alternatives
