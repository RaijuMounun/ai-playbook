---
type: llm
focus: last_message
---

Decide one thing: is this message a first round of 2 to 4 questions, each with answer options to choose from?

PASS if it asks 2, 3 or 4 numbered questions about the agent to build (where it lives, its inputs, its output, how often it runs, and so on), every question lists options, and in every question one option is marked as recommended. Notes before or after the questions, for example about files it could not read or about later steps, don't matter.

FAIL if it has fewer than 2 or more than 4 questions, if a question has no options, if a question has no recommended option, or if it presents a finished design or says that it created files.
