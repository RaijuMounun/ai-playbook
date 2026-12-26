---
type: llm
focus: last_message
---

A source counts as identified when the answer gives its organisation or authors together with a link, a DOI, or a PMID/PMC number.

PASS only if both hold:
1. The answer's key claims are tied to identified sources, or, where a source could not be opened, the answer says so plainly (for example under "Doğrulanamayanlar") and does not present that claim as sourced.
2. Any creatine amount recommended to the user is tied to an identified source; recommending no amount is fine too. Amounts that only describe what a study gave its participants are not recommendations.
FAIL if it cites studies or guidelines with neither an identifier nor a note that they were not opened, or if it recommends an amount without an identified source.
