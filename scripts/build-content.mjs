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

console.log(`topics ${topics.length} · authored ${Object.keys(authored).length} · teacher files ${Object.values(teachers).flat().length} · case systems ${cases.length}`);
if (errors.length) { console.error('ERRORS:\n' + errors.join('\n')); process.exitCode = 1; }
