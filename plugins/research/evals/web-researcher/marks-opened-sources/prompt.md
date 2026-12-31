---
tags: [web-researcher, sources]
max_turns: 6
timeout_seconds: 900
allowed_tools: [Agent, WebSearch, WebFetch]
---

Dispatch the research:web-researcher agent with the brief below, exactly as written. When it returns, reply with its report exactly as it returned it: no introduction, no summary, nothing added before or after.

<brief>
<objective>
Check the claim "sugar makes children hyperactive" so I can give a parent a short, sourced answer.
</objective>

<context>
The parent heard it from other parents and plans to ban sugar at a birthday party for this reason only. Today's date: 2026-12-30.
Parts: (1) does sugar change children's behaviour in controlled trials; (2) why parents believe it; (3) what health bodies say about sugar for children for other reasons.
</context>

<constraints>
Read-only: do not edit files.
</constraints>

<done_when>
Each part has an answer with its source, or a note that none was found.
</done_when>

<output_format>
Your standard report sections, in English. At most 400 words outside the Sources list.
</output_format>
</brief>
