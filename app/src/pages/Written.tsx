import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCore, useTopic } from '../lib/hooks'
import { record } from '../lib/stats'
import { addCard } from '../lib/srs'
import { Back, Md, PrPill, toast } from '../components/ui'

export default function Written() {
  const { id = '', n = '1' } = useParams()
  const core = useCore()
  const topic = useTopic(id)
  const nav = useNavigate()
  const [answer, setAnswer] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [marks, setMarks] = useState<number[]>([])
  const [self, setSelf] = useState(5)
  const [start] = useState(Date.now())
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  useEffect(() => { setAnswer(''); setRevealed(false); setMarks([]); setSelf(5) }, [id, n])

  const t = core?.topics.find(x => x.id === id)
  const q = t?.qs.find(x => String(x.n) === n)
  const saq = topic?.saq?.find(s => String(s.past) === n)
  const next = useMemo(() => {
    if (!core || !t) return null
    const i = t.qs.findIndex(x => String(x.n) === n)
    if (i >= 0 && i < t.qs.length - 1) return `/write/${t.id}/${t.qs[i + 1].n}`
    const ti = core.topics.findIndex(x => x.id === t.id)
    const nt = core.topics[ti + 1]
    return nt ? `/write/${nt.id}/${nt.qs[0]?.n ?? 1}` : null
  }, [core, t, n])

  if (!core || topic === undefined) return <div className="page"><div className="empty">Loading…</div></div>
  if (!t || !q) return <div className="page"><Back /><div className="empty">Question not found.</div></div>

  const total = saq ? saq.points.reduce((s, p) => s + p.m, 0) : 10
  const got = saq ? saq.points.reduce((s, p, k) => s + (marks[k] ?? 0) * p.m, 0) : self
  const secs = Math.floor((now - start) / 1000)

  async function save() {
    await record({ kind: 'saq', topicId: id, ref: `${id}#${n}`, score: got, of: total, answer })
    if (saq) {
      let k = 0
      for (const [i, p] of saq.points.entries()) if ((marks[i] ?? 0) < 1) { await addCard({ id: `saqmiss:${id}:${n}:${i}`, topicId: id, front: `${t!.name}: ${saq.q.split('\n')[0]} — which point did you miss?`, back: p.t, source: 'miss' }); k++ }
      toast(k ? `Saved · ${k} missed points became cards` : 'Saved · full marks')
    } else toast('Saved')
    if (next) nav(next)
  }

  return (
    <div className="page">
      <div className="head"><Back to={`/topic/${id}`} label={t.name} /><span className="small muted">{revealed ? 'Self-marking' : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</span></div>
      <h1 className="sr-only">Written study: {t.name}</h1>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="stat"><span className="kicker">Written study · {saq ? `${total} marks` : 'past question'}</span><PrPill pr={q.priority} /></div>
        <div className="q">{q.text}</div>
        <div className="yrs">Asked {q.times}× · {q.years.join(', ')} · parts: {q.parts.join(', ')}</div>
      </div>
      {!revealed ? <>
        <textarea className="answer" placeholder="Write your answer as you would in the exam, then reveal the marking points." value={answer} onChange={e => setAnswer(e.target.value)} aria-label="Your answer" />
        <button className="btn" onClick={() => setRevealed(true)}>Reveal {saq ? 'marking points' : 'answer guide'}</button>
      </> : <>
        {answer && <div><div className="kicker" style={{ marginBottom: 6 }}>Your answer</div><div className="card read" style={{ background: 'var(--cream)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{answer}</div></div>}
        {saq ? <div className="card">
          <div className="stat" style={{ marginBottom: 4 }}><span className="sechead" style={{ margin: 0 }}>Marking points</span><span className="small muted">tap: missed → half → full</span></div>
          {saq.points.map((p, k) => { const v = marks[k] ?? 0; return (
            <div className="point" key={k}>
              <button className={`mark ${v === 1 ? 'full' : v === 0.5 ? 'half' : ''}`} aria-label={`Mark point ${k + 1}`} onClick={() => { const m = [...marks]; m[k] = v === 0 ? 0.5 : v === 0.5 ? 1 : 0; setMarks(m) }}>{v === 1 ? '✓' : v === 0.5 ? '½' : ''}</button>
              <span className="pt">{p.t}{p.must && <span className="must">MUST</span>}</span>
              <span className="mk">{(v * p.m).toString()}/{p.m}</span>
            </div>) })}
        </div> : <div className="card read">
          {topic ? <>A model answer for this exact question is not written yet. Use the topic's notes below to mark yourself.</> : <>Notes and marking points for this topic are not written yet. Mark yourself against your textbook.</>}
        </div>}
        {saq?.model && <details className="card box"><summary className="sechead" style={{ margin: 0 }}>Model answer ›</summary><Md md={saq.model} /></details>}
        {!saq && topic && <details className="card box" open><summary className="sechead" style={{ margin: 0 }}>Topic notes ›</summary>{topic.notes.map((s, k) => <div key={k}><b className="kicker">{s.h}</b><Md md={s.md} /></div>)}</details>}
        {!saq && <div className="card"><div className="stat"><span>Your mark</span><b>{self} / 10</b></div><input type="range" min={0} max={10} step={0.5} value={self} onChange={e => setSelf(+e.target.value)} style={{ width: '100%', accentColor: 'var(--rose)' }} aria-label="Self mark" /></div>}
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span><span className="small muted">Your mark</span><br /><span className="num" style={{ color: 'var(--ink)' }}>{got}</span><span className="muted"> / {total}</span></span>
          <span className="small muted" style={{ textAlign: 'right' }}>{topic?.sources?.[0] ? `${topic.sources[0].book}, ${topic.sources[0].page || 'p. ?'}` : ''}</span>
        </div>
        <div className="btns"><button className="btn" onClick={save}>Save and next</button><Link className="btn ghost" to={`/topic/${id}`}>Topic</Link></div>
      </>}
    </div>
  )
}
