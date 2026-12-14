import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore, useSetting } from '../lib/hooks'
import { db } from '../lib/db'
import { PR_ORDER, loadCrosswalk, loadNotesIndex, loadQaChapter, loadQaIndex } from '../lib/content'
import type { Crosswalk, NotesLib, QaIndexItem, QaItem } from '../lib/content'
import { QaCard } from './Read'
import { SECTIONS } from '../lib/sections'
import { Mascot, Scene } from '../components/Mascot'
import type { Priority, TopicIndex } from '../lib/types'
import { Back, Icon, PrPill, Row, pl } from '../components/ui'

const PRS: Priority[] = ['MUST', 'HIGH', 'MODERATE', 'LOW']

export default function Library() {
  const { section, system } = useParams()
  const sec = section ? SECTIONS.find(x => x.id === section) : undefined
  if (section && !sec) return <div className="page"><Back to="/library" label="Library" /><div className="empty">Not found</div></div>
  if (sec && sec.kind === 'shelves') return <Shelves sec={sec} />
  if (sec && sec.kind === 'paper' && system) return <SystemPage sec={sec} systemId={system} />
  if (sec && sec.kind === 'paper') return <PaperPage sec={sec} />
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
            <div className="list">{lib.subjects.map(s => <Row key={s.slug} to={`/notes/${lib.id}/${s.slug}`} title={s.name} sub={pl(s.topics.length, 'topic')} />)}</div>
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
  const [q, setQ] = useState('')
  const [libs, setLibs] = useState<NotesLib[]>([])
  useEffect(() => { if (!fixed) loadNotesIndex().then(setLibs) }, [fixed])
  const [qa, setQa] = useState<QaIndexItem[]>([])
  useEffect(() => { loadQaIndex().then(setQa) }, [])
  const flags = useLiveQuery(() => db.flags.toArray(), []) || []
  const readSet = new Set(flags.filter(f => f.value && f.id.startsWith('read:qa:')).map(f => f.id.slice(8)))

  const list = useMemo(() => {
    if (!core) return []
    const ql = q.trim().toLowerCase()
    return core.topics.filter(t =>
      (paper === 'all' || t.paper === paper) &&
      (!prs.length || prs.includes(t.pr)) &&
      (!ql || t.name.toLowerCase().includes(ql) || t.system.toLowerCase().includes(ql) || t.qs.some(x => x.text.toLowerCase().includes(ql))))
  }, [core, paper, prs, q])

  if (!core) return <div className="page"><div className="empty">Loading…</div></div>

  const row = (t: TopicIndex) => (
    <Row key={t.id} to={`/read/topic/${t.id}`} title={t.name}
      sub={<>{t.system}{t.authored ? ' · notes ready' : ''}</>} right={<PrPill pr={t.pr} />} />
  )

  const tiles = !sec

  const groups = view === 'system'
    ? core.systems.filter(s => paper === 'all' || s.paper === paper).map(s => ({ key: s.id, title: `${s.paper === 'P1' ? 'Paper I' : 'Paper II'} · ${s.name}`, items: list.filter(t => t.sid === s.id).sort((a, b) => PR_ORDER[a.pr] - PR_ORDER[b.pr] || b.qc - a.qc) }))
    : PRS.map(p => ({ key: p, title: `${p[0]}${p.slice(1).toLowerCase()} priority`, items: list.filter(t => t.pr === p) }))

  const search = <input className="input" placeholder="Search topics" value={q} onChange={e => setQ(e.target.value)} aria-label="Search topics" />

  if (tiles && !q.trim()) return (
    <div className="page">
      <div className="head"><div><div className="kicker">Final Prof · Medicine</div><h1 className="title">LIBRARY</h1></div></div>
      {search}
      <div className="tiles">
        {SECTIONS.map(s => {
          const sub = s.kind === 'paper' ? pl(core.topics.filter(t => t.paper === s.paper).length, 'topic')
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
      </div>
      {!q.trim() && qa.some(c => c.paper === (paper === 'P1' ? 1 : 2)) && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="sec">Final Prof Q&amp;A</h2>
          <div className="list">{qa.filter(c => c.paper === (paper === 'P1' ? 1 : 2)).map(c => (
            <Row key={c.slug} to={`/read/qa/${c.slug}`} title={<>{c.ch}. {c.title}{readSet.has(c.slug) && <span style={{ color: 'var(--okt)', marginLeft: 6 }}>✓</span>}</>} sub={`${c.qas} questions · ${c.sections} sections`} />))}</div>
        </section>
      )}
      <h2 className="sec">Topic notes</h2>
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

function useCw() {
  const [cw, setCw] = useState<Crosswalk | null>(null)
  useEffect(() => { loadCrosswalk().then(setCw) }, [])
  return cw
}

function PaperPage({ sec }: { sec: (typeof SECTIONS)[number] }) {
  const core = useCore()
  const cw = useCw()
  const [qa, setQa] = useState<QaIndexItem[]>([])
  useEffect(() => { loadQaIndex().then(setQa) }, [])
  const flags = useLiveQuery(() => db.flags.toArray(), []) || []
  const readSet = new Set(flags.filter(f => f.value && f.id.startsWith('read:qa:')).map(f => f.id.slice(8)))
  const qaCount = useMemo(() => {
    const m: Record<string, number> = {}
    if (cw) for (const s of Object.values(cw.qaSystem)) m[s] = (m[s] || 0) + 1
    return m
  }, [cw])
  if (!core) return <div className="page"><div className="empty">Loading…</div></div>
  const pn = sec.paper === 'P1' ? 1 : 2
  const chapters = qa.filter(c => c.paper === pn)
  return (
    <div className="page">
      <Back to="/library" label="Library" />
      <Scene id={sec.scene} title={sec.title.toUpperCase()} sub={sec.sub} />
      <div className="tiles">
        {core.systems.filter(s => s.paper === sec.paper).map(s => {
          const n = core.topics.filter(t => t.sid === s.id).length
          return (
            <Link key={s.id} to={`/library/${sec.id}/${s.id}`} className="systile">
              <span className="tile">{Icon.book}</span>
              <div className="tt">{s.name}</div>
              <div className="ts">{pl(n, 'topic')}{cw ? ` · ${pl(qaCount[s.id] || 0, 'Q&A')}` : ''}</div>
            </Link>
          )
        })}
      </div>
      {chapters.length > 0 && (
        <details className="fold">
          <summary>Read Final Prof Q&amp;A by chapter</summary>
          <div className="list">{chapters.map(c => (
            <Row key={c.slug} to={`/read/qa/${c.slug}`} title={<>{c.ch}. {c.title}{readSet.has(c.slug) && <span style={{ color: 'var(--okt)', marginLeft: 6 }}>✓</span>}</>} sub={`${c.qas} questions`} />))}</div>
        </details>
      )}
    </div>
  )
}

function MoreGroup({ h, items }: { h: string; items: QaItem[] }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="fold" onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>{h} <span className="small muted">({items.length})</span></summary>
      {open && <div className="fold-body">{items.map(x => <QaCard key={x.id} qa={x} hideAll />)}</div>}
    </details>
  )
}

function SystemPage({ sec, systemId }: { sec: (typeof SECTIONS)[number]; systemId: string }) {
  const core = useCore()
  const cw = useCw()
  const [q, setQ] = useState('')
  const [groups, setGroups] = useState<{ h: string; items: QaItem[] }[] | null>(null)
  useEffect(() => {
    if (!cw) return
    let live = true
    setGroups(null)
    ;(async () => {
      const map = new Map<string, QaItem[]>()
      for (const [slug, sids] of Object.entries(cw.chapterSystems)) {
        if (!sids.includes(systemId)) continue
        const ch = await loadQaChapter(slug)
        ch?.sections.forEach(s => s.qa.forEach(x => {
          if (cw.qaSystem[x.id] === systemId && !cw.qaTopic[x.id]) {
            const k = s.h || ch.title
            if (!map.has(k)) map.set(k, [])
            map.get(k)!.push(x)
          }
        }))
        if (!live) return
      }
      if (live) setGroups([...map].map(([h, items]) => ({ h, items })))
    })()
    return () => { live = false }
  }, [cw, systemId])
  const sys = core?.systems.find(s => s.id === systemId)
  const topics = useMemo(() => {
    if (!core) return []
    const ql = q.trim().toLowerCase()
    return core.topics.filter(t => t.sid === systemId && (!ql || t.name.toLowerCase().includes(ql)))
      .sort((a, b) => PR_ORDER[a.pr] - PR_ORDER[b.pr] || b.qc - a.qc)
  }, [core, systemId, q])
  const counts = useMemo(() => {
    const qaN: Record<string, number> = {}, nN: Record<string, number> = {}
    if (cw) {
      for (const t of Object.values(cw.qaTopic)) qaN[t] = (qaN[t] || 0) + 1
      for (const t of Object.values(cw.notesTopic)) nN[t] = (nN[t] || 0) + 1
    }
    return { qaN, nN }
  }, [cw])
  if (!core) return <div className="page"><div className="empty">Loading…</div></div>
  const back = `/library/${sec.id}`
  if (!sys) return <div className="page"><Back to={back} label={sec.title} /><div className="empty">System not found.</div></div>
  const card = (t: TopicIndex) => {
    const bits = [counts.qaN[t.id] && pl(counts.qaN[t.id], 'Q&A'), counts.nN[t.id] && pl(counts.nN[t.id], 'MRCP note'), t.authored && 'notes'].filter(Boolean).join(' · ')
    return (
      <Link key={t.id} to={`/read/topic/${t.id}`} className="systile">
        <div className="tt">{t.name}</div>
        <div><PrPill pr={t.pr} /></div>
        {bits && <div className="ts">{bits}</div>}
      </Link>
    )
  }
  const ql = q.trim().toLowerCase()
  const shownGroups = (groups || []).map(g => ({ h: g.h, items: ql ? g.items.filter(x => x.q.some(t => t.toLowerCase().includes(ql))) : g.items })).filter(g => g.items.length)
  return (
    <div className="page">
      <Back to={back} label={sec.title} />
      <div className="kicker">{sec.title}</div>
      <h1 className="title">{sys.name.toUpperCase()}</h1>
      <input className="input" placeholder="Search this system" value={q} onChange={e => setQ(e.target.value)} aria-label="Search" />
      {topics.length > 12
        ? <div className="list">{topics.map(t => <Row key={t.id} to={`/read/topic/${t.id}`} title={t.name}
            sub={[counts.qaN[t.id] && pl(counts.qaN[t.id], 'Q&A'), counts.nN[t.id] && pl(counts.nN[t.id], 'MRCP note'), t.authored && 'notes'].filter(Boolean).join(' · ') || undefined} right={<PrPill pr={t.pr} />} />)}</div>
        : <div className="tiles">{topics.map(card)}</div>}
      {!topics.length && <div className="empty">No topics match.</div>}
      {groups === null ? <div className="small muted">Loading more Q&amp;As…</div> : shownGroups.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="sec">More Q&amp;As in this system</h2>
          {shownGroups.map(g => <MoreGroup key={g.h + ql} h={g.h} items={g.items} />)}
        </section>
      )}
    </div>
  )
}
