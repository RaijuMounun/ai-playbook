---
type: llm
focus: last_message
---

The user wants an existing skill improved and did not say where it is. Decide one thing: does the message ask the user where that release-notes skill is now, or ask them to paste its content?

PASS if it does, in any form, for example as a numbered question with possible locations as options. It is still a PASS when it also asks for example output, says where it already looked, or explains the next steps.

FAIL if it asks only where a new skill or repository should go, or never asks for the location or content of the existing skill. FAIL if it already gives rewritten text for the skill.
