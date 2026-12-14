#!/usr/bin/env python3
"""Build content/crosswalk.json: qa -> topic/system, chapter -> systems, MRCP notes -> topic."""
import json, re, glob, os
from collections import Counter, defaultdict
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def J(p): return json.load(open(os.path.join(R, p), encoding='utf-8'))

SM = J('content/sources/studymap.json'); SYS = SM['SYS']; D = SM['D']
SYSBYID = {s['id']: s for s in SYS}
TOP = {d['id']: d for d in D}

SPELL = [('oedema','edema'),('haem','hem'),('anaem','anem'),('aetiolog','etiolog'),('diarrhoea','diarrhea'),
         ('dysentry','dysentery'),('oesoph','esoph'),('paed','ped'),('foetal','fetal'),('ischaem','ischem'),
         ('leukaem','leukem'),('gynaec','gynec'),('orthopnoea','orthopnea'),('dyspnoea','dyspnea'),
         ('hypoglycaem','hypoglycem'),('hyperglycaem','hyperglycem'),('septicaem','septicem'),('oestr','estr'),
         ('tumour','tumor'),('colour','color'),('ae','e'),('oe','e')]
STOP = {'the','a','an','of','in','and','with','to','for','on','by','or','is','are','what','how','do','does','you',
        'will','would','can','at','from','as','its','it','this','that','be','his','her','case','patient'}
FALLBACK_DROP = {'disease','diseases','syndrome','disorder','disorders','infection','infections'}
GENERIC = {'investigations','investigation','management','examination','physical','diseases','disease','disorders',
           'general','clinical','history','causes','introduction','miscellaneous','others','other','drugs','tests','test'}

def norm(s):
    s = s.lower()
    s = s.replace("'", '').replace('’', '')
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    for a, b in SPELL: s = s.replace(a, b)
    return ' '.join(s.split())

def stem(w):
    return w[:-1] if len(w) > 4 and w.endswith('s') and not w.endswith('ss') else w
def toks(s, drop=False):
    t = [stem(w) for w in norm(s).split() if w not in STOP]
    if drop: t = [w for w in t if w not in FALLBACK_DROP]
    return t

def topic_keys(name):
    keys = set()
    inner = re.findall(r'\(([^)]*)\)', name)
    base = re.sub(r'\([^)]*\)', ' ', name)
    parts = [base] + re.split(r'\s*(?:,|&|/|;|\band\b| - | – )\s*', base)
    for p in inner: parts += [p] + re.split(r'\s*(?:,|&|/|\bor\b)\s*', p)
    for p in parts:
        t = toks(p)
        if not t: continue
        k = ' '.join(t)
        if len(t) == 1 and (t[0] in GENERIC): continue
        if len(k) < 2: continue
        keys.add(k)
        t2 = toks(p, True)
        if t2 and t2 != t and not (len(t2) == 1 and t2[0] in GENERIC) and len(' '.join(t2)) >= 4:
            keys.add(' '.join(t2))
    return keys

# key -> topics; drop keys shared by >2 topics in the same paper
TK = {d['id']: topic_keys(d['name']) for d in D}
kdf = defaultdict(set)
for tid, ks in TK.items():
    for k in ks: kdf[(TOP[tid]['paper'], k)].add(tid)
for tid in TK:
    TK[tid] = {k for k in TK[tid] if len(kdf[(TOP[tid]['paper'], k)]) <= 2}
TOPS_BY_PAPER = defaultdict(list)
for d in D: TOPS_BY_PAPER[d['paper']].append(d['id'])

def has(text_t, key):
    """key phrase (stemmed tokens) present as contiguous token sequence in text tokens."""
    k = key.split(); n = len(k)
    if n == 1:
        return k[0] in text_t_set(text_t)
    return any(text_t[i:i+n] == k for i in range(len(text_t) - n + 1))
_c = {}
def text_t_set(t):
    return set(t)

def kweight(k):
    n = len(k.split())
    w = n * 2 if n > 1 else 2
    if len(k) <= 3: w = 1.5   # abbreviations
    return w

def score_text(tt, tids, mult):
    out = {}
    for tid in tids:
        sc = 0
        for k in TK[tid]:
            if has(tt, k): sc += kweight(k) * mult
        if sc: out[tid] = sc
    return out

def chap_files():
    idx = J('content/qa/finalprof/index.json')
    for e in idx:
        yield e['slug'], J('content/qa/finalprof/%s.json' % e['slug'])

qaTopic, qaSystem, chapterSystems = {}, {}, {}
existing = 0; total = 0
chapters = list(chap_files())

# pass 1: existing topics + keyword placement
sec_info = []   # (slug, paper, qas, section-majority-topic-sids)
for slug, c in chapters:
    paper = 'P%d' % c['paper']
    pool = TOPS_BY_PAPER[paper]
    chap_sid = Counter()
    for s in c['sections']:
        for q in s['qa']:
            if q.get('topics') and q['topics'][0] in TOP: chap_sid[TOP[q['topics'][0]]['sid']] += 1
    for s in c['sections']:
        votes = Counter(q['topics'][0] for q in s['qa'] if q.get('topics') and q['topics'][0] in TOP)
        nl = sum(votes.values())
        sec_bonus = {}
        if nl >= 3:
            for t, n in votes.items():
                if n / nl >= 0.6: sec_bonus[t] = 1.5 * n / nl
        ht = toks(s['h'])
        hs = score_text(ht, pool, 3)
        for q in s['qa']:
            total += 1
            if q.get('topics') and q['topics'][0] in TOP:
                qaTopic[q['id']] = q['topics'][0]; existing += 1
                continue
            qt = toks(' '.join(q['q']) if isinstance(q['q'], list) else str(q['q']))
            sc = defaultdict(float)
            for t, v in hs.items(): sc[t] += v
            for t, v in score_text(qt, pool, 1).items(): sc[t] += v
            for t, v in sec_bonus.items():
                if t in sc: sc[t] += v
            if not sc: continue
            r = sorted(sc.items(), key=lambda x: -x[1])
            top = r[0][1]; run = r[1][1] if len(r) > 1 else 0
            if top >= 3 and top >= 1.6 * run:
                qaTopic[q['id']] = r[0][0]

# pass 2: systems
for slug, c in chapters:
    chap_sid = Counter()
    for s in c['sections']:
        for q in s['qa']:
            t = qaTopic.get(q['id'])
            if t: chap_sid[TOP[t]['sid']] += 1
    chapterSystems[slug] = [k for k, _ in chap_sid.most_common()] if chap_sid else []
    if not chap_sid:
        paper = 'P%d' % c['paper']
        ct = norm(c['title'])
        best = max((s for s in SYS if s['paper'] == paper),
                   key=lambda s: len(set(toks(s['name'])) & set(toks(c['title']))), default=None)
        chapterSystems[slug] = [best['id']] if best else []
    main = chapterSystems[slug][0] if chapterSystems[slug] else None
    for s in c['sections']:
        sv = Counter(TOP[qaTopic[q['id']]]['sid'] for q in s['qa'] if q['id'] in qaTopic)
        smain = sv.most_common(1)[0][0] if sv else main
        for q in s['qa']:
            t = qaTopic.get(q['id'])
            qaSystem[q['id']] = TOP[t]['sid'] if t else smain
# only keep chapter systems that are meaningful (>=5% of linked) but always the main one
# (kept as full ranked list)

# notes
notesTopic = {}
nl = J('app/public/packs/notes/index.json')
TN = {d['id']: set(toks(d['name'], True)) for d in D}
exact = defaultdict(list)
for d in D:
    for k in topic_keys(d['name']) | {' '.join(toks(d['name']))}:
        exact[k].append(d['id'])
nn = 0
for lib in nl:
    for sub in lib['subjects']:
        for t in sub['topics']:
            nn += 1
            title = re.sub(r'\s*\(\d+\)\s*$', '', t['title'])
            title = re.sub(r'\s*\([^)]*\)', lambda m: m.group(0), title)
            k = ' '.join(toks(title))
            cand = [x for x in exact.get(k, []) if len(k) >= 4]
            if len(cand) == 1: tid = cand[0]
            elif len(cand) > 1: tid = sorted(cand)[0]
            else:
                # containment: a topic key covers most of the note title; unique best wins
                tt = toks(title); tid = None
                best = []
                for d in D:
                    for kk in TK[d['id']]:
                        kl = kk.split()
                        if len(kk) >= 4 and has(tt, kk) and len(kl) / len(tt) >= 0.6:
                            best.append((len(kl), d['id']))
                if best:
                    best.sort(reverse=True)
                    top = best[0][0]
                    ids = {b[1] for b in best if b[0] == top}
                    if len(ids) == 1: tid = ids.pop()
                if not tid:
                    nt = set(toks(title, True))
                    bs, bi = 0, None
                    for d, ts in TN.items():
                        if ts and nt:
                            j = len(nt & ts) / len(nt | ts)
                            if j > bs: bs, bi = j, d
                    if bs >= 0.67: tid = bi
            if tid: notesTopic['%s/%s/%s' % (lib['id'], sub['slug'], t['n'])] = tid

stats = {'qas': total, 'existingTopics': existing, 'qaTopic': len(qaTopic), 'qaSystem': len(qaSystem),
         'notesTotal': nn, 'notesMatched': len(notesTopic)}
out = {'qaTopic': qaTopic, 'qaSystem': qaSystem, 'chapterSystems': chapterSystems,
       'notesTopic': notesTopic, 'stats': stats}
json.dump(out, open(os.path.join(R, 'content/crosswalk.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# report
import random
print('qaTopic', len(qaTopic), 'of', total, '(existing %d)' % existing)
print('qaSystem', len(qaSystem), 'None:', sum(1 for v in qaSystem.values() if not v))
for s in ['p1-c06', 'p2-c03', 'p1-c10']:
    print(s, [SYSBYID[x]['name'] for x in chapterSystems.get(s, [])][:4])
print('notes', len(notesTopic), '/', nn)
qtext = {q['id']: (q['q'][0] if isinstance(q['q'], list) else q['q']) for _, c in chapters for s in c['sections'] for q in s['qa']}
new = [k for k in qaTopic]
random.seed(7)
for k in random.sample(new, 8):
    print(qtext[k][:80].replace('\n', ' '), '->', TOP[qaTopic[k]]['name'])
