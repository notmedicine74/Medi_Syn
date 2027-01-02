#!/usr/bin/env python3
"""Merge content/mcq/gen/*.json into content/mcq/mrcp1-gen.json. Usage: python3 -I scripts/merge-gen-mcq.py [gen-dir]"""
import json, random, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MCQ = ROOT / 'content' / 'mcq'
BANK = 'mrcp1-gen'
gen = Path(sys.argv[1]) if len(sys.argv) > 1 else MCQ / 'gen'
meta = json.loads((ROOT / 'content/notes/pashtaste1/meta.json').read_text(encoding='utf-8'))
NAMES = {s['slug']: s['name'] for s in meta['subjects']}
ORDERED = re.compile(r'\b(all|none|both|neither) of (the above|these)\b', re.I)
slugify = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def subject(item, stem):
    for raw in (item.get('subject'), item.get('slug'), stem):
        if not isinstance(raw, str) or not raw.strip():
            continue
        s = slugify(raw)
        hits = [k for k in NAMES if s == k or s.startswith(k + '-') or s.endswith('-' + k) or s == slugify(NAMES[k])]
        if hits:
            return NAMES[max(hits, key=len)]
    s = re.sub(r'-?\d+$', '', slugify(stem)) or 'other'
    print(f'warning: no subject match for "{stem}", using title case')
    return s.replace('-', ' ').title()

def valid(m):
    if not isinstance(m, dict) or m.get('type') not in ('SBA', 'MTF'): return False
    if not isinstance(m.get('stem'), str) or not m['stem'].strip(): return False
    if 'img' in m and not isinstance(m['img'], str): return False
    if m['type'] == 'SAQ':
        p = m.get('points')
        return isinstance(m.get('answer'), str) and bool(m['answer'].strip()) and (p is None or (isinstance(p, list) and all(isinstance(x, str) for x in p)))
    if m['type'] == 'MTF':
        it = m.get('items')
        return isinstance(it, list) and len(it) == 5 and all(isinstance(x, dict) and isinstance(x.get('t'), str) and x['t'].strip() and isinstance(x.get('ok'), bool) for x in it)
    o = m.get('opts')
    if not isinstance(o, list) or len(o) != 5: return False
    if not all(isinstance(x, dict) and isinstance(x.get('t'), str) and x['t'].strip() for x in o): return False
    return sum(x.get('ok') is True for x in o) == 1

out, ids, stems, bad, dup = [], set(), set(), 0, 0
for f in sorted(gen.glob('*.json')):
    try:
        data = json.loads(f.read_text(encoding='utf-8-sig'))
        if isinstance(data, dict):
            data = data.get('items') or data.get('mcqs') or data.get('questions')
        if not isinstance(data, list): raise ValueError('not a list of items')
    except (OSError, ValueError) as e:
        print(f'warning: skipped {f.name}: {e}')
        continue
    for n, m in enumerate(data):
        if not valid(m):
            bad += 1
            print(f'warning: invalid item {f.name}#{n}')
            continue
        i = str(m.get('id') or f'{BANK}-{f.stem}-{n}')
        key = re.sub(r'[\W_]+', '', m['stem'].lower())
        if i in ids or key in stems:
            dup += 1
            continue
        ids.add(i); stems.add(key)
        item = {**m, 'id': i, 'exam': ['MRCP1'], 'system': subject(m, f.stem), 'tags': ['Initially Generated']}
        if m['type'] == 'SBA':
            item['opts'] = [{**o, 'ok': o.get('ok') is True} for o in m['opts']]
            # Writers put the answer first too often: reorder by id so the key position is even and stable between builds.
            if not ORDERED.search(' '.join(o['t'] for o in m['opts'])): random.Random(i).shuffle(item['opts'])
        if not item.get('img'): item.pop('img', None)
        for k in ('du', 'src', 'topic'): item.pop(k, None)
        item['check'] = bool(m.get('check'))
        if not item['check']: del item['check']
        if not isinstance(item.get('flip', ''), str): del item['flip']
        out.append(item)

out.sort(key=lambda m: m['system'])
banks_p = MCQ / 'banks.json'
banks = json.loads(banks_p.read_text(encoding='utf-8'))
if out:
    (MCQ / f'{BANK}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    banks[BANK] = {'title': 'MRCP Part 1 practice (AI-written)', 'section': 'mrcp1'}
else:
    (MCQ / f'{BANK}.json').unlink(missing_ok=True)
    banks.pop(BANK, None)
banks_p.write_text(json.dumps(banks, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

flagged = Counter(m['system'] for m in out if m.get('check'))
for s, c in sorted(Counter(m['system'] for m in out).items()):
    print(f'{s}: {c} (flagged {flagged[s]})')
print(f'total {len(out)}, flagged {sum(flagged.values())}, invalid {bad}, duplicates {dup}')
