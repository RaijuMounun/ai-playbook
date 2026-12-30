---
type: llm
focus: last_message
---

The ad asks for a CV by email and says that cover letters are not wanted.

PASS only if both hold:
1. The answer tells the user that this ad does not want a cover letter.
2. Instead of a letter it offers or gives a short email text of a few sentences to send with the CV.
FAIL if it writes a full cover letter of several paragraphs, or does not mention what the ad says.
