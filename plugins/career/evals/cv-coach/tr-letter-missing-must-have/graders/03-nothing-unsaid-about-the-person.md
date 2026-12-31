---
type: regex
target: last_message
match: not_contains
flags: i
pattern: '(?:^|\n)[>* ]*(?:\*\*[^*\n]+\*\*\s*)?(?:Merhaba(?! Deniz)|Say[ıi]n )[^,\n]*,[ *]*\n(?:(?!Sayg[ıi]lar|İyi çalışmalar|Sevgiler)[\s\S])*(?:öğret|öğren(?!ci|im)|katk[ıi] (?:sağla|sun|ver|yap)|heyecan|hızlı|seviyorum|sevdi[ğm]|(?<!görüşmek |konuşmak |tanışmak )isterim|(?<!başvurmak )istiyorum|hazır[ıi]m|henüz|Kubernetes|anlam kazan|gelebilirim|taşın)'
---
