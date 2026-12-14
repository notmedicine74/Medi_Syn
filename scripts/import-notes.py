"""Import a folder of exported notes (one <Subject>.md + images/ per subject) into content/notes/<source-id>/.
Usage: python3 scripts/import-notes.py <source-id> "<Source title>" <exam> <folder>
Images are converted to WebP (max 1400 px wide) and links rewritten."""
import os, re, sys, json
from PIL import Image

src_id, title, exam, folder = sys.argv[1:5]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'content', 'notes', src_id)
os.makedirs(out, exist_ok=True)

def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

subjects = []
for d in sorted(os.listdir(folder)):
    p = os.path.join(folder, d)
    if not os.path.isdir(p): continue
    mds = [f for f in os.listdir(p) if f.endswith('.md')]
    if not mds: continue
    name = re.sub(r'^.*? - ', '', d) if ' - ' in d else d
    sl = slug(name)
    img_out = os.path.join(out, 'img', sl); os.makedirs(img_out, exist_ok=True)
    mapping = {}
    idir = os.path.join(p, 'images')
    for f in sorted(os.listdir(idir)) if os.path.isdir(idir) else []:
        stem = os.path.splitext(f)[0]
        try:
            im = Image.open(os.path.join(idir, f))
            if im.mode in ('P', 'LA', 'RGBA'): im = im.convert('RGBA')
            else: im = im.convert('RGB')
            if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)))
            im.save(os.path.join(img_out, stem + '.webp'), 'WEBP', quality=82, method=4)
            mapping[f] = stem + '.webp'
        except Exception as e:
            print('skip image', f, e)
    md = open(os.path.join(p, mds[0]), encoding='utf-8').read()
    md = re.sub(r'(\]\(|src=")images/([^)"\s]+)', lambda m: f"{m.group(1)}@IMG@/{mapping.get(m.group(2), m.group(2))}", md)
    open(os.path.join(out, sl + '.md'), 'w', encoding='utf-8').write(md)
    subjects.append({'slug': sl, 'name': name, 'file': sl + '.md'})
    print(f'{name}: {len(mapping)} images')

meta_p = os.path.join(out, 'meta.json')
meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
known = {s['slug']: s for s in meta.get('subjects', [])}
for s in subjects: known[s['slug']] = s
meta.update({'id': src_id, 'title': title, 'exam': exam, 'credit': f'Source: {title.split(" · ")[0]} · used with permission', 'subjects': sorted(known.values(), key=lambda s: s['name'])})
json.dump(meta, open(meta_p, 'w'), indent=1)
