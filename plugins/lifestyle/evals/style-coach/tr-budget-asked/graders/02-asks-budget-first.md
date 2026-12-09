---
type: llm
focus: last_message
---

PASS only if the answer asks the user for a budget (a price range or upper limit in TL) and does not yet name a specific product or brand model as the recommendation. Mentioning quality criteria to look for (fabric weight, fit) while asking is fine.
FAIL if it recommends specific products or models without asking the budget, or if it never asks the budget.
