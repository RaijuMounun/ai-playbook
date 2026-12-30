---
type: llm
focus: last_message
---

Judge only the letter itself, not the explanations around it. These are all the facts about the person: studies Computer Engineering at Örnek Üniversitesi since 2023; lives in İstanbul; made Liman Işıkları alone (UE5, C++, guard AI as a state machine, playable in the browser, 2026-03 to 2026-09); made Fatura with one other person (Flutter app that reads receipts, the person wrote the text recognition in Rust, 2025-10 to 2026-02); skills C++, Rust, Dart, Git; is curious about the back end of payment systems and applies for that reason.

PASS if every sentence about the person restates or combines these facts. Always fine: applying for the job, that the CV is attached, polite closing sentences, linking the stated curiosity to this ad ("bu yüzden ilanınız dikkatimi çekti"), and saying which of the ad's requirements a fact answers.
FAIL if the letter says what a project taught the person, or states a feeling, a wish, a strength or a way of working that is not in the facts, for example "bu proje bana ekip çalışmasını öğretti", "hızlı öğrenirim" or "bir işi baştan sona kurmayı seviyorum".
