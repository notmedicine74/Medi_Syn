import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCore } from '../lib/hooks'
import { loadTopic } from '../lib/content'
import { record } from '../lib/stats'
import type { PastQ, Priority, Topic, TopicIndex } from '../lib/types'
import { Back, PrPill } from '../components/ui'

interface Item { t: TopicIndex; q: PastQ; topic: Topic | null }
type Phase = 'setup' | 'run' | 'mark' | 'done'

export default function Exam() {
  const core = useCore()
  const [paper, setPaper] = useState<'P1' | 'P2' | 'both'>('P1')
  const [count, setCount] = useState(6)
  const [perQ, setPerQ] = useState(12)
  const [prs, setPrs] = useState<Priority[]>(['MUST', 'HIGH'])
  const [phase, setPhase] = useState<Phase>('setup')
  const [items, setItems] = useState<Item[]>([])
  const [answers, setAnswers] = useState<string[]>([])
  const [cur, setCur] = useState(0)
  const [end, setEnd] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [marks, setMarks] = useState<{ got: number; of: number }[]>([])
  const [pm, setPm] = useState<number[]>([])
  const [selfMark, setSelfMark] = useState(5)
  useEffect(() => { if (phase !== 'run') return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [phase])
  const left = Math.max(0, Math.round((end - now) / 1000))
  useEffect(() => { if (phase === 'run' && left === 0) setPhase('mark') }, [left, phase])

  const pool = useMemo(() => core ? core.topics.filter(t => (paper === 'both' || t.paper === paper)).flatMap(t => t.qs.filter(q => prs.includes(q.priority)).map(q => ({ t, q }))) : [], [core, paper, prs])

  async function start() {
    const picked: { t: TopicIndex; q: PastQ }[] = []
    const used = new Set<string>()
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    for (const x of shuffled) { if (used.has(x.t.id)) continue; used.add(x.t.id); picked.push(x); if (picked.length >= count) break }
    const withTopics = await Promise.all(picked.map(async x => ({ ...x, topic: await loadTopic(x.t.id) })))
    setItems(withTopics); setAnswers(picked.map(() => '')); setCur(0); setMarks([]); setPm([])
    setEnd(Date.now() + count * perQ * 60000); setNow(Date.now()); setPhase('run')
  }

  if (!core) return <div className="page"><div className="empty">Loading…</div></div>

  if (phase === 'setup') return (
    <div className="page">
      <Back to="/practice" label="Practice" />
      <div><div className="kicker">Exam mode</div><h1 className="title">MBBS WRITTEN MOCK</h1></div>
      <div className="card read small">Past Final Prof questions under a timer, no notes, no feedback until you finish. Then you mark each answer. Pass line: 60%. Paper timing is set by you because it was not confirmed for your university.</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div><div className="kicker" style={{ marginBottom: 6 }}>Paper</div><div className="chips">{(['P1', 'P2', 'both'] as const).map(p => <button key={p} className={`chip ${paper === p ? 'on' : ''}`} onClick={() => setPaper(p)}>{p === 'both' ? 'Both' : p === 'P1' ? 'Paper I' : 'Paper II'}</button>)}</div></div>
        <div><div className="kicker" style={{ marginBottom: 6 }}>Priority</div><div className="chips">{(['MUST', 'HIGH', 'MODERATE', 'LOW'] as Priority[]).map(p => <button key={p} className={`chip ${prs.includes(p) ? 'on' : ''}`} onClick={() => setPrs(prs.includes(p) ? prs.filter(x => x !== p) : [...prs, p])}>{p[0] + p.slice(1).toLowerCase()}</button>)}</div></div>
        <label className="small">Questions: <b>{count}</b><input type="range" min={2} max={12} value={count} onChange={e => setCount(+e.target.value)} style={{ width: '100%', accentColor: 'var(--rose)' }} /></label>
        <label className="small">Minutes per question: <b>{perQ}</b> (total {count * perQ} min)<input type="range" min={5} max={30} value={perQ} onChange={e => setPerQ(+e.target.value)} style={{ width: '100%', accentColor: 'var(--rose)' }} /></label>
        <div className="small muted">{pool.length} past questions match.</div>
      </div>
      <button className="btn" disabled={!pool.length} onClick={start}>Start exam</button>
    </div>
  )

  if (phase === 'run') {
    const it = items[cur]
    return (
      <div className="page">
        <div className="head"><span className="kicker">Question {cur + 1} of {items.length}</span><b style={{ font: '400 24px/1 var(--display)', color: left < 300 ? 'var(--err)' : 'var(--ink)' }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b></div>
        <div className="chips">{items.map((_, k) => <button key={k} className={`chip ${k === cur ? 'on' : ''}`} onClick={() => setCur(k)}>{k + 1}{answers[k] ? ' ✓' : ''}</button>)}</div>
        <div className="card"><div className="q">{it.q.text}</div></div>
        <textarea className="answer" style={{ minHeight: 260 }} value={answers[cur]} onChange={e => { const a = [...answers]; a[cur] = e.target.value; setAnswers(a) }} aria-label="Answer" />
        <div className="btns">
          {cur < items.length - 1 ? <button className="btn" onClick={() => setCur(cur + 1)}>Next question</button> : null}
          <button className="btn plum" onClick={() => { if (confirm('Finish the exam and start marking?')) { setCur(0); setPhase('mark') } }}>Finish</button>
        </div>
      </div>
    )
  }

  if (phase === 'mark') {
    const it = items[cur]
    const saq = it.topic?.saq?.find(s => s.past === it.q.n)
    const of = saq ? saq.points.reduce((s, p) => s + p.m, 0) : 10
    const got = saq ? saq.points.reduce((s, p, k) => s + (pm[k] ?? 0) * p.m, 0) : selfMark
    async function saveMark() {
      await record({ kind: 'saq', topicId: it.t.id, ref: `${it.t.id}#${it.q.n}`, score: got, of, answer: answers[cur] })
      const m = [...marks, { got, of }]; setMarks(m); setPm([]); setSelfMark(5)
      if (cur < items.length - 1) setCur(cur + 1); else setPhase('done')
    }
    return (
      <div className="page">
        <div className="kicker">Marking {cur + 1} of {items.length} · {it.t.name}</div>
        <div className="card"><div className="q" style={{ fontSize: 16.5 }}>{it.q.text}</div></div>
        <div className="card read" style={{ background: 'var(--cream)', whiteSpace: 'pre-wrap' }}>{answers[cur] || <i>No answer written.</i>}</div>
        {saq ? <div className="card"><div className="sechead">Marking points</div>{saq.points.map((p, k) => { const v = pm[k] ?? 0; return (
          <div className="point" key={k}><button className={`mark ${v === 1 ? 'full' : v === 0.5 ? 'half' : ''}`} onClick={() => { const x = [...pm]; x[k] = v === 0 ? 0.5 : v === 0.5 ? 1 : 0; setPm(x) }}>{v === 1 ? '✓' : v === 0.5 ? '½' : ''}</button><span className="pt">{p.t}</span><span className="mk">{v * p.m}/{p.m}</span></div>) })}</div>
          : <div className="card"><div className="read small" style={{ marginBottom: 8 }}>No marking scheme for this question yet. Mark yourself against your book.</div><div className="stat"><span>Your mark</span><b>{selfMark} / 10</b></div><input type="range" min={0} max={10} step={0.5} value={selfMark} onChange={e => setSelfMark(+e.target.value)} style={{ width: '100%', accentColor: 'var(--rose)' }} /></div>}
        <button className="btn" onClick={saveMark}>Save mark · {got}/{of}</button>
      </div>
    )
  }

  const got = marks.reduce((s, m) => s + m.got, 0), of = marks.reduce((s, m) => s + m.of, 0)
  const pct = of ? Math.round((100 * got) / of) : 0
  return (
    <div className="page">
      <h1 className="title">RESULT</h1>
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ font: '400 52px/1 var(--display)', color: pct >= 60 ? 'var(--okt)' : 'var(--err)' }}>{pct}%</div>
        <div className="muted">{got} / {of} · {pct >= 60 ? `would pass by ${pct - 60} points` : `${60 - pct} points short of the 60% pass line`}</div>
      </div>
      <div className="list">{items.map((it, k) => <Link key={k} className="row" to={`/topic/${it.t.id}`}><span className="grow"><span className="t" style={{ fontSize: 15 }}>{it.t.name}</span><span className="s">{marks[k]?.got}/{marks[k]?.of}</span></span><PrPill pr={it.q.priority} /></Link>)}</div>
      <div className="btns"><button className="btn" onClick={() => setPhase('setup')}>New mock</button></div>
    </div>
  )
}
