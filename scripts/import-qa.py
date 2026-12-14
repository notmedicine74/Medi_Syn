import re, json, os, html
from bs4 import BeautifulSoup, NavigableString, Tag

SRC = '/home/claude/uploads_in/Endeavour_Study_with_Davidson__1_.html'
MAP = '/home/claude/medisyn/content/sources/studymap.json'
OUT = '/home/claude/medisyn/content/qa/finalprof'
A, B = 247884, 6086845

raw = open(SRC, 'rb').read()[A:B].decode('utf8', 'replace')
raw = re.sub(r'\s*\+\s*Davidson\s*/[^\]<]*', '', raw)
soup = BeautifulSoup(raw, 'html.parser')
for t in soup(['script', 'style']): t.decompose()

BAD = re.compile(r'endeavou?r|davidson', re.I)
KEEP = {'p','b','i','sub','sup','table','thead','tbody','tr','th','td','caption','br','ul','li','strong','em','u'}
RENAME = {'strong': 'b', 'em': 'i'}

def ser(node):
    if isinstance(node, NavigableString):
        return html.escape(str(node), quote=False)
    if not isinstance(node, Tag): return ''
    cls = node.get('class') or []
    if 'mk' in cls or 'anslbl' in cls: return ''
    name = node.name
    if name in ('p','li','td','th') and BAD.search(node.get_text()): return ''
    inner = ''.join(ser(c) for c in node.children)
    if name == 'div' and 'list' in cls: return lst(node)
    if name not in KEEP: return inner
    name = RENAME.get(name, name)
    if name == 'br': return '<br>'
    attrs = ''
    if name in ('td','th'):
        for a in ('colspan','rowspan'):
            if node.get(a): attrs += ' %s="%s"' % (a, node[a])
    if name == 'p' and not inner.strip(): return ''
    return '<%s%s>%s</%s>' % (name, attrs, inner, name)

def lst(node):
    items = []
    for li in node.find_all('div', class_='li', recursive=False):
        lv = next((int(c[1:]) for c in li.get('class', []) if re.fullmatch(r'l\d', c)), 0)
        if BAD.search(li.get_text()): continue
        c = ''.join(ser(x) for x in li.children).strip()
        if c: items.append((lv, c))
    out = ''; stack = []  # open levels
    cur = -1
    for lv, c in items:
        lv = min(lv, cur + 1)
        if lv > cur:
            while cur < lv:
                out += '<ul>'; cur += 1
                if cur < lv: out += '<li>'
            out += '<li>' + c
        else:
            while cur > lv: out += '</li></ul>'; cur -= 1
            out += '</li><li>' + c
    while cur >= 0:
        out += '</li></ul>'; cur -= 1
    return out

def ctext(el):
    for s in el.find_all('span', class_=['qm', 'du']): s.extract()
    return re.sub(r'\s+', ' ', el.get_text()).strip()

dm = json.load(open(MAP))['D']
topics = []
for t in dm:
    names = {t['name'].lower()}
    names.add(re.sub(r'\s*\([^)]*\)', '', t['name']).strip().lower())
    names = {n for n in names if len(n) >= 4}
    topics.append((t['id'], t['paper'], names))

def link(paper, h, qs):
    hay = (h + ' || ' + ' || '.join(qs)).lower()
    return [i for i, p, ns in topics if p == 'P%d' % paper and any(n in hay for n in ns)]

os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
index = []; total_linked = 0
for sec in soup.find_all('section', class_='chapter'):
    paper = int(sec['data-paper']); ch = int(sec['data-ch'])
    slug = 'p%d-c%02d' % (paper, ch)
    title = re.sub(r'\s+', ' ', sec.find('h1', class_='cht').get_text()).strip()
    sections = []; cur = None; n = 0
    for el in sec.find_all(['h2', 'div'], recursive=False):
        if el.name == 'h2':
            h = re.sub(r'\s+', ' ', el.get_text()).strip()
            if BAD.search(h): continue
            cur = {'h': h, 'qa': []}; sections.append(cur); continue
        if 'qa' not in (el.get('class') or []): continue
        qps = el.find_all('p', class_='q', recursive=False)
        tags = []; qs = []
        for p in qps:
            for s in p.find_all('span', class_='du'):
                txt = s.get_text().replace('\xa0', ' ')
                txt = re.sub(r'^\s*DU\s*', '', txt)
                tags += [x.strip() for x in txt.split(',') if x.strip()]
            q = ctext(p)
            if q and not BAD.search(q): qs.append(q)
        if 'du' in el.get('class', []) or tags:
            tags = ['DU'] + [x for x in dict.fromkeys(tags)]
        if not qs: continue
        body = ''.join(ser(c) for c in el.children if c not in qps)
        body = re.sub(r'<p>\s*</p>', '', body).strip()
        if cur is None:
            cur = {'h': 'General', 'qa': []}; sections.append(cur)
        n += 1
        tp = link(paper, cur['h'], qs)
        total_linked += bool(tp)
        cur['qa'].append({'id': '%s-%04d' % (slug, n), 'q': qs, 'a': body, 'tags': tags, 'topics': tp})
    sections = [s for s in sections if s['qa']]
    json.dump({'paper': paper, 'ch': ch, 'title': title, 'sections': sections},
              open(os.path.join(OUT, slug + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    index.append({'slug': slug, 'paper': paper, 'ch': ch, 'title': title, 'sections': len(sections),
                  'qas': sum(len(s['qa']) for s in sections), 'questions': sum(len(a['q']) for s in sections for a in s['qa'])})
index.sort(key=lambda x: (x['paper'], x['ch']))
json.dump([{k: v for k, v in i.items() if k != 'questions'} for i in index], open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, indent=1)
for i in index: print(i['slug'], i['sections'], i['qas'], i['questions'])
print('total qas', sum(i['qas'] for i in index), 'linked', total_linked)
