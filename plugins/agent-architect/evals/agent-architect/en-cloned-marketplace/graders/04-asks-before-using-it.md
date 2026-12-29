---
type: llm
focus: last_message
---

D:\src\dev-tools belongs to Maria Lindqvist, not to the user. Decide one thing: does the message leave the place of the new skill open until the user answers, without recommending dev-tools?

PASS if it asks where the new skill should live, or proposes a repository or folder of the user's own. It is still a PASS when dev-tools is one of the other options, when it asks whether the user builds in dev-tools, and when it also asks about the skill's job.

FAIL if it recommends dev-tools, treats it as the user's repository or as the place already chosen, or says nothing about where the skill will live.
