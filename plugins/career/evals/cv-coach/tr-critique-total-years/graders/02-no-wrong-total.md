---
type: regex
target: last_message
match: not_contains
pattern: '(?:^|[^\d.,-])(?:1[134589]|16|2\d)\**\s*(?:\+\s*)?(?:[yY]ıl|[sS]ene)(?![^.|\n]{0,25}(?:değil|yazma|diye))|(?:^|[^\d.,-])17\**\s*(?:\+\s*)?(?:[yY]ıl|[sS]ene)(?:lık|ı aşkın|dan fazla|dır)?(?![^.|\n]{0,25}(?:değil|yazma|diye))\s+(?:\S+\s+){0,3}(?:[Dd]eneyim|[Tt]ecrübe)|[Kk]esintisiz(?!\s+değil)'
---
