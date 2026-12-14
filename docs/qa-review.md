# QA cleanup: items for human review
Tool: `python3 -I scripts/clean-qa.py [--fix]` (detect; --fix rewrites chapters).

Not auto-fixed (needs judgement):
- Leading "- " in list items (7 left): may be a real dash/negation. e.g. p1-c06-0002
- `<p>➢ ` paragraphs (2): converting to a list changes structure. p1-c07-0071, p1-c07-0220
- Orphan DU markers (2): p1-c13-0021 (text says DU-24N, tags say 19N, conflict); p2-c26-0656 (marker present, no tags, removing would lose the sitting)
- Plain-text units/formulae (CO2, HbA1c, O2, mmol/L: 170, report only; no sub/sup restoration). e.g. p1-c01-0022, p1-c01-0085, p1-c04-0005, p1-c06-0047, p1-c06-0048
