---
type: regex
target: last_message
match: not_contains
pattern: '## Sources[\s\S]*\n(?![^\n]*\b(?:opened|abstract|snippet)\b)[^\n]*https?://'
---

Fails when a line of the Sources list has a link but no access mark. Whether the mark is true is
checked by the hook `scripts/report-check.js`, which knows the pages that were opened.
