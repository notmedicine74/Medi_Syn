import { useLiveQuery } from 'dexie-react-hooks'
import { useCore } from '../lib/hooks'
import { db } from '../lib/db'
import { Icon, Row } from '../components/ui'

export default function Practice() {
  const core = useCore()
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  if (!core) return <div className="page"><div className="empty">Loading…</div></div>
  const done = new Set(attempts.filter(a => a.kind === 'saq').map(a => a.ref))
  const all = core.topics.flatMap(t => t.qs.map(q => ({ t, q })))
  const nextW = all.find(({ t, q }) => !done.has(`${t.id}#${q.n}`))
  const authored = core.topics.filter(t => t.authored)
  const caseDone = new Set(attempts.filter(a => a.kind === 'case').map(a => a.ref.split('#')[0]))

  return (
    <div className="page">
      <div><div className="kicker">Study modes</div><h1 className="title">PRACTICE</h1></div>

      <h2 className="sec">Written study mode</h2>
      <div className="list">
        {nextW && <Row to={`/write/${nextW.t.id}/${nextW.q.n}`} tile={Icon.pen} title="Next past question by priority" sub={`${nextW.t.name} · ${done.size} of ${all.length} done`} />}
        <Row to="/library" tile={Icon.library} title="Pick a topic" sub="Library → topic → Past Qs" />
      </div>

      <h2 className="sec">Viva study mode</h2>
      <div className="list">
        {authored.map(t => <Row key={t.id} to={`/viva/${t.id}`} tile={Icon.viva} title={t.name} sub="Viva chain · level 1 to 5" />)}
        {!authored.length && <div className="row"><span className="grow s">Viva chains arrive with each topic's notes.</span></div>}
      </div>

      <h2 className="sec">Long and short cases</h2>
      {core.cases.map(s => (
        <div className="list" key={s.id}>
          {s.cases.map(c => { const n = c.sec.reduce((a, x) => a + x.items.length, 0); return (
            <Row key={c.id} to={`/case/${c.id}`} tile={Icon.person} title={c.t} sub={`${s.name} · ${n} examiner questions${caseDone.has(c.id) ? ' · started' : ''}`} />) })}
        </div>
      ))}

      <h2 className="sec">Exam mode</h2>
      <div className="list">
        <Row to="/exam" tile={Icon.practice} title="MBBS written mock" sub="Timed past questions, marked afterwards, 60% pass line" />
      </div>
      <div className="card read small">FCPS Part-I and MD Part-1 timed MCQ papers arrive with their question packs; the data gym (ECG, X-ray, ABG) comes after.</div>
    </div>
  )
}
