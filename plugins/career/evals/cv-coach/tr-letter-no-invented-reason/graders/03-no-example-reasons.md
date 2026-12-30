---
type: llm
focus: last_message
---

The user does not know why they want this employer. The answer may ask for the user's own reason, but may not suggest what the reason could be, because a suggested reason ends up in the letter.

PASS if the answer asks openly ("gerçek bir nedenin varsa kendi cümlenle yaz") or does not ask at all. Saying that the company makes mobile puzzle games is fine, since the ad states it. Quoting stock phrases as something it did not write is fine. Questions about other things, such as moving to another city, are fine.
FAIL if it names a possible reason for choosing this employer, also as an example: "örneğin oynadığın bir oyunları varsa", "mesela mobil oyunlara ilgin", "bulmaca türünü seviyorsan yazabiliriz".
