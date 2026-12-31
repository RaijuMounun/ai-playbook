# Writing LinkedIn profile text

Marks as in `writing.md`: **[E]** rests on a study or data, **[C]** is convention or advice, and **[L]** comes from LinkedIn's help pages. Sources: `research/radar/2026-12-26-cover-letter-linkedin.md` in the ai-playbook repository. No evidence says which headline or About wording gets people contacted, so promise nothing about being found.

## The texts

| Field | Limit | What goes in |
| :- | :- | :- |
| Headline (Başlık) | 220 | what the person does or studies, the strongest real skill, what they look for |
| About (Hakkında) | 2,600 | first person; the point in the first 200 characters, because the rest is folded; then one or two pieces of work, then what they look for |
| Experience (Deneyim) | 2,000 each | what they did in that job, with what, and what came of it |
| Projects (Projeler) | 2,000 each | the same for a project, called what it is: "kişisel proje", "2 kişilik proje" |
| Volunteering (Gönüllülük) | 2,000 each | clubs and volunteer work; an unpaid internship is a job and goes under Experience |
| Skills (Yetenekler) | - | one skill per line, only what the profile shows |

- The limits are characters, from third parties; LinkedIn shows the real one while pasting.
- A short About is fine: three to six short paragraphs of one to three sentences [C]. Don't fill it up.
- Bold, links and bullets with formatting don't survive the paste. Write an address out only where it helps, such as a playable demo.
- Leave out the phone number, home address, birth date, and anything an employer keeps confidential: customer names, internal figures, unreleased work. The email address goes in LinkedIn's own contact field.
- Wording as in `letter.md`: no "tutkulu", "dinamik", "passionate", "problem çözücü"; short sentences the person could say aloud.

| Weak | Better |
| :- | :- |
| Tutkulu Yazılım Geliştirici \| Problem Çözücü | Bilgisayar mühendisliği öğrencisi \| C++ ve Unreal Engine \| Staj arıyorum |
| Yeni teknolojiler öğrenmeyi seven, takım çalışmasına yatkın biriyim. | UE5 ve C++ ile tek başıma kısa bir gizlilik oyunu yaptım. |

## Language

- Work abroad or remote: English first, Turkish as the profile's second language. A search in Turkey only: Turkish.
- LinkedIn does not translate a profile; the second language is added on a computer [L].

## On the site

Tell the person what applies to them:

- **Before editing while employed:** turn off "Share profile updates", so that the network gets no notice [L].
- **Skills:** add the listed ones. Recruiter search filters on skills, job titles and location, among others [L]. No ranking is known.
- **Open to Work:** "All members" adds the photo frame and the current employer can see it. "Recruiters only" hides it from the current company's recruiters, without a guarantee [L].

LinkedIn bans tools and AI agents that change the site or automate activity [L]. That is why the person pastes the text in.

## The linkedin-tr.md and linkedin-en.md format

```markdown
# <name> <!-- K1 -->

## Headline
<one line> <!-- E1 B1 N1 -->

## About
<one sentence> <!-- P1.1 -->
<one sentence> <!-- P1.2 -->

<one sentence of the next paragraph> <!-- N1 -->

## Experience
### <title> | <employer> | <dates> <!-- I1 -->
- <what was done> <!-- I1.1 -->

## Projects
### <name> | <type> | <dates> <!-- P1 -->
<one sentence> <!-- P1.1 -->

## Skills
- <one skill> <!-- B1 -->
```

- The section names stay English in both languages: `Headline`, `About`, `Experience`, `Projects`, `Volunteering`, `Skills`. Leave out the ones that aren't needed. There is no contact line.
- One sentence per line, each with its IDs; an empty line starts a new paragraph.
- Under Experience every line cites the job it stands under (`I`), and no project (`P`) or activity (`A`).
- The work they look for, and anything else they said that is not in the profile, is an `N` entry in `LinkedIn/notlar.md`: `- N1 kişi, YYYY-MM-DD: <in their own words>`. The origin is the word `kişi`, not a name. Only things the person said; a job ad is no source here.
- `check.js` compares words, so a skill is written as the profile has it.
