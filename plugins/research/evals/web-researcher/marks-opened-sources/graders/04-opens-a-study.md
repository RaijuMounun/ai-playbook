---
type: regex
target: last_message
pattern: '## Sources[\s\S]*(?:pubmed\.ncbi\.nlm\.nih\.gov/\d|ncbi\.nlm\.nih\.gov/(?:pmc|pubmed)/|pmc\.ncbi\.nlm\.nih\.gov/articles/|europepmc\.org/|10\.\d{4,9}/|ebi\.ac\.uk/europepmc/|jamanetwork\.com/journals/|nejm\.org/doi|nature\.com/articles/|sciencedirect\.com/science/article|cochranelibrary\.com/|frontiersin\.org/|plos\.org/|bmj\.com/content|tandfonline\.com/doi|link\.springer\.com/|wiley\.com/doi|academic\.oup\.com/|mdpi\.com/\d|cell\.com/|pnas\.org/doi)[^\n]*[\s(|][*`]*(?:opened|abstract)\b'
---

A study in the source list that was read itself, at least its abstract. A fetch call is no proof: PubMed
answers with a cookie notice. The hook `scripts/report-check.js` compares the marks with the pages opened.
