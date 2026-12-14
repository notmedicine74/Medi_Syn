import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore, useSetting } from '../lib/hooks'
import { db } from '../lib/db'
import { PR_ORDER, yearOf } from '../lib/content'
import type { Priority, TopicIndex } from '../lib/types'
import { PrPill, Row } from '../components/ui'

const PRS: Priority[] = ['MUST', 'HIGH', 'MODERATE', 'LOW']

export default function Library() {
  const core = useCore()
  const [view, setView] = useSetting<'system' | 'priority'>('libView', 'system')
  const [paper, setPaper] = useState<'all' | 'P1' | 'P2'>('all')
  const [prs, setPrs] = useState<Priority[]>([])
  const [since, setSince] = useState(false)
  const [status, setStatus] = useState<'all' | 'notes' | 'untouched' | 'checked'>('all')
  const [q, setQ] = useState('')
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

  const groups = view === 'system'
    ? core.systems.filter(s => paper === 'all' || s.paper === paper).map(s => ({ key: s.id, title: `${s.paper === 'P1' ? 'Paper I' : 'Paper II'} · ${s.name}`, items: list.filter(t => t.sid === s.id).sort((a, b) => PR_ORDER[a.pr] - PR_ORDER[b.pr] || b.qc - a.qc) }))
    : PRS.map(p => ({ key: p, title: `${p[0]}${p.slice(1).toLowerCase()} priority`, items: list.filter(t => t.pr === p) }))

  return (
    <div className="page">
      <div className="head"><div><div className="kicker">Final Prof · Medicine</div><h1 className="title">LIBRARY</h1></div>
        <span className="small muted">{list.length} of {core.topics.length}</span></div>
      <div className="list"><Row to="/notes" tile={<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /></svg>} title="Notes library" sub="PashTaste 1 · MRCP Part 1 notes, more to come" /></div>
      <input className="input" placeholder="Search topics and past questions" value={q} onChange={e => setQ(e.target.value)} aria-label="Search topics" />
      <div className="seg" role="tablist" aria-label="Group by">
        <button className={view === 'system' ? 'on' : ''} onClick={() => setView('system')}>By system</button>
        <button className={view === 'priority' ? 'on' : ''} onClick={() => setView('priority')}>By priority</button>
      </div>
      <div className="chips" aria-label="Filters">
        {(['all', 'P1', 'P2'] as const).map(p => <button key={p} className={`chip ${paper === p ? 'on' : ''}`} onClick={() => setPaper(p)}>{p === 'all' ? 'Both papers' : p === 'P1' ? 'Paper I' : 'Paper II'}</button>)}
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
