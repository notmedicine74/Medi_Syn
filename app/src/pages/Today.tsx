import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../lib/db'
import { useCore, useSetting } from '../lib/hooks'
import { readiness } from '../lib/stats'
import { Icon, Row, PrPill } from '../components/ui'

export default function Today() {
  const core = useCore()
  const [examDate] = useSetting<string>('examDate', '')
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(Date.now()).filter(c => !c.suspended).count(), []) ?? 0
  const doneRefs = new Set(attempts.filter(a => a.kind === 'saq').map(a => a.ref))
  const vivaRefs = new Set(attempts.filter(a => a.kind === 'viva').map(a => a.topicId))

  const days = examDate ? Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000) : null
  const nextWrite = core?.topics.flatMap(t => t.qs.map(q => ({ t, q }))).find(({ t, q }) => !doneRefs.has(`${t.id}#${q.n}`))
  const nextViva = core?.topics.find(t => t.authored && !vivaRefs.has(t.id)) || core?.topics.find(t => t.authored)
  const nextCase = core?.cases.flatMap(s => s.cases).find(c => !attempts.some(a => a.kind === 'case' && a.ref.startsWith(c.id)))
  const covered = new Set(attempts.map(a => a.topicId)).size
  const W = readiness(attempts, 'saq'), V = readiness(attempts, 'viva'), CL = readiness(attempts, 'case'), M = readiness(attempts, 'mcq')
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="page">
      <div className="head">
        <div>
          <div className="brand">MEDI <b>SYN</b></div>
          <div className="small muted" style={{ marginTop: 6 }}>{date}</div>
          <h1 className="title">TODAY</h1>
        </div>
        <Link to="/search" className="btn ghost sm" aria-label="Search">{Icon.search}</Link>
      </div>

      <div className="banner">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="kicker" style={{ color: '#fff', opacity: .9 }}>Final Prof · Medicine</span>
          <Link to="/more" className="pill" style={{ background: 'rgba(255,255,255,.18)', color: '#fff' }}>
            {days == null ? 'Set exam date' : days >= 0 ? `${days} days left` : 'Exam passed'}
          </Link>
        </div>
        <div className="big">{covered} of {core?.topics.length ?? 230} topics started</div>
        <div className="track"><i style={{ width: `${core ? (100 * covered) / core.topics.length : 0}%` }} /></div>
      </div>

      <h2 className="sec">Today's plan</h2>
      <div className="list">
        {nextViva && <Row to={`/viva/${nextViva.id}`} tile={Icon.viva} title={`Viva chain: ${nextViva.name}`} sub="Viva study mode · level 1 to 5" />}
        {nextWrite && <Row to={`/write/${nextWrite.t.id}/${nextWrite.q.n}`} tile={Icon.pen} title={`Written: ${nextWrite.t.name}`} sub={<>Past question · asked {nextWrite.q.times}× · <PrPill pr={nextWrite.q.priority} /></>} />}
        <Row to="/cards" tile={Icon.cards} tileClass="cream" title={`${due} flashcards due`} sub="Anki mode" />
        {nextCase && <Row to={`/case/${nextCase.id}`} tile={Icon.person} title={`Long case: ${nextCase.t}`} sub="Examiner questions · viva study" />}
      </div>

      <h2 className="sec">Final Prof readiness</h2>
      <div className="grid2">
        {[['Written', W], ['Viva', V], ['Clinical', CL], ['MCQ', M]].map(([label, r]) => {
          const x = r as { pct: number; n: number }
          return (
            <div className="card tight" key={label as string}>
              <div className="stat"><span>{label as string}</span><span style={{ color: x.n ? (x.pct >= 60 ? 'var(--okt)' : 'var(--char)') : 'var(--plum)' }}>{x.n ? `${x.pct}%` : '—'}</span></div>
              <div className="track" style={{ marginTop: 6 }}><i style={{ width: `${x.pct}%`, background: x.pct >= 60 ? 'var(--ok)' : 'var(--warn)' }} /></div>
              <div className="small muted" style={{ marginTop: 4 }}>{x.n} done</div>
            </div>
          )
        })}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Each part of Final Prof passes separately at 60%. Readiness uses your latest attempt at each item.</p>
    </div>
  )
}
