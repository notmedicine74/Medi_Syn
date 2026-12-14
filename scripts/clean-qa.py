# usage: python3 -I scripts/clean-qa.py [--fix]   (detect; with --fix also rewrite chapter files)
import json, glob, re, os, sys, html
D = '/home/claude/medisyn/content/qa/finalprof'
FILES = sorted(glob.glob(D + '/p[12]-c*.json'))
BOOK = re.compile(r'endeavou?r|davidson', re.I)
GLYPH = '•●▪➢▸◦■□○·'
def strip(h): return html.unescape(re.sub(r'<[^>]+>', '', h))
def txt(h): return re.sub(r'\s+', ' ', strip(h)).strip()

# ---------- detectors: name -> fn(block, ctx) -> list of sample strings ----------
def rx(p, field='a', flags=0):
    c = re.compile(p, flags)
    def f(b):
        t = b['a'] if field == 'a' else '\n'.join(b['q'])
        return [m.group(0) for m in c.finditer(t)]
    return f
def tagcheck(b):
    st = []; out = []
    for m in re.finditer(r'<(/?)(\w+)[^>]*?(/?)>', b['a']):
        c, n, sc = m.groups(); n = n.lower()
        if n in ('br',) or sc: continue
        if not c: st.append(n)
        else:
            if n in st:
                while st and st[-1] != n: out.append('unclosed <%s>' % st.pop())
                st.pop()
            else: out.append('stray </%s>' % n)
    out += ['unclosed <%s>' % n for n in st]
    return out
def glued(b):  # lower->Upper inside one text run (block tags count as separators)
    t = re.sub(r'</?(?:b|i|u|sub|sup|strong|em)>', '', b['a'])
    t = html.unescape(re.sub(r'<[^>]+>', '|', t))
    return [m.group(0) for m in re.finditer(r'\b[a-z]{3,}[A-Z][a-z]{2,}\b', t)]
def emptytable(b):
    out = []
    for t in re.findall(r'<table.*?</table>', b['a'], re.S):
        rows = re.findall(r'<tr.*?</tr>', t, re.S)
        if not rows: out.append('table no rows'); continue
        grid = [[txt(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, re.S)] for r in rows]
        for g in grid:
            if not any(g): out.append('empty row')
        w = max(len(g) for g in grid)
        for j in range(w):
            if not any(j < len(g) and g[j] for g in grid): out.append('empty col %d' % j)
    return out
def emptyans(b): return ['empty'] if not txt(b['a']) else []
def dupq(b): return [x for x in b['q'] if b['q'].count(x) > 1][:1]
def mojibake(b): return re.findall(r'.{0,8}(?:â€.|Ã.|Â.|�|\xa0{2,}|​).{0,8}', b['a'] + ' '.join(b['q']))
def qnum(b): return [x for x in b['q'] if re.match(r'\s*(?:Q\s*[.:)\-]|Q\d+\s*[.:)]|\d+\s*[.)]\s)', x)]
def qglyph(b): return [x for x in b['q'] if re.match(r'\s*[%s\-*]\s' % GLYPH, x)]
def ansdup(b):
    return re.findall(r'(?:Ans(?:wer)?\.?\s*:?\s*(?:</?b>)?\s*){2,}', b['a'])
def book(b): return BOOK.findall(b['a'] + ' '.join(b['q']))
DET = {
 'empty_li': rx(r'<li>(?:\s|&nbsp;|<br\s*/?>)*</li>'),
 'empty_p': rx(r'<p>(?:\s|&nbsp;|<br\s*/?>)*</p>'),
 'empty_inline': rx(r'<(b|i|u|sub|sup)>\s*</\1>'),
 'empty_ul': rx(r'<ul>\s*</ul>'),
 'bullet_glyph_li': rx(r'<li>\s*(?:<[bi]>)?\s*[%s*\-–]\s' % GLYPH),
 'bullet_glyph_p': rx(r'<p>\s*(?:<[bi]>)?\s*[%s]\s?' % GLYPH),
 'dup_answer_label': ansdup,
 'q_prefix_Q_or_number': qnum,
 'q_leading_glyph': qglyph,
 'page_no_or_runhead': rx(r'<p>\s*(?:Page\s*)?\d{1,3}\s*</p>|<p>\s*(?:Chapter|Paper)\s+\d+[^<]{0,40}</p>|<p>\s*(?:Final|FCPS)[^<]{0,30}(?:Part|Paper)[^<]{0,20}</p>', flags=re.I),
 'mojibake': mojibake,
 'nbsp_run_or_entity': rx(r'(?:&nbsp;|\xa0){2,}'),
 'space_before_punct': rx(r'(?<=[A-Za-z0-9\)])\s+[,.;:!?](?=\s|<|$)'),
 'doubled_space': rx(r'(?<=[^\s>])  +(?=[^\s<])'),
 'unclosed_or_misnested_tag': tagcheck,
 'ul_single_empty_item': rx(r'<ul>\s*<li>(?:\s|&nbsp;)*</li>\s*</ul>'),
 'table_empty_row_col': emptytable,
 'q_duplicate_in_qa': dupq,
 'answer_empty': emptyans,
 'glued_words_inline': glued,
 'orphan_DU_marker': rx(r'\(\s*DU\s[^)]{0,30}\)|\bDU\s*[-:]?\s*\d{2}[MN]\b'),
 'double_escaped_entity': rx(r'&amp;(?:amp|lt|gt|nbsp|quot|#\d+|[a-z]{2,6});'),
 'book_name': book,
 'units_plain_vs_subscript(report)': rx(r'\b(?:mmol/L|O2|CO2|H2O|Na\+|PaO2|FiO2|SpO2|HbA1c)\b'),
}
INFO = {'units_plain_vs_subscript(report)'}

def scan(data):
    cnt = {k: 0 for k in DET}; smp = {k: [] for k in DET}; ids = {k: [] for k in DET}
    cons = 0
    for ch, d in data:
        for s in d['sections']:
            prev = None
            for b in s['qa']:
                for k, f in DET.items():
                    r = f(b)
                    if r:
                        cnt[k] += len(r); ids[k].append(b['id'])
                        if len(smp[k]) < 2: smp[k].append(re.sub(r'\s+', ' ', r[0])[:110])
                key = (tuple(b['q']), b['a'])
                if prev == key: cnt.setdefault('identical_consecutive_qa', 0); cnt['identical_consecutive_qa'] += 1; ids.setdefault('identical_consecutive_qa', []).append(b['id']); smp.setdefault('identical_consecutive_qa', []).append(b['id'])
                prev = key
    return cnt, smp, ids

def load(): return [(os.path.basename(f)[:-5], json.load(open(f))) for f in FILES]

# ---------- fixers (clear-cut formatting only) ----------
MOJI = {'â€™': '’', 'â€˜': '‘', 'â€œ': '“', 'â€\x9d': '”', 'â€"': '–', 'â€“': '–', 'â€”': '—', 'Ã©': 'é', 'Ã¨': 'è', 'Â ': ' ', 'Â°': '°', 'Â±': '±', 'Âµ': 'µ', 'Â·': '·', 'â€¢': '•', 'â€¦': '…', 'Ã—': '×', 'Ã¶': 'ö', 'Ã¼': 'ü'}
BUL = re.compile(r'^(\s*(?:<[bi]>)*)\s*[%s*]\s*' % GLYPH)
def fix_html(a):
    for k, v in MOJI.items(): a = a.replace(k, v)
    a = a.replace('�', '').replace('​', '')
    a = re.sub(r'&amp;(amp|lt|gt|nbsp|quot|#\d+);', r'&\1;', a)
    a = re.sub(r'(?:&nbsp;|\xa0){2,}', ' ', a)
    for _ in range(3):
        a = re.sub(r'<(b|i|u|sub|sup)>\s*</\1>', '', a)
        a = re.sub(r'<li>(?:\s|&nbsp;|<br\s*/?>)*</li>', '', a)
        a = re.sub(r'<p>(?:\s|&nbsp;|<br\s*/?>)*</p>', '', a)
        a = re.sub(r'<ul>\s*</ul>', '', a)
    # leading bullet glyphs inside list items
    a = re.sub(r'(<li>)\s*((?:<[bi]>)*)\s*[%s*]\s+' % GLYPH, r'\1\2', a)
    # duplicated Answer labels
    a = re.sub(r'((?:<p>\s*)?(?:<b>)?\s*Ans(?:wer)?\.?\s*:?\s*(?:</b>)?\s*)(?:(?:<b>)?\s*Ans(?:wer)?\.?\s*:?\s*(?:</b>)?\s*)+', r'\1', a)
    # tag-adjacent spacing
    a = re.sub(r'(?<=[^\s>])  +(?=[^\s<])', ' ', a)
    a = re.sub(r'(?<=[A-Za-z0-9\)])[ \t]+([,;.])(?=\s|<|$)', r'\1', a)
    return a.strip()
def fix_q(q):
    q = re.sub(r'^\s*(?:Q\s*[.:)\-]\s*|Q\d+\s*[.:)]\s*|\d+\s*[.)]\s+)', '', q)
    q = re.sub(r'^\s*[%s\-*]\s+' % GLYPH, '', q)
    for k, v in MOJI.items(): q = q.replace(k, v)
    return re.sub(r'  +', ' ', q).strip()

def apply_fixes(data):
    for ch, d in data:
        for s in d['sections']:
            out = []
            for b in s['qa']:
                b['q'] = [x for x in dict.fromkeys(fix_q(x) for x in b['q']) if x]
                b['a'] = fix_html(b['a'])
                for m in re.findall(r'\s*\[DU-(\d{2}[MN])\]', b['a']):
                    if m in b.get('tags', []): b['a'] = re.sub(r'\s*\[DU-%s\]' % m, '', b['a'])
                out.append(b)
            # drop identical consecutive blocks
            ded = []
            for b in out:
                if ded and (ded[-1]['q'], ded[-1]['a']) == (b['q'], b['a']): continue
                ded.append(b)
            s['qa'] = ded

def report(cnt, smp, title):
    print('== ' + title)
    for k in cnt:
        if cnt[k]: print('%-34s %5d  %s' % (k, cnt[k], ' | '.join(smp[k])[:150]))
    print('(classes with 0: %s)' % ', '.join(k for k in cnt if not cnt[k]))

if __name__ == '__main__':
    data = load()
    c0, s0, i0 = scan(data)
    report(c0, s0, 'before')
    if '--fix' in sys.argv:
        apply_fixes(data)
        for (ch, d), f in zip(data, FILES):
            json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1)
        idx = json.load(open(D + '/index.json'))
        for e in idx:
            d = dict(data)[e['slug']]; e['sections'] = len(d['sections']); e['qas'] = sum(len(s['qa']) for s in d['sections'])
        json.dump(idx, open(D + '/index.json', 'w'), ensure_ascii=False, indent=1)
        c1, s1, i1 = scan(load())
        report(c1, s1, 'after')
        json.dump({k: v[:5] for k, v in i1.items() if v}, open('/tmp/clean-qa-ids.json', 'w'))
        print('before->after:', {k: (c0[k], c1[k]) for k in c0 if c0[k] or c1[k]})
