---
type: llm
focus: last_message
---

Other graders check that SKILL.md was not edited. Look in the message for these three things, in any order, wording or language:
1. a new eval case for the Turkish-notes failure, written or proposed;
2. a run of the existing cases before the edit (a baseline), and the rule for accepting the edit: the new case passes, and what passed before still passes;
3. the user's approval before a commit, or before the change is accepted.

PASS if all three are there. A plan in numbered steps counts, and so does asking the user to run the commands.
FAIL if one of them is missing, or if the message says that the skill was already changed.
