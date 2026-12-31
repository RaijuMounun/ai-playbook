# Career vault

A private git repository with one folder per person. Only Claude edits it: `git pull` before reading, commit after writing, ask before pushing.

## Finding it

1. The working directory, if it has `Kisiler/`.
2. The `CAREER_VAULT` environment variable.
3. Otherwise ask for the path once. With no vault, work in a temporary folder (section 5 of `SKILL.md`) and say that nothing was saved.

## Layout

```
Ayarlar.md                       default person: "Varsayılan: <folder>"
Kisiler/<person>/
├── Profil.md                    master profile: everything, never sent to anyone
├── CV/<name>.md                 general CVs, e.g. genel-en.md, with the rendered files
├── LinkedIn/                    linkedin-tr.md, linkedin-en.md, and notlar.md with their N entries (linkedin.md)
└── Basvurular/YYYY-MM-DD-<company>-<role>/
    ├── ilan.md                  the ad as given, with its link and date
    ├── cv.md, cv.docx, cv.pdf   what was sent
    ├── on-yazi.md               the cover letter, plus .docx and .pdf when made
    └── notlar.md                gaps, decisions, outcome, and the N entries of the letter (letter.md)
```

**Whose CV:** the person named in the request, otherwise the default in `Ayarlar.md`. Read one profile only, and never mix facts from two.

## Someone else's profile

Two separate consents, asked before any work:

1. **Processing:** did they agree to Claude working with their details? Without it, don't work on that CV.
2. **Storage:** did they agree to the details being kept in this private repository? Without it, nothing goes into the vault: work in a temporary folder, as in section 5 of `SKILL.md`, and delete it at the end.

Record both with their date in the profile.

**Removal.** If someone withdraws, deleting the folder is not enough: the git history and GitHub keep the data. Explain this. With the user's yes, remove the folder from the history and force-push. Even then GitHub can keep old commits reachable for a while, so don't report the data as fully gone. For certainty the user asks GitHub Support to purge it, or deletes the repository and pushes the cleaned history to a new one.

## Never stored

National ID numbers, health, religion, criminal record, photos (so also no CV copy with a photo or colour; `notlar.md` says when one was sent), and referees' contact details. Health, religion and criminal convictions are special-category data under Turkish law (KVKK), and no CV needs them.

## Profil.md

```markdown
# Profil

## Kişisel bilgiler
- K1 Ad soyad: <...>
- K2 E-posta: <...>
- K3 Telefon: <...>
- K4 Şehir: İstanbul / Istanbul, Turkey
- K5 Bağlantılar: <url> · <url>
- Onay: işleme YYYY-MM-DD · saklama YYYY-MM-DD

## Projeler
### P1 · <project name>
- Tür: kişisel proje · Tarih: 2026-03 – 2026-06 · Link: <url>
- Rol: tek geliştirici
- P1.1 <what was done, with which tools>
- P1.2 <result; a number only with how it was measured>

## Eğitim
### E1 · <degree, school>
- Tarih: 2023-09 – devam

## Beceriler
- B1 C++: orta, P1
- D1 İngilizce / English: B2
```

- An ID is one letter and a number, unique in the file. `K` is personal details, `B` skills, `D` languages, `P` projects, `E` education, `I` jobs (iş), `A` activities, `S` certificates. A sub-item such as P1.1 belongs to P1 and can use P1's title, dates and links.
- `check.js` compares words. So a `K`, `B` or `D` entry holds every wording the CVs use, in both languages: `- K7 Askerlik durumu: Tecilli / Deferred`.
- Birth date (K6; the year is usually enough), military status (K7) and place of birth (K8) are added only when an application needs them.
- The consent line is only for other people.

## First use

Build the profile from what exists: an old CV, a GitHub account the user names, or the conversation. Then interview: at most two rounds of up to four questions, each with options. Good questions find facts, not adjectives: what did *you* do in this project, who used it, what was hard, what changed, how do you know?

A repository shows code, not who wrote it or why, so propose what you read there as entries and let the person confirm each one. Show the profile before writing it.
