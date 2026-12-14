import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore } from '../lib/hooks'
import { db } from '../lib/db'
import { Back, Icon, PrPill, Row } from '../components/ui'
import { PR_ORDER } from '../lib/content'
import type { Priority } from '../lib/types'
import { Scene } from '../components/Mascot'
import { useEffect } from 'react'
import { loadBank } from './McqPractice'

const MODES = ['written', 'viva', 'long', 'short', 'osce', 'ospe'] as const
type Mode = typeof MODES[number]
const NAMES: Record<Mode, string> = { written: 'Written', viva: 'Viva', long: 'Long case', short: 'Short case', osce: 'OSCE', ospe: 'OSPE' }
const nf = (n: number) => n.toLocaleString('en-US')

export default function Practice() {
  const { mode } = useParams()
  const core = useCore()
  const [nMcq, setNMcq] = useState<number | null>(null)
  useEffect(() => { loadBank().then(b => setNMcq(b.length)).catch(() => {}) }, [])
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  const dueCards = useLiveQuery(() => db.cards.filter(x => !x.suspended && x.due <= Date.now()).count(), []) ?? 0
  if (!core) return <div className="page"><div className="empty">Loading…</div></div>

  const done = new Set(attempts.filter(a => a.kind === 'saq').map(a => a.ref))
  const all = core.topics.flatMap(t => t.qs.map(q => ({ t, q })))
  const authored = core.topics.filter(t => t.authored)
  const caseDone = new Set(attempts.filter(a => a.kind === 'case').map(a => a.ref.split('#')[0]))
  const nCases = core.cases.reduce((a, s) => a + s.cases.length, 0)
  const shortN = (c: { sec: { items: { tag: string }[] }[] }) => c.sec.reduce((a, x) => a + x.items.filter(i => i.tag === 'S').length, 0)

  if (!mode) {
    const status: Record<Mode, string> = {
      written: `${nf(done.size)} of ${nf(all.length)} past Qs done`,
      viva: `${core.cases.reduce((a, s) => a + s.cases.reduce((b, c) => b + c.sec.reduce((x, y) => x + y.items.filter(i => i.tag === 'V').length, 0), 0), 0)} examiner viva questions`,
      long: `${nCases} cases`,
      short: `${core.cases.reduce((a, s) => a + s.cases.reduce((b, c) => b + shortN(c), 0), 0)} short-case questions`,
      osce: 'Coming soon',
      ospe: 'Coming soon',
    }
    return (
      <div className="page">
        <h1 className="title">PRACTICE</h1>
        <div className="tiles">
          {MODES.map(m => (
            <Link key={m} to={`/practice/${m}`} className="tilecard">
              <Scene id={m} small />
              <div className="tt">{NAMES[m]}</div>
              <div className="ts">{status[m]}</div>
            </Link>
          ))}
          <Link to="/practice/mcq" className="tilecard">
            <Scene id="written" small />
            <div className="tt">MCQ quiz</div>
            <div className="ts">{nMcq == null ? 'Single best answer and true/false' : `${nf(nMcq)} ${nMcq === 1 ? 'question' : 'questions'}`}</div>
          </Link>
          <Link to="/practice/cards" className="tilecard">
            <div className="num lg" style={{ width: '100%', aspectRatio: '4 / 3', background: 'var(--soft)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{nf(dueCards)}</div>
            <div className="tt">Cards</div>
            <div className="ts">{nf(dueCards)} due</div>
          </Link>
        </div>
      </div>
    )
  }

  if (mode === 'topics') return <TopicPicker core={core} />

  if (!(MODES as readonly string[]).includes(mode)) {
    return <div className="page"><Back to="/practice" label="Practice" /><div className="empty">Not found</div></div>
  }
  const m = mode as Mode
  const back = <Back to="/practice" label="Practice" />

  if (m === 'written') {
    const nextW = all.find(({ t, q }) => !done.has(`${t.id}#${q.n}`))
    return (
      <div className="page">
        {back}
        <Scene id="written" title="WRITTEN" sub="Past Final Prof questions with marking points" />
        <div className="list">
          {nextW && <Row to={`/write/${nextW.t.id}/${nextW.q.n}`} tile={Icon.pen} title="Next past question by priority" sub={`${nextW.t.name} · ${nf(done.size)} of ${nf(all.length)} done`} />}
          <Row to="/exam" tile={Icon.practice} title="Timed MBBS written mock" sub="Timed past questions, marked afterwards, 60% pass line" />
          <Row to="/practice/topics" tile={Icon.library} title="Pick a topic" sub="Past questions, viva, MCQ and cards by topic" />
        </div>
      </div>
    )
  }

  if (m === 'viva') {
    return (
      <div className="page">
        {back}
        <Scene id="viva" title="VIVA" sub="Examiner chains, level 1 to 5" />
        <div className="list">
          {authored.map(t => <Row key={t.id} to={`/viva/${t.id}`} tile={Icon.viva} title={t.name} sub="Viva chain · level 1 to 5" />)}
          {!authored.length && <div className="row"><span className="grow s">Viva chains arrive with each topic's notes.</span></div>}
        </div>
        <h2 className="sec">Examiner questions from long cases</h2>
        <div className="list">
          {core.cases.filter(s => s.cases.length).map(s => (
            <Row key={s.id} to={`/case/${s.cases[0].id}`} tile={Icon.person} title={s.name} sub={`${s.cases.length} case${s.cases.length === 1 ? '' : 's'} · starts with ${s.cases[0].t}`} />
          ))}
        </div>
      </div>
    )
  }

  if (m === 'long') {
    return (
      <div className="page">
        {back}
        <Scene id="long" title="LONG CASE" sub="Examiner questions for every case" />
        {core.cases.map(s => (
          <div className="list" key={s.id}>
            {s.cases.map(c => { const n = c.sec.reduce((a, x) => a + x.items.length, 0); return (
              <Row key={c.id} to={`/case/${c.id}`} tile={Icon.person} title={c.t} sub={`${s.name} · ${n} examiner questions${caseDone.has(c.id) ? ' · started' : ''}`} />) })}
          </div>
        ))}
      </div>
    )
  }

  if (m === 'short') {
    const groups = core.cases.map(s => ({ s, cs: s.cases.map(c => ({ c, n: shortN(c) })).filter(x => x.n > 0) })).filter(g => g.cs.length)
    return (
      <div className="page">
        {back}
        <Scene id="short" title="SHORT CASE" sub="Focused examination and quick questions" />
        {groups.map(g => (
          <div key={g.s.id}>
            <h2 className="sec">{g.s.name}</h2>
            <div className="list">
              {g.cs.map(({ c, n }) => <Row key={c.id} to={`/case/${c.id}`} tile={Icon.person} title={c.t} sub={`${n} short-case question${n === 1 ? '' : 's'}`} />)}
            </div>
          </div>
        ))}
        {!groups.length && <div className="card read small">No short-case questions yet. They will appear here as cases are tagged.</div>}
      </div>
    )
  }

  const osce = m === 'osce'
  return (
    <div className="page">
      {back}
      <Scene id={m} title={osce ? 'OSCE' : 'OSPE'} sub={osce ? 'Timed stations with checklists' : 'Ten stations, five marks each'} />
      <div className="card read small">
        {osce
          ? 'Timed stations with marking checklists for history taking, examination, counselling and procedures.'
          : '10 stations × 5 marks, with instruments, specimens, X-rays, ECGs and lab reports.'}
        <div className="kicker" style={{ marginTop: 8 }}>Coming soon</div>
      </div>
    </div>
  )
}

function TopicPicker({ core }: { core: NonNullable<ReturnType<typeof useCore>> }) {
  const [q, setQ] = useState('')
  const [paper, setPaper] = useState<'all' | 'P1' | 'P2'>('all')
  const [prs, setPrs] = useState<Priority[]>([])
  const ql = q.trim().toLowerCase()
  const list = core.topics.filter(t => (paper === 'all' || t.paper === paper) && (!prs.length || prs.includes(t.pr)) &&
    (!ql || t.name.toLowerCase().includes(ql) || t.system.toLowerCase().includes(ql)))
    .sort((a, b) => PR_ORDER[a.pr] - PR_ORDER[b.pr] || b.qc - a.qc)
  return (
    <div className="page">
      <Back to="/practice/written" label="Written" />
      <h1 className="title">PICK A TOPIC</h1>
      <input className="input" placeholder="Search topics" value={q} onChange={e => setQ(e.target.value)} aria-label="Search topics" />
      <div className="chips">
        {(['all', 'P1', 'P2'] as const).map(p => <button key={p} className={`chip ${paper === p ? 'on' : ''}`} onClick={() => setPaper(p)}>{p === 'all' ? 'Both papers' : p === 'P1' ? 'Paper I' : 'Paper II'}</button>)}
        {(['MUST', 'HIGH', 'MODERATE', 'LOW'] as Priority[]).map(p => <button key={p} className={`chip ${prs.includes(p) ? 'on' : ''}`} onClick={() => setPrs(prs.includes(p) ? prs.filter(x => x !== p) : [...prs, p])}>{p[0] + p.slice(1).toLowerCase()}</button>)}
      </div>
      <div className="list">{list.map(t => <Row key={t.id} to={`/topic/${t.id}`} title={t.name} sub={`${t.qc} past Qs · last ${t.last}`} right={<PrPill pr={t.pr} />} />)}</div>
      {!list.length && <div className="empty">No topics match.</div>}
    </div>
  )
}
