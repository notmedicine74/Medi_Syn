# Medi Syn: handoff for a new Claude chat

Paste this whole file into a new chat, or say: "Attach repo notmedicine74/Medi_Syn and read docs/HANDOFF.md first."
Then give the task. This file holds everything the previous (very long) chat knew.

---

## 1. Who and what

- **User:** Bangladeshi medical student (GitHub `Notmedicine74`, timezone Asia/Dhaka UTC+6). Busy, writes short instructions, often with a hard clock deadline ("finish before 8:50"). Wants work split across many agents and **token-frugal**.
- **App:** **Medi Syn**, a medicine study PWA. Web app first (GitHub), real Android app later.
- **Exam priority:** Bangladesh MBBS Final Prof (Paper I and II) first → FCPS Part-I and MD Part-1 (admission) → MRCP Part 1/2 → USMLE. **Not** FCPS Part-II or residency internal exams.
- **Plan:** personal use for about a year → friends → public. A lawyer handles legal matters before public release.

## 2. Hard rules (never break)

1. **৳0 budget.** No paid services.
2. **Only the user's own materials** in the library/notes: "Drop it. From now on keep only the files / materials I sent." Never add AI-written study notes. Empty sections stay empty.
   - **Exception the user explicitly asked for:** the MRCP Part 1 *practice question bank* (`mrcp1-gen`) is AI-written and must stay labelled "Initially Generated" plus the note "AI-written practice questions based on your PashTaste 1 notes. Not from past papers."
3. **Book naming:** the Endeavour HTML is shown only as **"Final Prof Q&A"**. Never show "Endeavour", "Davidson", or any book or author name. The Davidson content is NOT included.
4. **Question-bank material** (AMBOSS/Passmedicine/Pastest-like, called "PashTaste"): the user has permission. Credit goes below their notes/MCQ tab, e.g. "Source: PashTaste 1 · used with permission". The user said not to disclose that they pay a fee.
5. **"PashTaste N"** in an upload's filename means **PashTaste 1** unless the user says otherwise. Never show "PashTaste N" in the app.
6. **Images:** the user makes Google Flow images themselves. The app marks image slots. **ECG/X-ray images must never be AI-generated.** Reuse only real images from the user's files.
7. **No AI chatbot inside the app.** Payments are built last. Anti-piracy is layered (100% is impossible; the user knows this).
8. **Target devices:** Android 10+, 4 GB RAM. Keep bundles light.
9. **Never write questions copied from Passmedicine/PasTest/MRCP(UK)** or any site. Write original questions in the same style only.
10. **Credentials:** the user once pasted a GitHub PAT in chat (it was blocked and should be revoked). Never write tokens into files. Use the GitHub connector (`add_repo`) for push access.
11. **Old FCPS/MD questions** go into a private pack only.

## 3. Design

- **Fonts:** Anton (big titles), Oswald (UI), PT Serif (reading text). Use the @fontsource latin subsets.
- **Colours (Rose, the only theme):** Deep Rose `#B54B69` primary, Classic Plum `#673147` accent, plus accessory tints (blush, soft, cream, ivory, beige; ok green, err red). These are CSS variables in `app/src/styles.css` `:root`.
  - The user **removed** the "Matte gold" dark theme entirely. Don't bring it back.
  - The user rejected **left accent side bars** on explanation boxes ("screams AI"). Use plain rounded tinted panels.
  - Don't shift the user's chosen hues even if they drift slightly.
- **Mascot:** "Medi" (WebP poses + scenes in `app/public/mascot/`). Rules are in `design/mascot-guide.md`. Use mascots where suitable.
- **The user dislikes:** visual clutter, weak hierarchy, big gaps, misaligned text in boxes, button labels wrapping.

## 4. Repo and stack

- **GitHub:** `https://github.com/notmedicine74/Medi_Syn` (branch `main`). The previous chat cloned it to `/home/claude/medisyn`.
- **App:** `app/`, a Vite + React 19 + TypeScript PWA with HashRouter, `base: './'`, vite-plugin-pwa (Workbox).
- **Libraries:** Dexie (IndexedDB: attempts, cards, notes, flags, settings, external, ink), ts-fsrs (own spaced-repetition "Cards", no Anki export), MiniSearch, marked + DOMPurify, perfect-freehand (ink/annotation layer).
- **Build:**
  ```
  cd medisyn
  python3 -I scripts/merge-gen-mcq.py      # only when content/mcq/gen changed
  node scripts/build-content.mjs           # content/ → app/public/packs/
  cd app && npx tsc -b && npx vite build   # → app/dist
  ```
- **Visual checks:** serve `app/dist` with `python3 -m http.server 8765 -d app/dist` and use Playwright with Chrome at `/usr/bin/google-chrome` (`--no-sandbox`), viewport 390x844 (also 320/768/1440). Routes are hash routes (`http://localhost:8765/#/mcq/mrcp1`).

### Key paths
- `content/qa/finalprof/p1-cNN.json`, `p2-cNN.json`: Final Prof Q&A, 26 chapters, about 4,458 Q&As with DU (Dhaka University) year tags. Schema: `{sections:[{h, qa:[{id, q:[...], a:html, tags, topics, see?, noAnswer?}]}]}`.
- `content/sources/studymap.json`: Study Map (230 topics, 1,441 past questions, 25 long cases, 587 case items).
- `content/notes/pashtaste1/`: MRCP1 notes, 21 subjects (meta.json, `<subject>.md`, `img/<subject>/*.webp`).
- `content/notes/pashtaste2/`: MRCP2 notes (so far only "cardiology", 6 topics).
- `content/mcq/banks.json`: banks `finalprof-qa` (section final) and `mrcp1-gen` (section mrcp1).
- `content/mcq/finalprof-qa.json`: 250 MCQs extracted from Q&A (60 SBA + 190 MTF).
- `content/mcq/gen/*.json`: raw AI-written MRCP1 questions (rounds 1–3: `<subj>.json`, `-2`, `-3`; round 4: `-4a`, `-4b`). `merge-gen-mcq.py` merges them into `content/mcq/mrcp1-gen.json`, accepting SBA and MTF only (SAQ removed), adding tag "Initially Generated", deduping.
- `content/crosswalk.json`: topic links between Final Prof Q&A, notes and topics.
- `scripts/`:
  - `import-notes.py`: notes zip → content/notes, WebP images
  - `import-qa.py`, `clean-qa.py`, `fix-qa-structure.py`: Final Prof Q&A pipeline
  - `extract-mcq.py`
  - `build-crosswalk.py`
  - `merge-gen-mcq.py`
  - `build-content.mjs`
- **App source:**
  - `app/src/pages/`:
    - `Today`
    - `Library`: sections → paper → system tiles → topic tiles; shelves
    - `Read`: QaCard / QaChapter / TopicRead, lens-filtered
    - `McqRead`: group page with modes Read / True/False and Quiz
    - `McqPractice`
    - `Practice`: Written, Viva, Long, Short, OSCE, OSPE, MCQ, Cards
    - `Cards`
    - `Notes`
    - `Topic`
    - `Written`
    - `Viva`
    - `CaseViva`
    - `Exam`
    - `More`
    - `Search`
  - `app/src/components/`: `Mcq.tsx`, `Ink.tsx`, `Mascot.tsx`, `ui.tsx` (Nav: Today, Library, Practice, MCQ, Progress).
  - `app/src/lib/`: `sections.ts` (Library sections and shelves), `content.ts`, `types.ts`, `db.ts`, `srs.ts`, `md.ts`.
  - CSS: `app/src/styles.css` (tokens, global) and `app/src/qa.css` (Q&A and MCQ cards).

### Library sections (`sections.ts`)
- Paper I and Paper II (Final Prof Q&A and topic notes)
- MRCP Part 1: shelves PashTaste 1 · Notes and PashMediSyn 1 · Notes
- MRCP Part 2: shelves PashTaste 2 · Notes and PashMediSyn 2 · Notes
- Post-graduation: FCPS Part-I and MD Part-1
- USMLE: I'mBosss Notes

**Lens rule:** content shows only under its own exam (Final Prof Q&A under Paper I/II; PashTaste 1 only under MRCP Part 1, and so on).

## 5. Current content state (end of the previous chat)

- **Final Prof Q&A:** "Please see above" answers were resolved (132 whole answers copied, about 1,711 inline links that open the referenced answer). Scenario sub-questions were moved from answers into questions (1,607). 205 items have no written answer in the source and show "The source gives no written answer". 535 inline see-above references couldn't be matched and are listed in `docs/qa-review.md`.
- **PashTaste 1 notes, 21 subjects:**
  - Cardiology
  - Cell/Molecular/Membrane Biology
  - Clinical Biochemistry
  - Clinical Pharmacology
  - Clinical Physiology
  - Dermatology
  - Endocrinology
  - Gastroenterology & Hepatology
  - Genetics
  - Geriatric Medicine
  - Haematology
  - Immunology
  - Medical Ophthalmology
  - Neurology
  - Oncology
  - Palliative Medicine
  - Psychiatry
  - Renal
  - Respiratory
  - Rheumatology
  - Statistics/EBM
- **PashTaste 2:** Cardiology only (its topics look mixed: neck lumps, haemorrhage, Brugada, heart block, altitude illness, Marfan; the user was asked to confirm the file).
- **MRCP Part 1 MCQ bank (`mrcp1-gen`):** 1,481 questions (1,251 SBA under Read, 230 true/false under True/False), all tagged "Initially Generated". 24 use real note images. 11 are flagged `check:true` and show "Answer not fully verified". All were independently reviewed by Opus agents. Round 4 (645 questions) only got a quick 5-minute review, so it is worth a deeper review.
- **The MRCP "Written" tab was removed** at the user's request (SAQ items dropped). The Written mode button only appears if a bank has SAQ items. The "Asked in DU" filter only appears where items have DU tags.
- **Sharing tags:** `index.html` has OG/Twitter tags with the placeholder `https://YOUR-DOMAIN.example/` (3 places). Replace it once the real domain is known. Preview image: `app/public/og-image.png` (1200×630).

### Update, 2 January 2027
- **Final Prof Q&A:** all 4,458 Q&As reviewed. 222 factual corrections (each checked twice), about 1,870 typo fixes, about 1,920 structure fixes (nested lists, rebuilt tables). 311 wrong "See the answer" links re-targeted and 74 turned into plain text. 25 answers copied from the wrong question were replaced or cleared. Open points and the list of factual corrections: `docs/qa-review-2027-01.md`.
- **MCQs:** round 5 added (`content/mcq/gen/*-5.json`), so `mrcp1-gen` now has 1,828 questions (1,546 SBA, 282 true/false). Round 4 and round 5 were fully reviewed and no item is flagged. `merge-gen-mcq.py` now shuffles SBA options by id, because 60% of answers used to be the first option.
- `finalprof-qa`: 250 MCQs reviewed and wrong keys corrected.
- **Rejected request:** the full text and figures of a commercial textbook were not added. A private on-device reader was offered instead.

### Errors found in the user's PashTaste 1 notes (not yet corrected in the notes; questions avoid them)
- Sheehan syndrome: listed with "galactorrhoea"; it's failure to lactate.
- SJS/TEN: called "immune-complex", which is wrong.
- Insulin: called a "steroid hormone"; it's a peptide.
- Taxanes: said to "inhibit microtubule formation"; they stabilise microtubules.
- Sickle cell: the mutation is reversed; it's Glu6Val.
- p53 and Rb: called oncogenes; they're tumour suppressors.
- Ascites albumin gradient: the cut-off is written as 1.1 g/L; it should be 11 g/L.
- Apraclonidine: called a beta agonist; it's an alpha-2 agonist.
- Leprosy: the regimen is out of date; WHO 2018 MDT includes clofazimine.
- Phosphate binders: the notes favour non-calcium binders first, which differs from NICE.
- Obeticholic acid for PBC: licence revocation recommended by EMA.
- Renal notes: pre-renal urine Na ">20" (likely a typo).
- Syphilis: benzathine penicillin dose "2.4 mg" should be 2.4 MU.
- Rheumatology notes have no RA, gout, SLE or vasculitis sections.
- MND drooling advice: slightly off versus NICE NG42.
- Gastro notes: SAAG "≥1.1 g/l" at around line 663.

## 6. The claude.ai preview artifact

- Slug `4da69b0b-8fd5-4966-93c8-0ecd16b1f058` (https://claude.ai/artifact/Ab9E7fKCLHstgKSCak2u2P). Last version `1798426259-bf87`. The user may still open this one; a new chat can create its own.
- Update with `publish_files` in patch mode: `base_version` = current version; list changed files (`index.html`, `assets/index-*.js/css`, changed `packs/*.json`); `remove` the old asset names. Files must be under `/home/claude` (not `/tmp`).
- **Limit: 512 files per artifact; it holds 510.** New subjects' images can't be added as files. For the preview only, inline images into that subject's notes JSON as `data:image/webp;base64,...` (the real dist/GitHub keep normal files). Images for Neurology, Psychiatry, Palliative, Oncology, Renal, Respiratory, Rheumatology and Statistics notes are inlined in the preview, so MCQ images from those subjects don't show in the preview (they work in the real app). A better long-term fix is to host the app on GitHub Pages instead of the artifact.
- Planning doc artifact: https://claude.ai/artifact/FNQNPJja3BjmS7vyPuPYLK. Design canvas: https://claude.ai/artifact/G9NGW9EMZdESVSiz7QsZfC.

## 7. How to work with this user (what worked)

- **Start immediately**, one line saying what you're doing. Don't ask questions unless truly blocked; make the safest choice and say so.
- **Token frugal:** grep and read only the relevant lines, make small targeted edits, never reprint whole files, keep agent replies to 3–6 lines.
- **Agents:** the user wants work split across many agents (Haiku/Sonnet/Opus; lately they asked for Opus). There's a concurrency limit of 32 subagents. Give each agent a self-contained brief in a file (see `docs/handoff/prompts/`) and a hard UTC deadline. Agents should save valid JSON incrementally. Agents writing questions must not edit the same file (one output file per agent).
- **Always verify visually** (Playwright screenshots) before saying UI work is done. Note what wasn't checked.
- **Finish with:** commit and push, update the preview, and a short plain report with no recap of steps. Mention anything the user should check.
- **Deadlines:** the user gives local Dhaka times; convert to UTC (−6h) for agents. Leave about 4 minutes for merge, build, push and publish.

## 8. Import recipes

- **New PashTaste subject zip:** unzip into a new empty dir (untrusted; run Python with `-I`), restage into per-subject folders, run `scripts/import-notes.py` (book id `pashtaste1` or `pashtaste2`, meta title "PashTaste N · Notes", exam MRCP1/MRCP2). Restore meta title/exam if the importer overwrites them. Convert images to WebP with no filename collisions. Then run `build-crosswalk.py`, the build, the audit (0 missing image refs, no "PashTaste N", no `\<http` artefacts), and commit.
- **Duplicate upload:** compare text and image hashes; skip if identical.
- **MCQ batch from the user** (preferred format CSV/XLSX: exam, subject, topic, type SBA/TF, stem, A–E, answer, explanation, source, image filename; images zipped alongside): convert to the bank schema below, give it its own bank in `content/mcq/banks.json` with a credit line, and don't tag it "Initially Generated" (it isn't AI).
- **Bank item schema:**
  - SBA: `{id, type:"SBA", exam:[...], subject, topic, stem, img?, opts:[5 × {t, ok, why}], flip, check, tags?}`
  - MTF: `{..., type:"MTF", items:[5 × {t, ok, why}]}`

## 9. Open items / ideas

- **Deeper review** of the round-4 MRCP1 questions (files `content/mcq/gen/*-4a.json`, `*-4b.json`). Use the reviewer brief in `docs/handoff/prompts/review.md`. Re-merge after.
- **PashTaste 2:** more subjects to come. Confirm the "cardiology" file contents with the user.
- **Future shelves:** PashMediSyn 1/2, I'mBosss (USMLE), FCPS/MD old questions (private pack), teacher MD notes from Gemini. Each gets its own shelf/bank with credits.
- **Hosting:** move the preview/app to GitHub Pages to escape the 512-file limit. Then fill the OG domain placeholder.
- **Ink pen colours:** these are fixed hex values; fine now that only Rose exists.
- **`docs/qa-review.md`:** manual review items for Final Prof Q&A (535 unresolved inline references, 9 cross-references to question-only targets, and others).
