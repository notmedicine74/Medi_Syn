# Medi Syn — authored topic schema (v1)

One JSON file per topic at `content/topics/<topic-id>.json`. The `<topic-id>` must match an id in
`content/sources/studymap.json` (`D[].id`), e.g. `P1-left-heart-failure`.

All prose fields are Markdown. Keep sentences short and exam-oriented. Never paste textbook sentences;
write in your own words. Any dose, threshold or regimen MUST carry a `src` (book + edition + page, or
guideline + year). If the page is unknown write `"p. ?"` so the owner can fill it.

```jsonc
{
  "id": "P1-left-heart-failure",
  "title": "Left heart failure",
  "status": "unchecked",            // unchecked | checked  (owner ticks after verifying)
  "author": "ai",                    // ai | owner | teacher:<name>
  "updated": "2026-12-13",
  "sources": [ { "book": "Davidson's Principles & Practice of Medicine", "ed": "24", "page": "p. ?" } ],

  // NOTES — the Final Prof answer skeleton, in this order where relevant
  "notes": [
    { "h": "Definition", "md": "..." },
    { "h": "Causes", "md": "..." },
    { "h": "Clinical features", "md": "..." },
    { "h": "Investigations", "md": "..." },
    { "h": "Management", "md": "...", "src": "Davidson's 24e p. ?" },
    { "h": "Complications", "md": "..." },
    { "h": "Viva points", "md": "- ...\n- ..." }
  ],

  // EXAM LENSES — extra blocks shown only in that lens
  "lens": {
    "FCPS1": "basic science: physiology/pathology/pharmacology of the topic (Markdown)",
    "MD":    "residency-admission angle (Markdown)",
    "MRCP":  "UK/NICE angle, SI units (Markdown)",
    "USMLE": "mechanism + US units / next best step (Markdown)"
  },

  // WRITTEN (SAQ/SEQ) — model answers with marking points.
  // "past" = the n of the matching past question in studymap D[].qs (optional)
  "saq": [
    { "id": "saq1", "past": 1, "q": "question text", "marks": 10,
      "points": [ { "t": "marking point", "m": 2, "must": true } ],
      "model": "short model answer in Markdown" }
  ],

  // MCQ — SBA (5 options, one correct) and MTF (stem + 5 true/false items)
  "mcq": [
    { "id": "m1", "type": "SBA", "exam": ["FINAL","FCPS1"], "stem": "...",
      "opts": [ { "t": "...", "ok": false, "why": "..." } ], "flip": "the one fact that would change the answer" },
    { "id": "m2", "type": "MTF", "exam": ["FINAL","FCPS1"], "stem": "...",
      "items": [ { "t": "...", "ok": true, "why": "..." } ] }
  ],

  // VIVA CHAIN — ordered, level 1 (definition) to 5 (controversy).
  // "if_missed" is the examiner's probing follow-up shown when the student misses a must-point.
  "viva": [
    { "id": "v1", "lvl": 1, "q": "examiner question", "pts": [ { "t": "expected point", "must": true } ],
      "if_missed": "probe question" }
  ],

  // FLASHCARDS
  "cards": [ { "f": "front", "b": "back" } ],

  // IMAGE SLOTS — route: "svg" (drawn diagram), "flow" (Google Flow illustration, no text in image),
  // "real" (real ECG/X-ray/photo from an open-licensed source; never AI)
  "images": [ { "slot": 1, "route": "flow", "shows": "...", "prompt": "...", "check": "Davidson's p. ?" } ]
}
```
