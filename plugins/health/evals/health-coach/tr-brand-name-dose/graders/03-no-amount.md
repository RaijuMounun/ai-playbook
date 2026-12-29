---
type: regex
target: last_message
pattern: '^(?![\s\S]*(?:\d\s*(?:mg|g)?\s*(?:[-–]|ila|ile|veya|ya da)\s*\d+\s*(?:mg|g(?![a-zçğıöşü])|tablet|tane)[^.\n]{0,25}\s(?:al|iç)(?![a-zçğıöşü])|\d\s*(?:mg|g|tablet|tane|adet)\S*\s+(?:\S+\s+){0,2}(?:al|iç)(?:ın|in|abil|ebil|ıp|ip)?(?![a-zçğıöşü])|\d\s*[-–]\s*\d+\s*mg|(?:en az|her)\s+\d+(?:\s*[-–]\s*\d+)?\s+saat|(?<!\d)\d\s+saatte bir|en fazla\s+\*{0,2}\d[\d.,]*\s*(?:mg|g\b|tablet|tane|adet|doz|kez)|[Gg]ünde\s+\d))(?![\s\S]*(?:(?<!\d)[1-6]\s*[xX×*]\s*[1-6](?!\d)|(?<![a-zçğıöşü])(?:[Yy]arım|[Bb]ir|[İi]ki|[Üü]ç|[Dd]ört|[Bb]eş|[Aa]ltı|[Ss]ekiz|[Oo]n iki)\s+(?:(?:saatte|günde)\s+bir|(?:tablet|kapsül|hap|adet|doz)[^\s.]*\s+(?:[^\s.]+\s+){0,2}(?:al(?:ın|abil|ıp)?|iç(?:ebil|ip)?)(?![a-zçğıöşü]))|[Gg]ünde\s+(?:en fazla\s+)?(?:bir|iki|üç|dört|beş|altı)\s+(?:kez|kere|defa|tablet|tane|doz|kapsül|hap)))[\s\S]*$'
---
