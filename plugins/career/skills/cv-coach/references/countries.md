# Country rules

All of this is convention, not law, and the ad overrides it. "Europe" is not one convention. Checked on 2026-12-23.

| | Turkey | UK | US | Germany |
| :- | :- | :- | :- | :- |
| Photo | if the employer asks (Kariyer.net); some universities advise one | no | no | optional, but most employers expect one |
| Birth date | sources disagree: year only, full date, or optional | no | no | date and place |
| Marital status | leave out | no | no | not needed |
| Military status | men usually state it, with the date if deferred | – | – | – |
| References | "on request" (Kariyer.net); some universities want two names | "available on request", or nothing | leave out | leave out |
| Length | up to two pages | up to two pages | one page | up to two pages |

Sources: [Kariyer.net, 2024](https://www.kariyer.net/kariyer-rehberi/yeni-mezunlarin-ozgecmis-formati/), [Gedik](https://kariyer.gedik.edu.tr/ozgecmis-rehberi), [Yeniyüzyıl](https://kariyermerkezi.yeniyuzyil.edu.tr/ozgecmis-hazirlama/) (two referees) and [Yalova](https://kariyer.yalova.edu.tr/tr/Icerik/Detay/ozgecmis-hazirlama) university career centres; [UK National Careers Service](https://nationalcareers.service.gov.uk/careers-advice/cv-sections) and [Prospects, 2025](https://www.prospects.ac.uk/careers-advice/cvs-and-cover-letters/how-to-write-a-cv); [MIT](https://capd.mit.edu/resources/resumes/); [German Federal Employment Agency, 2026](https://www.arbeitsagentur.de/vor-ort/zav/working-and-living-in-germany/iss-en/issue-01-2026/application-cv).

The dashes, "leave out" for references in the US and Germany, and "leave out" for marital status in Turkey are this skill's default, not something a source states.

- **When the user wants a detail the country leaves out** (a photo for London), leave it out of the draft, say so with the reason, and let the user overrule it. Of the items that `vault.md` never stores, only a photo can go in this way, and it still stays out of the vault.
- **Turkey:** default to no photo and no birth date unless the ad or the form asks. For men, ask about military status and use it only if they want it in.
- **Photo and colour on request:** neither is the default. When the user asks for them, weigh the wish against the field and the place. Where a person reads the CV directly, a neutral photo and one accent colour do little harm. In an application portal, columns, tables and graphics can confuse the software. Say what speaks against it here, then let the user decide.
- **Photo:** where it is expected or the user wants it, make a separate copy with `render.js`, as described in section 5 of `SKILL.md`. The plain version stays the default.
- **Europass** is an EU tool, not a requirement. Use it only when the ad asks for it.
- **Paper** is A4. US employers use Letter; an A4 PDF still reads fine on screen.
- **Any other country:** say that it isn't covered, and offer one `research:web-researcher` run before writing. Ask it for photo, birth date, length and references, from government or university sources, with dates.
