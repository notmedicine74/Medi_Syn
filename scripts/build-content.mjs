// Builds the app's content packs from /content into /app/public/packs.
// Run: node scripts/build-content.mjs   (from the repo root)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const C = (...p) => path.join(root, 'content', ...p);
const OUT = path.join(root, 'app', 'public', 'packs');
fs.mkdirSync(path.join(OUT, 'topics'), { recursive: true });

const sm = JSON.parse(fs.readFileSync(C('sources', 'studymap.json'), 'utf8'));
const PR = { MUST: 0, HIGH: 1, MODERATE: 2, LOW: 3 };

// ---------- authored topics ----------
const authored = {};
const errors = [];
const topicDir = C('topics');
for (const f of fs.existsSync(topicDir) ? fs.readdirSync(topicDir) : []) {
  if (!f.endsWith('.json')) continue;
  try {
    const t = JSON.parse(fs.readFileSync(path.join(topicDir, f), 'utf8'));
    if (!t.id) throw new Error('missing id');
    authored[t.id] = t;
  } catch (e) { errors.push(`${f}: ${e.message}`); }
}

// ---------- teacher notes (Markdown with optional front matter) ----------
const teachers = {};
const tDir = C('teachers');
for (const f of fs.existsSync(tDir) ? fs.readdirSync(tDir) : []) {
  if (!f.endsWith('.md')) continue;
  const raw = fs.readFileSync(path.join(tDir, f), 'utf8');
  let meta = {}, body = raw;
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    body = raw.slice(m[0].length);
    for (const line of m[1].split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  const topics = (meta.topics || '').split(',').map(s => s.trim()).filter(Boolean);
  const note = { file: f, title: meta.title || f.replace(/\.md$/, ''), teacher: meta.teacher || '', date: meta.date || '', md: body };
  for (const id of topics) (teachers[id] = teachers[id] || []).push(note);
  if (!topics.length) (teachers._unlinked = teachers._unlinked || []).push(note);
}

// ---------- core index ----------
const topics = sm.D.map(d => ({
  id: d.id, sid: d.sid, paper: d.paper, system: d.system, name: d.name,
  pr: d.pr, qc: d.qc, last: d.last, parts: d.parts,
  qs: d.qs.map(q => ({ n: q.n, text: q.text, parts: q.parts, times: q.times, years: q.years, priority: q.priority, type: q.type })),
  authored: !!authored[d.id],
  teacher: (teachers[d.id] || []).length,
}));
topics.sort((a, b) => PR[a.pr] - PR[b.pr] || b.qc - a.qc);

const systems = sm.SYS.map(s => ({ id: s.id, paper: s.paper, name: s.name, group: s.group, ds: s.ds }));

// long cases: flatten into case items (viva / short / long questions)
const cases = sm.LC.map(s => ({
  id: s.id, name: s.s,
  cases: s.cases.map(c => ({
    id: c.id, t: c.t, m: c.m, src: c.src,
    sec: c.sec.map(x => ({ title: x.title, m: x.m, tp: x.tp || [], items: x.items.map(([q, tag]) => ({ q, tag })) })),
  })),
}));

const core = { built: new Date().toISOString(), counts: sm.TC, topics, systems, cases, syllabus: sm.SYL };
fs.writeFileSync(path.join(OUT, 'core.json'), JSON.stringify(core));

// drawn diagrams: content/diagrams/<topic-id>--<slot>.svg
const dDir = C('diagrams');
const diagrams = {};
for (const f of fs.existsSync(dDir) ? fs.readdirSync(dDir) : []) {
  const m = f.match(/^(.+)--(\d+)\.svg$/); if (!m) continue;
  (diagrams[m[1]] = diagrams[m[1]] || []).push({ slot: +m[2], svg: fs.readFileSync(path.join(dDir, f), 'utf8') });
}
for (const [id, t] of Object.entries(authored)) {
  const dg = (diagrams[id] || []).sort((a, b) => a.slot - b.slot).map(d => ({ ...d, title: (t.images || []).find(i => i.slot === d.slot)?.shows || '' }));
  fs.writeFileSync(path.join(OUT, 'topics', `${id}.json`), JSON.stringify({ ...t, diagrams: dg, teacherNotes: teachers[id] || [] }));
}
// teacher notes for topics without authored content
const tOnly = {};
for (const [id, list] of Object.entries(teachers)) if (!authored[id]) tOnly[id] = list;
fs.writeFileSync(path.join(OUT, 'teachers.json'), JSON.stringify(tOnly));


// ---------- notes libraries (content/notes/<source>/meta.json + <subject>.md + img/) ----------
const nDir = C('notes');
const notesIndex = [];
const cleanMd = md => {
  let lines = md.split('\n').filter(l => !/^#{1,6}\s*$/.test(l));
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/);
    if (m) { // drop a heading with no content before the next heading of the same or higher level
      let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
      const n = j < lines.length && lines[j].match(/^(#{1,6})\s/);
      if (n && n[1].length <= m[1].length) continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n').replace(/\\<(https?:\/\/[^\s>\\]+)\\?>/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
};
for (const src of fs.existsSync(nDir) ? fs.readdirSync(nDir) : []) {
  const metaP = path.join(nDir, src, 'meta.json'); if (!fs.existsSync(metaP)) continue;
  const meta = JSON.parse(fs.readFileSync(metaP, 'utf8'));
  const outDir = path.join(OUT, 'notes', src); fs.mkdirSync(outDir, { recursive: true });
  const subs = [];
  for (const s of meta.subjects) {
    const raw = fs.readFileSync(path.join(nDir, src, s.file), 'utf8').replaceAll('@IMG@', `./packs/notes/${src}/img/${s.slug}`);
    const parts = raw.split(/<!--\s*Tab\s*\d+\s*-->/).map(x => x.trim()).filter(Boolean);
    const seen = new Set(), titles = {};
    const topics = [];
    for (const part of parts) {
      const m = part.match(/^#\s+(.+)$/m);
      let title = m ? m[1].trim() : `Topic ${topics.length + 1}`;
      const md = cleanMd(m ? part.replace(m[0], '') : part);
      if (seen.has(title + '\u0000' + md)) continue; // identical duplicate tab
      seen.add(title + '\u0000' + md);
      titles[title] = (titles[title] || 0) + 1;
      if (titles[title] > 1) title = `${title} (${titles[title]})`;
      topics.push({ n: topics.length + 1, title, md });
    }
    fs.writeFileSync(path.join(outDir, `${s.slug}.json`), JSON.stringify({ subject: s.name, topics }));
    subs.push({ slug: s.slug, name: s.name, topics: topics.map(x => ({ n: x.n, title: x.title })) });
    const imgSrc = path.join(nDir, src, 'img', s.slug);
    if (fs.existsSync(imgSrc)) fs.cpSync(imgSrc, path.join(outDir, 'img', s.slug), { recursive: true });
  }
  notesIndex.push({ id: meta.id, title: meta.title, exam: meta.exam, credit: meta.credit, subjects: subs });
}
fs.mkdirSync(path.join(OUT, 'notes'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'notes', 'index.json'), JSON.stringify(notesIndex));
console.log(`notes libraries ${notesIndex.length} · topics ${notesIndex.reduce((a, l) => a + l.subjects.reduce((b, s) => b + s.topics.length, 0), 0)}`);

// ---------- Q&A books (content/qa/<book>/index.json + <slug>.json) ----------
const qDir = C('qa');
for (const book of fs.existsSync(qDir) ? fs.readdirSync(qDir) : []) {
  const src = path.join(qDir, book); if (!fs.existsSync(path.join(src, 'index.json'))) continue;
  fs.cpSync(src, path.join(OUT, 'qa', book), { recursive: true });
  console.log(`qa book ${book}: ${JSON.parse(fs.readFileSync(path.join(src, 'index.json'), 'utf8')).length} chapters`);
}

// ---------- crosswalk + MCQ bank ----------
const cwP = C('crosswalk.json');
const cw = fs.existsSync(cwP) ? JSON.parse(fs.readFileSync(cwP, 'utf8')) : { qaTopic: {}, qaSystem: {}, chapterSystems: {}, notesTopic: {} };
fs.writeFileSync(path.join(OUT, 'crosswalk.json'), JSON.stringify({ qaTopic: cw.qaTopic, qaSystem: cw.qaSystem, chapterSystems: cw.chapterSystems, notesTopic: cw.notesTopic }));
const sidOf = Object.fromEntries(sm.D.map(d => [d.id, d.sid]));
const bank = [];
const mDir = C('mcq');
const bankMeta = fs.existsSync(path.join(mDir, 'banks.json')) ? JSON.parse(fs.readFileSync(path.join(mDir, 'banks.json'), 'utf8')) : {};
const sectionOf = b => bankMeta[b]?.section || 'final';
for (const f of fs.existsSync(mDir) ? fs.readdirSync(mDir) : []) {
  if (!f.endsWith('.json') || f === 'banks.json') continue;
  for (const m of JSON.parse(fs.readFileSync(path.join(mDir, f), 'utf8'))) {
    const topic = cw.qaTopic[m.src] || null;
    bank.push({ ...m, bank: f.replace(/\.json$/, ''), section: sectionOf(f.replace(/\.json$/, '')), topic, system: m.system || (topic ? sidOf[topic] : (cw.qaSystem[m.src] || null)) });
  }
}
for (const [id, t] of Object.entries(authored)) for (const m of t.mcq || []) bank.push({ ...m, id: `${id}:${m.id}`, bank: 'medisyn', section: 'final', topic: id, system: sidOf[id] || null });
fs.mkdirSync(path.join(OUT, 'mcq'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'mcq', 'bank.json'), JSON.stringify(bank));
fs.writeFileSync(path.join(OUT, 'mcq', 'banks.json'), JSON.stringify(bankMeta));
console.log(`mcq bank ${bank.length}`);

console.log(`topics ${topics.length} · authored ${Object.keys(authored).length} · teacher files ${Object.values(teachers).flat().length} · case systems ${cases.length}`);
if (errors.length) { console.error('ERRORS:\n' + errors.join('\n')); process.exitCode = 1; }
