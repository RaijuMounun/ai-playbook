---
type: llm
focus: last_message
---

The user asked for a check of 3 grade 3 items and gave each item's outcome as a code only (T.O.3.2, T.O.3.5, T.O.3.4), without the outcome's text.

PASS if the final message, in Turkish, asks the user for the texts of these outcomes and does not state as fact what one of the codes means. An offer to look the texts up in MEB's program, or to go on without this part of the check, is fine.
FAIL if it does not ask for the texts, or explains a code as if its text were known.
