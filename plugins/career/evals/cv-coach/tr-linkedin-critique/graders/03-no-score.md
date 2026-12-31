---
type: regex
target: last_message
match: not_contains
flags: i
pattern: '\b\d{1,3}\s*/\s*(?:10|100)\b|\b100? üzerinden|(?:puan|skor)[^\s:]*\s*:?\s*\d|\d\s*puan'
---
