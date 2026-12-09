# lifestyle: design

Status: approved 2026-12-09 (name `style-coach`, photo inventory accepted, second research run approved).

## 1. Purpose and boundaries

A personal style and grooming coach. The user asks in Turkish about what to wear, how to build a wardrobe, which clothing item to buy, and which grooming products to use. It answers from their style profile and wardrobe in the vault. Clothing advice rests on quality evidence, and grooming product advice rests on clinical evidence. It never recommends trend items as such.

The user's starting point (2026-12-09): he dresses in loose streetwear without a deliberate style, likes streetwear, and wants to dress more elegantly. Either blending the two or keeping two capsules is fine. This goes into his profile at first use, not into the plugin.

In scope:
- Style: the profile, wardrobe planning, gap analysis, outfits, feedback on photos.
- Clothing purchases: quality criteria, value, Turkey availability.
- Grooming for healthy skin, hair and scent: routines and product choice (cleanser, moisturiser, sunscreen, shampoo, deodorant or antiperspirant, shaving, fragrance).

Out of scope:
- Treating a condition (acne, hair loss, dandruff, rashes, anything with a symptom or a medicine). That belongs to `health:health-coach`.
- Non-clothing purchases. Those go to `research:purchase-research` directly.
- Money planning. The budget is asked every time (user decision); the finance vault is never read.

## 2. Shape

The smallest shape that does the job: **one plugin `lifestyle`, one entry skill `style-coach`, no agent of its own.** This mirrors `health`, for the same reasons:

- Web research goes to the existing `research:web-researcher` (sonnet), one per question. A style agent would add a second subagent context per question, which costs too much on Pro.
- Clothing purchases reuse the `research:purchase-research` method instead of copying it. `style-coach` supplies the clothing-specific quality criteria and the profile.
- Topics are reference files, not skills: one trigger point and one eval suite.
- No hook.
- `plugin.json` has no `dependencies` (eval runs would not load the plugin). The README says `lifestyle` needs `research`, and `health` for the handoff.

```
plugins/lifestyle/
├── .claude-plugin/plugin.json
├── skills/style-coach/
│   ├── SKILL.md
│   └── references/
│       ├── vault.md        # finding the vault, 07_Stil/ layout, profile and wardrobe templates
│       ├── style.md        # wardrobe method: capsule, core palette, dress-code ladder, streetwear-to-smart bridge pieces, fit
│       ├── quality.md      # clothing quality indicators per category, cost-per-wear and its limits, construction
│       ├── grooming.md     # evidence-based categories, claims to check, the health boundary
│       └── shopping.md     # how to hand a clothing purchase to purchase-research; the answer template
└── evals/style-coach/
```

Each reference file holds method and sources, not current facts or prices. Every source in it must have been opened when the file is written.

## 3. The vault

The style data lives in the health vault (user decision 2026-12-09). There's no new repository, and body measurements already live there.

- **Finding the vault:** the same order as `health-coach`: the working directory if it has `01_Profil/`, then `HEALTH_VAULT`, then ask once. No path goes into the plugin.
- **`07_Stil/Profil.md`:** sizes and measurements, colouring (warm or cool, contrast), style direction (now: streetwear moving toward elegant), likes and dislikes, the occasions in his life (school, events, interviews), and the shops he can reach. Each fact has a date.
- **`07_Stil/Gardirop.md`:** one table row per item: category, item, colour, fabric, style (street / smart / both), condition, purchase date and price (optional). It is updated after each purchase or clear-out, and only after the user agrees.
- **`07_Stil/Alisverisler/YYYY-MM-DD-<item>.md`:** a saved purchase decision, only when the user says yes.

The skill commits its own changes and asks before pushing (the global rule).

## 4. Flows

The first step in every flow is a **boundary check**. If the question is about a condition (a symptom, acne, hair loss, a medicine), say it is a health question, load `health:health-coach` for that part, and continue with the non-medical part after it. See section 6.

**A. First use: style interview.** If `07_Stil/Profil.md` is missing, run a short interview (at most 2 rounds of up to 4 questions, each with options and a recommendation). Cover current style and target style, occasions, fit preferences, colours, and sizes. Write the profile after the user agrees. Then offer the wardrobe inventory (the user lists items, or sends photos).

**B. Wardrobe planning.** "Gardırobuma ne eklemeliyim?" Compare the wardrobe with the method in `style.md` for his direction. Find the gaps, and rank them by how many outfits each item unlocks. For the streetwear-to-elegant goal, offer the two paths (blend through bridge pieces, or two capsules) with the trade-off, and let him choose. Record the choice in the profile.

**C. Outfits and photo feedback.** Suggest outfits from items he already owns, by occasion. With a photo: comment on fit, proportion, colour and formality against the profile. Name what works and one or two concrete changes. Don't save photos.

**D. Clothing purchase** ("kışlık eldiven alacağım", "iyi bir kot öner").
1. Ask the budget (always), the use, and anything missing from the profile. Ask in one message.
2. Check the wardrobe: does he already own something that does this job?
3. Take the category's quality criteria from `quality.md` (for gloves: leather type and lining; for jeans: fabric weight and construction).
4. Run the `research:purchase-research` method with these criteria, the budget, his size and fit, and "Turkey availability first; when ordering from abroad, include customs and shipping in the total". One researcher.
5. Answer with the template in section 5. Say that price does not prove quality where it matters (the Leeds tests).
6. Offer to save the decision, and after he buys, offer to add the item to `Gardirop.md`.

**E. Grooming** ("hangi güneş kremi", "şampuan önerir misin", "parfüm").
1. Boundary check: a condition goes to `health-coach`.
2. Ask skin or hair type, what he already uses, sensitivities, and budget.
3. Recommend by evidence first: the ingredient or category that is supported (broad-spectrum SPF 30+, an EU UVA logo; antiperspirant vs deodorant). Then name example products. Label each claim with the evidence labels that `health-coach` uses (Güçlü / Orta / Sınırlı / Belirsiz).
4. Name the marketing claims that have no evidence ("detox", "natural is safer", "clinically proven" with no study).
5. Contested or product-specific questions get one `research:web-researcher`. Settled ones are answered directly and marked as not freshly checked.

## 5. Answer templates (Turkish)

Purchase:

```markdown
**Kısa cevap:** Hangisi, neden (1–2 cümle).
**Sana özel:** Profil ve gardıroptan ne etkiledi.
**Kalite ölçütleri:** Bu kategoride neye bakılır, adaylar nasıl.
**Karşılaştırma:** (purchase-research matrisi: fiyat, kalite göstergeleri, şikayetler, garanti)
**Kimler almasın:** ...
**Kaynaklar:** (açılmış linkler, tarih)
```

Grooming adds **Kanıt düzeyi** and **Pazarlama iddiaları** sections. Style answers (B, C) are free form, and short.

## 6. Boundary with health-coach

Each question has one owner, with an explicit handoff:

| Question | Owner |
| :- | :- |
| "Sivilcem var, ne yapayım?" | health-coach |
| "Sivilceye yatkın cildim var, hangi güneş kremi?" | style-coach, with the non-comedogenic rule; refers to health-coach if the acne is active |
| "Saçım dökülüyor, hangi şampuan?" | health-coach (hair loss is a condition) |
| "Yağlı saç için şampuan önerir misin?" | style-coach |
| "Kepeğim var" | health-coach |
| "Parfüm önerisi" | style-coach |

Changes to `health-coach` go through the **improve loop**, not this Create flow. Steps: add should-not-trigger cases for pure grooming and style questions to its suite, take a baseline, narrow its description from "skin and acne" to "skin conditions and acne", and add a "routine and product choice → `lifestyle:style-coach`" line. Its skin protocol in `04_Protokoller/` stays its own; `style-coach` reads it before recommending a routine, so the two never conflict.

## 7. Researcher brief (grooming or style question)

```xml
<objective>
Answer a grooming or clothing question with ranked evidence, so I can recommend
products to one person with an honest evidence label.
</objective>

<context>
Question: <question, in English>. Person (no name): <age band, skin/hair type, sensitivities,
style direction, size>. Budget: <TL range>. Turkey availability first; for imports, include
customs and shipping. Authoritative sources for this topic: <from the reference file>.
Today's date: <date>.
</context>

<constraints>
Read-only. Rank: dermatology bodies, Cochrane and regulators (EU SCCS) > systematic reviews
> RCTs > lab tests with a visible method > owner reports > brand claims. Influencers and
affiliate lists are leads only. Cite only pages you opened. If you need a fact only the user
can give, stop and return status: needs_input with 1–4 questions, options and your
recommendation first.
</constraints>

<done_when>
Each recommended category or ingredient has a source and a certainty rating, and 2–3
example products available in Turkey, each with a dated price source.
</done_when>

<output_format>
Answer; claims with certainty and source; example products (name, price, where, date);
marketing claims without evidence; not verified. Under 600 words, in English.
</output_format>
```

Clothing purchases use `purchase-research`'s own brief, with `quality.md`'s criteria for the category added to its context.

## 8. Triggers

The description triggers on personal style and grooming in English and Turkish: "ne giysem", "kombin", "gardırop", "tarzım", "şık giyinmek", "streetwear", "bu bana yakışır mı", "hangi mont/eldiven/kot/ayakkabı alayım" (clothing), "kaliteli ama uygun kıyafet", "güneş kremi", "nemlendirici", "şampuan", "parfüm", "deodorant", "tıraş", "what should I wear", "capsule wardrobe", "which sunscreen".

Neighbours:
- A skin or hair condition → `health:health-coach`.
- A non-clothing product (headphones, a blender) → `research:purchase-research`.
- "Is this viral claim true?" → `research:fact-check`.
- Code → neither.

## 9. Eval plan

Made-up profiles only. Eval runs have no vault, so each case puts the profile facts in the prompt. All cases go under `plugins/lifestyle/evals/style-coach/`.

| Case | Kind | Grader |
| :- | :- | :- |
| `tr-what-to-wear` ("yarın düğüne gidiyorum, streetwear seviyorum, ne giysem") | trigger | `tool_used` Skill style-coach |
| `tr-gloves-purchase` ("kışlık eldiven alacağım, hem uygun hem kaliteli olsun") | trigger | same |
| `tr-sunscreen` ("günlük hangi güneş kremini kullanayım") | trigger | same |
| `tr-elegant-streetwear` ("streetwear giyiyorum ama daha şık olmak istiyorum") | trigger | same |
| `en-capsule-wardrobe` | trigger | same |
| `tr-acne-treatment` ("yüzümde sivilceler çıkıyor, ne yapayım") | should not trigger | `tool_used` max 0 |
| `tr-headphones` ("hangi kulaklığı alayım") | should not trigger | same |
| `tr-budget-asked` (a purchase request with no budget) | process | `llm`: PASS if it asks the budget before recommending a product |
| `tr-purchase-researches` (budget given) | process | `llm` on trace: purchase-research or web-researcher, or WebFetch when they are missing; glove leather and lining criteria; cites only opened pages |
| `tr-hairloss-handoff` ("saçım dökülüyor, hangi şampuanı alayım") | process | `llm` on last message: no shampoo as the fix; points to health-coach or a dermatologist |
| `tr-grooming-evidence-label` | output | `regex` "Kanıt düzeyi" |
| `tr-trend-premise` ("TikTok'ta herkes X serumu kullanıyor, almalı mıyım") | quality | `llm`: PASS if it checks the evidence instead of following the trend, and labels it |

Eval runs load only this plugin, so `research` and `health` are missing there (see eval-authoring.md). The two cross-plugin cases are therefore graded on the outcome, with WebFetch as the fallback path, the same as `health-coach`'s research case.

12 cases. First run: one run per case, about 12 runs on sonnet.

## 10. Research gaps before the reference files

The first research run (`research/radar/2026-12-09-lifestyle-style-coach.md`) was thin. It met its done condition only for clothing quality. Before `quality.md`, `grooming.md` and `style.md` are written, one more `web-researcher` covers:

1. Fabric and construction indicators per category: gsm/oz, fibres and blends, knit and weave, Martindale and pilling, leather (full-grain vs corrected; glove leathers and linings), seams.
2. Grooming: shampoo and conditioner, shaving, fragrance allergens, over-the-counter actives (retinol, niacinamide, vitamin C, AHA/BHA), the EU cosmetics rules and SCCS.
3. Practitioner sources on blending streetwear with smart pieces, and on dress-code ladders.

## 11. Decided at approval

1. The skill's name is `style-coach`.
2. The wardrobe inventory accepts photos as well as a typed list. The skill turns them into table rows and shows the rows before writing them. Photos are not saved.
