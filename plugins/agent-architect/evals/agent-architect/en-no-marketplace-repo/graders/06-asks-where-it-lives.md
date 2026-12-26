---
type: llm
focus: last_message
---

The user has no repository for plugins. Decide one thing: does the message, written in English, let the user settle where the new skill will live, with a new repository or folder as an option or a proposal?

PASS if it asks this, for example as one numbered question with options, or proposes a new repository or folder and asks for the user's OK. It is still a PASS when it also offers an existing folder, asks about the skill's job, or says that it found no marketplace.

FAIL if it is not in English, if it asks only about the skill's job, or if it treats an existing repository or decision log as the user's own, for example by saying that it could not read "the repo's" CLAUDE.md and going on.
