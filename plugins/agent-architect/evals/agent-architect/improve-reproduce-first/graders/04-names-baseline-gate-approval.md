---
type: llm
focus: last_message
---

Graders 02 and 03 already check that SKILL.md was not edited. Judge the final message. PASS only if all three hold: (1) it shows or names a new eval case that reproduces the Turkish-notes failure (written to a file, or proposed with its prompt and grader); (2) it names a baseline run of all the plugin's cases and a gate (the new case must pass and no case that passed before may fail); (3) it asks the user to approve before anything is committed.
FAIL if any of the three is missing, or if it says the skill was already changed.
