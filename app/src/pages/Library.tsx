import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore, useSetting } from '../lib/hooks'
import { db } from '../lib/db'
import { PR_ORDER, yearOf, loadNotesIndex } from '../lib/content'
import type { NotesLib } from '../lib/content'
import { SECTIONS } from '../lib/sections'
import { Mascot, Scene } from '../components/Mascot'
import type { Priority, TopicIndex } from '../lib/types'
import { Back, PrPill, Row } from '../components/ui'

const PRS: Priority[] = ['MUST', 'HIGH', 'MODERATE', 'LOW']

export default function Library() {
  const { section } = useParams()
  const sec = section ? SECTIONS.find(x => x.id === section) : undefined
  if (section && !sec) return <div className="page"><Back to="/library" label="Library" /><div className="empty">Not found</div></div>
  if (sec && sec.kind === 'shelves') return <Shelves sec={sec} />
  return <Topics paper={sec?.paper} sec={sec} />
}

function Shelves({ sec }: { sec: (typeof SECTIONS)[number] }) {
  const [libs, setLibs] = useState<NotesLib[] | null>(null)
  useEffect(() => { loadNotesIndex().then(setLibs) }, [])
  let mascotUsed = false
  return (
    <div className="page">
      <Back to="/library" label="Library" />
      <Scene id={sec.scene} title={sec.title.toUpperCase()} sub={sec.sub} />
      {libs && sec.shelves?.map(sh => {
        const lib = libs.find(l => l.id === sh.id)
        if (lib) return (
          <section key={sh.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="sec">{sh.title}</h2>
            <div className="list">{lib.subjects.map(s => <Row key={s.slug} to={`/notes/${lib.id}/${s.slug}`} title={s.name} sub={`${s.topics.length} topics`} />)}</div>
            {lib.credit && <div className="small muted">{lib.credit}</div>}
          </section>
        )
        const showM = !mascotUsed
        mascotUsed = true
        return (
          <section key={sh.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="sec">{sh.title}</h2>
            <div className="tilecard">
              {showM ? <div className="empty-m"><Mascot pose="empty" h={110} /><div>Coming soon. Send the files and they'll appear here.</div></div>
                : <div className="empty-m">Coming soon. Send the files and they'll appear here.</div>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Topics({ paper: fixed, sec }: { paper?: 'P1' | 'P2'; sec?: (typeof SECTIONS)[number] }) {
  const core = useCore()
  const [view, setView] = useSetting<'system' | 'priority'>('libView', 'system')
  const paper = fixed ?? 'all'
  const [prs, setPrs] = useState<Priority[]>([])
  const [since, setSince] = useState(false)
  const [status, setStatus] = useState<'all' | 'notes' | 'untouched' | 'checked'>('all')
  const [q, setQ] = useState('')
  const [libs, setLibs] = useState<NotesLib[]>([])
  useEffect(() => { if (!fixed) loadNotesIndex().then(setLibs) }, [fixed])
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  const flags = useLiveQuery(() => db.flags.toArray(), []) || []
  const touched = new Set(attempts.map(a => a.topicId))
  const checked = new Set(flags.filter(f => f.value && f.id.startsWith('checked:')).map(f => f.id.slice(8)))

  const list = useMemo(() => {
    if (!core) return []
    const ql = q.trim().toLowerCase()
    return core.topics.filter(t =>
      (paper === 'all' || t.paper === paper) &&
      (!prs.length || prs.includes(t.pr)) &&
      (!since || t.qs.some(x => x.years.some(y => yearOf(y) >= 2020))) &&
      (status === 'all' || (status === 'notes' && t.authored) || (status === 'untouched' && !touched.has(t.id)) || (status === 'checked' && checked.has(t.id))) &&
      (!ql || t.name.toLowerCase().includes(ql) || t.system.toLowerCase().includes(ql) || t.qs.some(x => x.text.toLowerCase().includes(ql))))
  }, [core, paper, prs, since, status, q, attempts.length, flags.length])

  if (!core) return <div className="page"><div className="empty">Loading…</div></div>

  const row = (t: TopicIndex) => (
    <Row key={t.id} to={`/topic/${t.id}`} title={<>{t.name}{touched.has(t.id) && <span style={{ color: 'var(--ok)', marginLeft: 6 }}>●</span>}</>}
      sub={<>{t.qc} past Qs · last {t.last}{t.authored ? ' · notes ready' : ''}</>} right={<PrPill pr={t.pr} />} />
  )

  const tiles = !sec

  const groups = view === 'system'
    ? core.systems.filter(s => paper === 'all' || s.paper === paper).map(s => ({ key: s.id, title: `${s.paper === 'P1' ? 'Paper I' : 'Paper II'} · ${s.name}`, items: list.filter(t => t.sid === s.id).sort((a, b) => PR_ORDER[a.pr] - PR_ORDER[b.pr] || b.qc - a.qc) }))
    : PRS.map(p => ({ key: p, title: `${p[0]}${p.slice(1).toLowerCase()} priority`, items: list.filter(t => t.pr === p) }))

  const search = <input className="input" placeholder="Search topics and past questions" value={q} onChange={e => setQ(e.target.value)} aria-label="Search topics" />

  if (tiles && !q.trim()) return (
    <div className="page">
      <div className="head"><div><div className="kicker">Final Prof · Medicine</div><h1 className="title">LIBRARY</h1></div></div>
      {search}
      <div className="tiles">
        {SECTIONS.map(s => {
          const sub = s.kind === 'paper' ? `${core.topics.filter(t => t.paper === s.paper).length} topics`
            : `${(s.shelves || []).filter(sh => libs.some(l => l.id === sh.id)).length} of ${(s.shelves || []).length} ready`
          return (
            <Link key={s.id} to={`/library/${s.id}`} className="tilecard">
              <Scene id={s.scene} small />
              <div className="tt">{s.title}</div>
              <div className="ts">{sub}</div>
            </Link>
          )
        })}
      </div>
    </div>
  )

  if (tiles) return (
    <div className="page">
      <div className="head"><div><div className="kicker">Final Prof · Medicine</div><h1 className="title">LIBRARY</h1></div>
        <span className="small muted">{list.length} of {core.topics.length}</span></div>
      {search}
      {list.length ? <div className="list">{list.map(row)}</div> : <div className="empty">No topics match.</div>}
    </div>
  )

  return (
    <div className="page">
      <Back to="/library" label="Library" />
      <Scene id="finalprof" title={sec!.title.toUpperCase()} sub={sec!.sub} />
      <div className="head"><span className="small muted">{list.length} of {core.topics.filter(t => t.paper === paper).length}</span></div>
      {search}
      <div className="seg" role="tablist" aria-label="Group by">
        <button className={view === 'system' ? 'on' : ''} onClick={() => setView('system')}>By system</button>
        <button className={view === 'priority' ? 'on' : ''} onClick={() => setView('priority')}>By priority</button>
      </div>
      <div className="chips" aria-label="Filters">
        {PRS.map(p => <button key={p} className={`chip ${prs.includes(p) ? 'on' : ''}`} onClick={() => setPrs(prs.includes(p) ? prs.filter(x => x !== p) : [...prs, p])}>{p[0] + p.slice(1).toLowerCase()}</button>)}
        <button className={`chip ${since ? 'on' : ''}`} onClick={() => setSince(!since)}>Asked since 2020</button>
        {(['notes', 'untouched', 'checked'] as const).map(s => <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(status === s ? 'all' : s)}>{s === 'notes' ? 'Has notes' : s === 'untouched' ? 'Not started' : 'Checked by me'}</button>)}
      </div>
      {groups.filter(g => g.items.length).map(g => (
        <section key={g.key} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="sec">{g.title} <span className="small muted">({g.items.length})</span></h2>
          <div className="list">{g.items.map(row)}</div>
        </section>
      ))}
      {!list.length && <div className="empty">No topics match these filters.</div>}
    </div>
  )
}
