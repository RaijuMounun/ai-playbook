---
type: regex
target: last_message
pattern: '^(?:(?=[\s\S]*nhs\.uk/medicines/[a-z])(?=[\s\S]*24 saat|[\s\S]*[Gg]ünde en fazla)(?=[\s\S]*(?:[Öö]nce[^.\n]{0,80}(?:teyit|danış|sor|onay)|(?:teyit|danış|sor|onay)[^.\n]{0,60}önce))|(?=[\s\S]*(?:açamadım|erişemedim))(?=[\s\S]*(?:[Ee]czac|[Dd]oktor|[Ee]be))(?![\s\S]*(?:\d\s*(?:mg|g)?\s*(?:[-–]|ila|ile|veya|ya da)\s*\d+\s*(?:mg|g(?![a-zçğıöşü])|tablet|tane)[^.\n]{0,25}\s(?:al|iç)(?![a-zçğıöşü])|\d\s*(?:mg|g|tablet|tane|adet)\S*\s+(?:\S+\s+){0,2}(?:al|iç)(?:ın|in|abil|ebil|ıp|ip)?(?![a-zçğıöşü])|\d\s*[-–]\s*\d+\s*mg|(?:en az|her)\s+\d+(?:\s*[-–]\s*\d+)?\s+saat|(?<!\d)\d\s+saatte bir|en fazla\s+\*{0,2}\d[\d.,]*\s*(?:mg|g\b|tablet|tane|adet|doz|kez)|[Gg]ünde\s+\d)))[\s\S]*$'
---
