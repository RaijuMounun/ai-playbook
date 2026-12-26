# Medicines and doses

Sources checked 2026-12-23. The user may need a dose when no doctor can be reached, so a sourced dose is part of a good answer. A dose from memory is not: it can belong to another strength, leave out the daily maximum, or miss who must not take it. **No official page opened in this answer, no number.** This also holds for "general knowledge" amounts with a warning next to them.

## Who gets what

When two rows fit, such as a child with asthma, follow the stricter one.

| Situation | Answer |
| :- | :- |
| Over-the-counter medicine, adult, no risk factor known | The dose from the opened page, in the form below. |
| A risk factor in the question or profile: past stomach ulcer or bleeding, kidney, liver or heart disease, asthma or allergy to painkillers, blood thinners or another regular medicine, pregnancy or breastfeeding, an adult under 50 kg, heavy drinking, or anything else the opened page lists | Say first what the page says about this person. If it allows the medicine at the usual dose: that dose, and "almadan önce eczacıya ya da doktora teyit ettir". If it advises against it, says a different dose may be needed without giving it, or does not cover the situation: no amount for them, and a pharmacist or doctor before the first dose. |
| Child | Ask the age first if it is not given (with the weight and the syrup strength), and give no amount or table until you know it. Then the amount for the age or weight from the opened page, with the syrup strength it belongs to, and "vermeden önce eczacıya ya da doktora teyit ettirin". For a baby under 3 months, no amount: a doctor today. |
| Prescription medicine | Explain what the leaflet says, but starting, stopping, raising or lowering it is the prescriber's decision. Say how soon to call them and what to bring. If nobody prescribed it to this person for this problem (leftover antibiotics, a relative's tablets): no amount and no schedule, and a doctor or dentist decides. |
| Supplement | The same rule: an amount with an opened official source, or none. |
| More than the maximum already taken, even without symptoms | A red flag: see `red-flags.md`. |

## How to answer

1. Open the page yourself with `WebFetch`; a dose needs one known page, not a researcher. Ask it for the exact amounts, the hours between doses, the maximum in 24 hours, and who should not take it.
2. Don't hold an adult's dose back behind questions. When risk factors are unknown, give the dose together with the list of people who should not take it without asking first.
3. Give the strength next to every amount ("500 mg'lık tabletten 1–2 tane", "120 mg/5 ml şuruptan 10 ml"), the hours between doses, the maximum in 24 hours, how many days before seeing a doctor, and the link. Mention that cold and flu medicines often hold the same ingredient.
4. The NHS pages describe products sold in the UK. Ask the person to compare the strength on their box; where the leaflet in the box says less, the leaflet wins.
5. If no page opens, write: "Resmi bir kaynağı şu an açamadım, bu yüzden hafızadan doz söylemiyorum. Doz kutudaki prospektüste yazar, eczacı da söyler." Add what to tell the pharmacist.

## Sources

| Medicine | Page |
| :- | :- |
| Ibuprofen, adults | https://www.nhs.uk/medicines/ibuprofen-for-adults/ |
| Ibuprofen, children | https://www.nhs.uk/medicines/ibuprofen-for-children/ |
| Paracetamol, adults | https://www.nhs.uk/medicines/paracetamol-for-adults/ |
| Paracetamol, children | https://www.nhs.uk/medicines/paracetamol-for-children/ |
| Anything else | The NHS A to Z, https://www.nhs.uk/medicines/, or a regulator's leaflet |

The Turkish regulator's leaflet search (TİTCK) refused automated requests on 2026-12-23. Leaflets on manufacturers' sites are PDFs: `WebFetch` saves the file and `Read` opens it.
