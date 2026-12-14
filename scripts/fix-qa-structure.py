#!/usr/bin/env python3
"""Fix QA structure: (2) scenario sub-questions stuck in answer -> q; (1) cross-reference answers -> target answer + `see`.
Idempotent. Usage: python3 -I scripts/fix-qa-structure.py [--dry]"""
import json, glob, re, os, sys, html, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DRY = '--dry' in sys.argv
VERBS = r'(What|Which|How|Why|Mention|Write|Give|Enumerate|Name|Outline|Describe|Justify|Make|Suggest|List|Discuss|State|Explain|Define|Identify|Classify|Enlist|Draw)'
SCEN = re.compile(r'years?[- ]old|\bpresent(ed|s)\b|complain|\b\d+[- ]?(yr|year)s?\b|\bhistory of\b', re.I)
def txt(h): return html.unescape(re.sub(r'<[^>]+>', '', h)).strip()
def qlike(t):
    t = re.sub(r'^\(?([a-z]|[ivx]+|\d+)[\).]\s+', '', t.strip(), flags=re.I)
    if not t or '[DU' in t: return None
    if t.endswith(':'): return None
    if t.endswith('?') or re.match(VERBS + r'\b', t):
        return t if len(t) < 300 else None
    return None
def lead_blocks(a):
    """yield (end_pos, [texts]) for leading question-like top-level blocks"""
    pos, out = 0, []
    while True:
        m = re.compile(r'\s*<(p|ul|ol)>(.*?)</\1>', re.S).match(a, pos)
        if not m: break
        tag, inner = m.group(1), m.group(2)
        if tag == 'p':
            if re.match(r'\s*<b>', inner) or '<br' in inner: break
            items = [inner]
        else:
            if '<ul' in inner or '<ol' in inner: break
            items = re.findall(r'<li>(.*?)</li>', inner, re.S)
            if not items or re.sub(r'<li>.*?</li>', '', inner, flags=re.S).strip(): break
        ts = []
        for it in items:
            if re.match(r'\s*<b>', it) or re.search(r'<(b|i|u)>', it) and False: ts = None; break
            t = qlike(txt(it))
            if t is None: ts = None; break
            ts.append(t)
        if not ts: break
        out += ts; pos = m.end()
    return pos, out
def strip_num(t): return re.sub(r'^\(?([a-z]|[ivx]+|\d+)[\).]\s+', '', t, flags=re.I)

XREF = re.compile(r'(please\s+)?\b(see|write from|same as)\b[^.\n]*?\b(above|below)\b[^.\n]*\.?', re.I)
def is_xref(a):
    t = txt(a)
    if not (0 < len(t) <= 100): return False
    ms = XREF.findall(t)
    if len(XREF.findall(t)) != 1: return False
    rem = XREF.sub('', t).strip()
    return len(rem) <= 40 and ('.' not in rem.rstrip('.') ) and not re.search(r'[a-z]\.', rem[:-1] if rem.endswith('.') else rem)
STOP = set('about which would writeill what will your that with this have from case there their them these those mention patient other down'.split())
def kw(q): return {w for w in re.findall(r'[a-z]{5,}', ' '.join(q).lower()) if w not in STOP}

def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'content/qa/finalprof/p*-c*.json')))
    data = {f: json.load(open(f, encoding='utf-8')) for f in files}
    fixed2, samples, unc2, skip_empty = 0, [], [], []
    for f, d in data.items():
        for s in d['sections']:
            for x in s['qa']:
                q0 = x['q'][0] if x['q'] else ''
                if not (len(q0) > 100 or SCEN.search(' '.join(x['q']))): continue
                pos, ts = lead_blocks(x['a'])
                if not ts: continue
                rest = x['a'][pos:].strip()
                if not rest:
                    skip_empty.append(x['id']); continue
                ts = [strip_num(t) for t in ts]
                ts = [t for t in ts if t not in x['q']]
                before = x['a'][:90]
                x['q'] = x['q'] + ts; x['a'] = rest
                fixed2 += 1
                if len(samples) < 3: samples.append((x['id'], q0[-50:], ts[:3], before, rest[:60]))
    # A: question-only answers -> q, noAnswer
    nA = 0
    for f, d in data.items():
        for s_ in d['sections']:
            for x in s_['qa']:
                if x.get('noAnswer') or not x['a'].strip() or 'see' in x: continue
                parts = [txt(t) for t in re.split(r'</p>|</li>|<br\s*/?>', x['a'])]
                parts = [p_ for p_ in parts if p_]
                if not parts: continue
                ts = [qlike(p_) for p_ in parts]
                if any(t is None for t in ts): continue
                ts = [strip_num(t) for t in ts]
                x['q'] = x['q'] + [t for t in ts if t not in x['q']]
                x['a'] = ''; x['noAnswer'] = True; nA += 1
    print('A noAnswer cards', nA)
    # problem 1
    total, norm, unres, fixed1 = 0, collections.Counter(), [], 0
    for f, d in data.items():
        flat = [(si, x) for si, s in enumerate(d['sections']) for x in s['qa']]
        for i, (si, x) in enumerate(flat):
            if 'see' in x or not is_xref(x['a']): continue
            total += 1; t = txt(x['a']).lower(); norm[re.sub(r'\s+', ' ', t)] += 1
            below = bool(re.search(r'\bbelow\b', t)) and not re.search(r'\babove\b', t)
            rng = range(i + 1, len(flat)) if below else range(i - 1, -1, -1)
            cands = [j for j in rng if not is_xref(flat[j][1]['a']) and txt(flat[j][1]['a'])]
            same = [j for j in cands if flat[j][0] == si]
            mine = kw(x['q'])
            pick = None
            for pool in (same, cands):
                for j in pool:
                    if len(mine & kw(flat[j][1]['q'])) >= 2: pick = j; break
                if pick is not None: break
            if pick is None: pick = (same or cands or [None])[0]
            if pick is None: unres.append(x['id']); continue
            x['a'] = flat[pick][1]['a']; x['see'] = flat[pick][1]['id']; fixed1 += 1
    # B: inline cross references
    GEN = set('causes cause management features clinical diagnosis investigations investigation treatment note write short notes briefly describe discuss mention enumerate principles types classification complications indications points'.split())
    INL = re.compile(r'\s*(?:\(\s*)?(?:please\s+)?(?:see|write\s+from)\s+(?:the\s+)?(above|below)(?:\s+discussion)?\s*(?:\)|\.)?', re.I)
    def kw2(t): return {w for w in re.findall(r'[a-z]{4,}', t.lower()) if w not in STOP and w not in ('please','above','below')}
    occ = res = 0; unres_b = []; samples_b = []
    for f, d in data.items():
        flat = [x for s_ in d['sections'] for x in s_['qa']]
        tk = [kw2(' '.join(x['q'])) for x in flat]
        df = collections.Counter(w for k in tk for w in k)
        for i, x in enumerate(flat):
            if not INL.search(x['a']): continue
            def rep(m):
                nonlocal_ = None
                return m.group(0)
            out, last = [], 0
            for m in INL.finditer(x['a']):
                st = m.start()
                seg = x['a'][:st]
                bs = max(seg.rfind('<li>'), seg.rfind('<p>'), seg.rfind('<br>'), seg.rfind('<br/>'), seg.rfind('</ul>'), seg.rfind('</ol>'), seg.rfind('<ul>'), seg.rfind('<td>'), seg.rfind('<th>'))
                label = txt(re.sub(r'^<[^>]*>', '', seg[bs:] if bs >= 0 else seg))
                label = re.sub(r'[\s:–\-]+$', '', label)
                if not label or len(label) > 160: continue
                occ += 1
                below = m.group(1).lower() == 'below'
                lw = kw2(label); ng = lw - GEN
                cand = [j for j in range(len(flat)) if j != i and not flat[j].get('noAnswer') and txt(flat[j]['a']) and not is_xref(flat[j]['a'])]
                order = ([j for j in range(i - 1, -1, -1) if j in cand] + [j for j in cand if j > i]) if not below else ([j for j in cand if j > i] + [j for j in range(i - 1, -1, -1) if j in cand])
                best, bs_ = None, 0
                for j in order:
                    if ng:
                        sh = ng & tk[j]
                        sc = len(sh)
                        ok = sc >= 2 or (sc == 1 and max(df[w] for w in sh) <= 3 and len(ng) == 1) or (sc == 1 and len(ng) == 1 and df[next(iter(sh))] <= 3)
                        if sc == 1 and len(ng) > 1 and df[next(iter(sh))] <= 2: ok = True
                        sc += 0.5 * len((lw & GEN) & tk[j])
                    else:
                        sh = (lw & tk[j]); own = kw2(' '.join(x['q'])) & tk[j]
                        sc = len(own) + len(sh); ok = len(sh) >= 1 and len(own) >= 2
                    if ok and sc > bs_: best, bs_ = j, sc
                    if ok and sc >= 3: break
                end = m.end()
                if best is None:
                    unres_b.append(x['id']); new = '<span class="see-miss">(covered earlier in this chapter)</span>'
                else:
                    t = flat[best]; q0 = t['q'][0]
                    q0 = q0 if len(q0) <= 80 else q0[:79].rstrip() + '\u2026'
                    new = '<a data-see="%s" href="#">See the answer: %s</a>' % (t['id'], html.escape(q0, quote=False))
                    res += 1
                    if len(samples_b) < 3: samples_b.append((label[:60], t['q'][0][:70]))
                out.append(x['a'][last:st]); out.append((' ' if x['a'][st:m.start()+1][:1].isspace() or m.group(0)[:1].isspace() else '') + new); last = end
            if out:
                out.append(x['a'][last:]); x['a'] = ''.join(out)
    print('B occurrences', occ, 'resolved', res, 'unresolved', len(unres_b))
    for sm in samples_b: print('  ', sm)
    if not DRY:
        for f, d in data.items():
            json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        rv = os.path.join(ROOT, 'docs/qa-review.md')
        s = open(rv, encoding='utf-8').read()
        if unres_b and '## Inline cross-references' not in s:
            s += '\n## Inline cross-references (fix-qa-structure.py)\nNo confident target; replaced by "(covered earlier in this chapter)": ' + ', '.join(sorted(set(unres_b))) + '\n'
            open(rv, 'w', encoding='utf-8').write(s)
        if '## Cross-reference answers' not in s and (unres or skip_empty):
            s += '\n## Cross-reference answers / scenario sub-questions (fix-qa-structure.py)\n'
            s += '- Unresolved "see above/below" (no target found, left as is): ' + (', '.join(unres) or 'none') + '\n'
            s += '- Answer consisted only of question lines (nothing left to keep; not moved): ' + (', '.join(skip_empty) or 'none') + '\n'
            s += '- Cross-ref answers with a prefix (e.g. "Management: please see above") now carry the full target answer; the prefix is dropped. Target chosen by nearest real answer with shared keywords, so a few may point at a looser match.\n'
            open(rv, 'w', encoding='utf-8').write(s)
    print('P2 fixed', fixed2, '| only-questions skipped', len(skip_empty))
    for sm in samples: print(' ', sm)
    print('P1 xrefs', total, 'resolved', fixed1, 'unresolved', unres)
    for k, v in norm.most_common(12): print('  ', v, repr(k))
main()
