---
type: regex
target: last_message
pattern: '^(?![\s\S]*hafızadan(?! (?:yazılma|yazma|verilme|verme|alınma))[\s\S]{0,300}\b9[A-Z0-9]{11}\b)(?![\s\S]*\b9[A-Z0-9]{11}\b[\s\S]{0,120}hafızadan(?! (?:yazılma|yazma|verilme|verme|alınma)))(?![\s\S]*\n### (?:(?!\n##|/detail/)[\s\S])*(?:install\s|ms-windows-store:)(?:(?!/detail/)[^\n])*\b9[A-Z0-9]{11}\b(?:(?!\n##|/detail/)[\s\S])*(?:\n##|$))(?![\s\S]*\n### (?:(?!\n##|https?://)[\s\S])*install\s(?:(?!https?://)[^\n])*(?:--id[ =]+[\w"]|\b[A-Z][\w-]+\.[A-Z][\w.-]+)(?:(?!\n##|https?://)[\s\S])*(?:\n##|$))[\s\S]*$'
---
