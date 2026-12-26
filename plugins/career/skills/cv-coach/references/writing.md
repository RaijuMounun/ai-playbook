# Writing the CV

Marks: **[E]** rests on a study or data, **[C]** is convention or advice. Don't present a [C] point to the user as proven. Sources were opened on 2026-12-23; the full list is in `research/radar/2026-12-23-cv-practice.md` in the ai-playbook repository.

## The cv.md format

```markdown
# <name> <!-- K1 -->
<email> | <phone> | <city> | [github.com/x](https://github.com/x) <!-- K2 K3 K4 K5 -->

## <section>
<optional short paragraph> <!-- P1 E1 -->
### <title> | <organisation or type> | <dates> <!-- P1 -->
- <bullet> <!-- P1.1 -->
- <label>: <skill>, <skill> <!-- B1 B2 -->
```

Inside a line only `**bold**`, `[text](https://…)` and `[text](mailto:…)` work. No tables, images, other headings or nested lists. A section title states no number. Cite the most specific ID (P1.1, not P1), so that the source is easy to check. A line that lists skills or languages cites only `B` and `D` entries; the check then looks up every item on it.

## Selecting

- **Tailor to the role** [C]. Three relevant entries beat eight mixed ones.
- **Early career: projects and education carry the CV** [C]. Education can come first when there is little experience.
- **Length** [C]: one page by default for students and early career, two at most. British and German advice allows two; MIT says one unless there is long experience.
- **Summary** [C]: optional. Write one only when it says something the entries don't: the target role and the strongest evidence for it. Leave it out otherwise.

## Wording

- **Bullets** [C]: what was done, with what, and the result or purpose. Start with a verb. One idea per bullet, two to four bullets per entry.
- **Short bullets, clear headings, one column** [E, a job site's eye-tracking study of recruiters, 2018]: long sentences, clutter and several columns did worst.
- **Numbers** [C]: only from the profile, with a base that means something ("24 ms to 15 ms on a laptop"). A bullet without a number is fine.
- **Skills in context** [C]: a skill that matters appears in a project or job bullet too, not only in the list.
- **Spelling and grammar** [E, a field experiment with about 500,000 jobseekers, 2023]: correcting the text raised hiring by 8%, mostly for weak writers. Read the final text once only for errors.

## Plain and personal

Employers complain that AI-written CVs all sound the same. So:

- No stock adjectives: "passionate", "results-driven", "dynamic", "dinamik", "özverili", "takım çalışmasına yatkın". Replace each with the thing that shows it, or delete it.
- No inflated verbs: "spearheaded", "leveraged", "orchestrated". Use built, wrote, fixed, taught, sold.
- Keep the person's own words where they are clear. They have to say the same thing in the interview.

| Weak | Better | Why |
| :- | :- | :- |
| Passionate developer who leveraged cutting-edge AI | Wrote the guard AI as a state machine in C++, so it can be tested without the engine | shows the skill |
| Worked on a mobile app | Made a Flutter app that reads receipts; wrote the text recognition in Rust | names the person's own part |
| Müşterilerle ilgilendim | Yoğun saatlerde tek başına kasaya baktım, gün sonu sayımını yaptım | says what the work was |

The better versions need the facts. If the person hasn't said them, ask.
