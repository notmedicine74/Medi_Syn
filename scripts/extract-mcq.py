import json,glob,re,os,html,collections
ROOT='/home/claude/medisyn/content'
def clean(s):
    s=re.sub(r'<[^>]+>','',s); s=html.unescape(s)
    return re.sub(r'\s+',' ',s).strip()
SEG=re.compile(r'^\s*<ul>((?:<li>(?:(?!</?ul>|<li>).)*?</li>)+)</ul>\s*<p>\s*Ans\.?\s*(.*?)</p>',re.S)
KEY=re.compile(r'([a-e])\)\s*(?:<b>)?\s*(True|False|T|F)\s*(?:</b>)?(?=[\s,.;<]|$)',re.I)
def parse(b):
    q=b.get('q') or []
    if len(q)!=1: return None
    stem=clean(q[0])
    if not stem: return None
    m=SEG.match(b['a'])   # only the first segment: later stems are not present
    if not m: return None
    items=[clean(x) for x in re.findall(r'<li>(.*?)</li>',m.group(1),re.S)]
    if not 3<=len(items)<=5 or not all(items): return None
    ans=m.group(2)
    # every key must be bold-or-plain T/F; reject anything else in the answer text
    keys=KEY.findall(ans)
    rest=KEY.sub('',ans); rest=re.sub(r'<[^>]+>|[\s,.;]','',rest)
    if rest or not keys: return None
    letters=[k[0].lower() for k in keys]
    vals=[k[1][0].upper()=='T' for k in keys]
    if len(set(letters))!=len(letters): return None
    base=dict(exam=["FINAL","FCPS1"])
    if len(keys)==len(items) and letters==list('abcde'[:len(items)]):
        return dict(type='MTF',stem=stem,items=[{"t":t,"ok":v} for t,v in zip(items,vals)])
    if len(keys)==1 and vals[0] and len(items)>=4 and 'abcde'.index(letters[0])<len(items):
        i='abcde'.index(letters[0])
        return dict(type='SBA',stem=stem,opts=[{"t":t,"ok":j==i} for j,t in enumerate(items)])
    return None
out=[];per=collections.Counter()
for f in sorted(glob.glob(ROOT+'/qa/finalprof/p[12]-c*.json')):
    ch=os.path.basename(f)[:-5]; d=json.load(open(f))
    for s in d['sections']:
        for b in s['qa']:
            r=parse(b)
            if not r: continue
            rec={"id":"fq-%s-1"%b['id'],"type":r['type'],"exam":["FINAL","FCPS1"],"stem":r['stem']}
            for k in('items','opts'):
                if k in r: rec[k]=r[k]
            rec.update(src=b['id'],chapter=ch,section=s['h'],du=[t for t in b.get('tags',[]) if t!='DU'])
            out.append(rec);per[ch]+=1
json.dump(out,open(ROOT+'/mcq/finalprof-qa.json','w'),ensure_ascii=False,indent=1)
t=collections.Counter(r['type'] for r in out)
print(len(out),dict(t));print(dict(per))
for r in (next(r for r in out if r['type']=='MTF'),next((r for r in out if r['type']=='SBA'),None)):
    print(json.dumps(r,ensure_ascii=False))
