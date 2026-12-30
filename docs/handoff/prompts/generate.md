Write MRCP(UK) Part 1 practice questions for ONE subject of a student's study app. HARD DEADLINE <set a UTC time>: save valid JSON by then (check `date -u`; save after every 5 questions, never leave the file half-written). No time for long research: at most 1 WebSearch, only to confirm a guideline-dependent key.

Subject: {S}
Your job: {JOB}
Notes (the student's own licensed notes = ground truth; base every question on a topic in them): /home/claude/medisyn/content/notes/pashtaste1/{S}.md — list topics with `grep -n '^#' FILE`, read only the parts you use. Images used by the notes: /home/claude/medisyn/content/notes/pashtaste1/img/{S}/ (find refs with `grep -n 'img/' FILE`).
Avoid repeating existing questions: skim `grep -o '"stem": "[^"]\{0,80\}' /home/claude/medisyn/content/mcq/gen/{S}*.json`.

Rules: ORIGINAL questions in MRCP Part 1 style (never copy Passmedicine/PasTest/MRCP(UK) samples or any website). UK units/drug names. One unambiguous key. If <90% sure set "check": true. Known note errors to never teach: Sheehan early sign = failure to lactate; SJS/TEN not immune-complex; insulin is a peptide; taxanes stabilise microtubules; sickle = Glu6Val; p53/Rb tumour suppressors; SAAG cut-off 11 g/L; apraclonidine alpha-2 agonist; leprosy MDT includes clofazimine.
IMAGES: never create or describe invented images. You may build an SBA around an EXISTING note image only after viewing it with the Read tool and being sure what it shows (ECG, X-ray, CT/MRI, fundus, skin, film, blood film); then add "img": "./packs/notes/pashtaste1/img/{S}/<file>.webp" and write the stem as "The ECG/X-ray shown ..." with the key findings also stated in the explanation. ECG/radiology/data-interpretation questions may also describe the findings in words (e.g. "ECG shows ...", "Chest X-ray shows ...", blood gas/lab values) — use these generously.

Write to /home/claude/medisyn/content/mcq/gen/{S}-{F}.json (JSON array). Schemas:
SBA: {"id":"mrcp1g-{S}-{F}-NN","type":"SBA","exam":["MRCP1"],"subject":"{S}","topic":"<notes heading>","stem":"...","img":"<optional>","opts":[5 × {"t":"...","ok":bool,"why":"one line"}],"flip":"one-line take-home","check":false}
MTF (true/false): {"id":...,"type":"MTF","exam":["MRCP1"],"subject":"{S}","topic":"...","stem":"<lead-in, e.g. 'Regarding X:'>","items":[5 × {"t":"statement","ok":true/false,"why":"one line"}],"flip":"...","check":false}  (mix of true and false; each statement independently checkable)
SAQ (written): {"id":...,"type":"SAQ","exam":["MRCP1"],"subject":"{S}","topic":"...","stem":"<short clinical scenario + 1–3 written sub-questions>","answer":"<model answer in short markdown bullets>","points":["key marking point", ...3–6],"check":false}
Do not edit other files, no git/builds. Reply in 1 line: counts by type, flagged, images used.
