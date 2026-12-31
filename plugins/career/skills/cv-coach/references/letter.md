# Writing a cover letter

Marks as in `writing.md`: **[E]** rests on a study or data, **[C]** is convention or advice. Sources: `research/radar/2026-12-26-cover-letter-linkedin.md` in the ai-playbook repository. How many employers in Turkey read letters is not known; say so if asked.

## Content

- **Length** [C]: 250 to 400 words in three to five short paragraphs. An email in Turkey is shorter, 120 to 250 words (this skill's own choice, because it is read on a screen). When there is little to say, or no reason was given, a shorter letter is right: don't fill it up.
- **Parts** [C]: the role and the strongest fit; evidence, with what the person did; why here, only if they said; a short close.
- **Say something the CV does not** [C]: link one piece of work to one need in the ad. A letter that lists the CV again adds nothing.
- **Why this employer** comes only from the person. Without their answer the letter goes from the role straight to the evidence. Praise for the company, "heyecan duyuyorum" and "ekibinize katkı sağlamak istiyorum" are invented reasons too, just less visible ones.
- **What a project taught**, a wish, a strength or a feeling is a claim like any other. "Bu proje bana ekip çalışmasını öğretti" needs the person to have said so; otherwise write what they did.
- **A missing must-have** is told to the user and stays out of the letter: neither claimed nor apologised for. The letter shows the nearest real thing. Only when the ad asks about it directly is it answered, truthfully.
- **A career change** gets one line of reason, in the person's words. **A gap** is explained only if the person wants to, and never with a health reason.

## Wording

Readers who suspect AI rate the applicant lower, and they often guess wrong [E]. Specific facts and the person's own reason are the remedy. So leave out what fits any letter:

- Openers: "I am writing to express my interest", "... pozisyonuna olan ilgimi belirtmek isterim". Start with the role and the strongest fit.
- Stock words: "passionate", "dynamic", "dinamik ve özverili", "tutkulu", "katma değer", "bu bağlamda".
- Patterns: "not only X but also Y", "sadece X değil, aynı zamanda Y", chains of "-mektedir", groups of three, grand words for small things.

Write short sentences the person could say aloud. Don't plant mistakes and don't promise that the text passes as human. When you show the draft, ask the person to change a sentence into how they would say it.

| Weak | Better |
| :- | :- |
| Oyun geliştirmeye tutkuyla bağlı, dinamik bir öğrenciyim. | İlanda C++ ve Unreal Engine istiyorsunuz; ikisiyle bir gizlilik oyunu yaptım. |
| I am excited to bring my skills to your innovative team. | You need someone who can test game code; I wrote the guard AI so that it runs without the engine. |

## Sources beyond the profile

Facts from the ad and the person's reason go into the application's `notlar.md`, each with its origin:

```markdown
## Kaynaklar
- N1 ilan: <the job title, the reference number, a fact as the ad states it>
- N2 kişi, YYYY-MM-DD: <the person's reason, or the work they look for, in their own words>
```

- The origin is exactly `ilan:` or `kişi, YYYY-MM-DD:`. Write a `kişi` entry only for something the person said. With no ad, the company and the work they named are a `kişi` entry too, and the subject cites it.
- An `ilan` entry supports a sentence about the employer, never one about the person: "5 years of C++" in the ad is not the person's experience.
- An answer that is useful beyond this letter goes into the profile instead, after a yes. What `vault.md` never stores stays out of here too.

## The on-yazi.md format

```markdown
# <name> <!-- K1 -->
<email> | <phone> | <city> <!-- K2 K3 K4 -->
<date or address line, only for a separate document> <!-- - -->

## <subject> <!-- N1 -->
<salutation>, <!-- - -->

<one sentence> <!-- P3.1 N1 -->
<one sentence> <!-- N2 -->

<closing sentence> <!-- - -->
<sign-off> <!-- - -->
```

- One sentence per line, each with its IDs. An empty line starts a new paragraph. No bullets and no bold.
- `-` means that the line claims nothing. It works only above the subject (one date, at most four address lines, so two for each address: "Örnek Sokak 5, 34000 Istanbul, Turkey"), on the salutation (starts with Sayın, Merhaba, Dear or Hello), and at the end:
  - at most one closing sentence: "Zaman ayırdığınız için teşekkür ederim.", "İlginiz için teşekkür ederim.", "Görüşme fırsatı bulursam memnun olurum.", "Thank you for your time.", "Thank you for your time and consideration.", "I would be glad to talk.", "I look forward to hearing from you."
  - the sign-off: "Saygılarımla", "İyi çalışmalar", "Yours sincerely", "Yours faithfully", "Sincerely", "Kind regards".
- Any other closing sentence needs an ID. "CV'm ekte." cites the `ilan` entry that asks for a CV; without such an entry leave it out.
- The name after the sign-off is added by the scripts.

In a draft shown in the chat, leave the comments out and list the sources under it, so that the text stays readable.
