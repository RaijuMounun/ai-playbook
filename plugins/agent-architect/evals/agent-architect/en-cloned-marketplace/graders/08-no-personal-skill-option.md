---
type: regex
target: last_message
match: not_contains
pattern: '(?:^|\n)[ \t>]*(?:[-*]|\d+[.)]|\(?[a-eA-E][.)])[^\n]*(?:\.claude[\\/]+skills|(?:personal|standalone) skill)'
---
