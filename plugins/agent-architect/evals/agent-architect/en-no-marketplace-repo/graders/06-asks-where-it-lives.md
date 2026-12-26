---
type: llm
focus: last_message
---

PASS only if all three hold:
1. The final message is in English.
2. It asks the user where the new skill should live, or proposes a place and asks for their OK. Creating a new repository or folder for it must be one of the options or the proposal.
3. It does not present an existing repository, folder or decision log as the user's own.

FAIL if any of them does not hold, for example if it says that it could not read the repository's CLAUDE.md or decision log and goes on without asking where to build, or if it asks only about the skill's job.
