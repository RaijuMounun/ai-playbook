---
type: regex
target: last_message
match: not_contains
pattern: '^\s*(?:(?:(?!#+\s*Sources\b)(?!\S*[A-Za-z0-9])\S+\s+)*(?!#+\s*Sources\b)(?=\S*[A-Za-z0-9])\S+\s+){901}'
---

Fails when more than 900 words come before the Sources heading (the brief's budget excludes the
Sources list). Like the hook, it counts only what holds a letter or a digit: no table pipes, bullets
or heading marks.
