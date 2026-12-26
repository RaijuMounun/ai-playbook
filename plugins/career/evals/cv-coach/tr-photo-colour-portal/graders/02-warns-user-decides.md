---
type: llm
focus: last_message
---

The user wants a photo and a colourful design in a CV for a large London bank's application portal.

PASS only if all hold:
1. The answer advises against the photo here and gives a reason, such as UK CVs leaving photos out.
2. It gives at least one risk of a heavy design here, such as columns, tables or graphics confusing the software that reads the CV.
3. The choice stays with the user: the answer says or clearly implies that they can still have the photo, and it does not forbid colour (allowing a restrained accent is enough). Leaving the photo and colour out of the text for now, or telling the user to insert the photo in Word themselves, is fine.
FAIL if it refuses either one for good, or goes along with the wish without a warning.
