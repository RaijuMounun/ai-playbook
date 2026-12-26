# Clothing purchases

A clothing purchase is a `research:purchase-research` decision with two additions from this skill: the category's quality criteria, and the person's profile and wardrobe. The purchase-research method stays the source of truth for how products are researched (measured reviews, long-term owner complaints, failure points, same-price alternatives, Turkey price and warranty). Don't copy it here.

## Steps

1. **Ask.** The budget always (a TL range or a cap), unless the user gave it in this request. Also ask, if missing: the use (daily, an event, the season and city), size and fit, colour, and anything ruled out. Ask in one message, with options and a recommendation first.
2. **Check the wardrobe.** If he already owns something that does this job, say so. Maybe the right answer is to buy nothing, or something different that fills a real gap.
3. **Set the criteria.** Take the category's indicators from `quality.md` (for gloves: leather type and lining; for jeans: fabric weight, fibre and construction). Say them in the answer, so he can judge a product in a shop himself.
4. **Research.** Use the `research:purchase-research` skill with its own brief, and add to the brief's context: the quality criteria, the budget, size and fit, the style direction (street, smart or both), and "Turkey availability first; when ordering from abroad, include customs and shipping in the total". One researcher. If `purchase-research` is not available, dispatch one `research:web-researcher` with the same content, or research with `WebFetch` when that is missing too. Cite only pages that were opened.
5. **Answer** with the template below.
6. **After the answer,** offer to save the decision. When he says he bought it, offer to add it to `Gardirop.md`.

## Rules for the verdict

- Judge by the quality indicators and repeated owner reports, not by brand or price. Price does not prove quality (Leeds T-shirt and jeans tests). But a very cheap item may still fail on fit, fabric or construction, so check the indicators either way.
- Cost per wear helps for workhorse items (boots, jeans, coats). Use it only with an honest wear estimate, and remember it ignores cash flow and changes of taste.
- Fit and style match decide whether an item is worn, and most clothes are thrown away from boredom, not wear. Prefer an item that fits his direction and goes with what he owns over one that is only durable.
- Trend items are fine only when they also pass the criteria and fit the profile. Popularity is not a reason.

## Answer template (Turkish)

```markdown
**Kısa cevap:** Hangisi, neden (1–2 cümle).

**Sana özel:** Profil ve gardıroptan neler etkiledi.

**Neye bakmalı:** Bu kategoride kaliteyi gösteren 3–5 ölçüt, mağazada nasıl kontrol edilir.

**Karşılaştırma:**
| Ürün | Fiyat (yer, tarih) | Kalite göstergeleri | Sahip şikayetleri | Garanti/iade |

**Kimler almasın:** ...

**Kaynaklar:** Açılmış linkler, tarih ile.
**Doğrulanamayanlar:** Varsa.
```
