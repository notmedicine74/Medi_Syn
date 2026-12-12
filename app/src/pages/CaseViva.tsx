import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCore } from '../lib/hooks'
import { record } from '../lib/stats'
import { addCard } from '../lib/srs'
import { TAG_LABEL } from '../lib/content'
import { Back, toast } from '../components/ui'

export default function CaseViva() {
  const { caseId = '' } = useParams()
  const core = useCore()
  const found = useMemo(() => {
    for (const s of core?.cases || []) for (const c of s.cases) if (c.id === caseId) return { s, c }
    return null
  }, [core, caseId])
  const items = useMemo(() => found ? found.c.sec.flatMap((sec, si) => sec.items.map((it, ii) => ({ ...it, sec, ref: `${caseId}#${si}.${ii}` }))) : [], [found, caseId])
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const [tally, setTally] = useState({ got: 0, of: 0 })

  if (!core) return <div className="page"><div className="empty">Loading…</div></div>
  if (!found) return <div className="page"><Back /><div className="empty">Case not found.</div></div>
  const { c } = found
  const topicName = (id: string) => core.topics.find(t => t.id === id)?.name || id

  if (!items.length) return (
    <div className="page"><Back to="/practice" label="Practice" /><h1 className="title">{c.t.toUpperCase()}</h1>
      {c.sec.map((s, k) => <div className="card read" key={k}><div className="sechead">{s.title}</div>{s.tp.map((x, j) => <p key={j}>{x}</p>)}</div>)}
    </div>)

  const it = items[Math.min(i, items.length - 1)]
  const done = i >= items.length

  async function rate(v: number) {
    await record({ kind: 'case', topicId: it.sec.m[0] || c.id, ref: it.ref, score: v, of: 1 })
    if (v < 1) await addCard({ id: `case:${it.ref}`, topicId: it.sec.m[0] || c.id, front: it.q, back: `Revise: ${it.sec.title}${it.sec.m.length ? ` — ${it.sec.m.map(topicName).join(', ')}` : ''}`, source: 'viva' })
    setTally(x => ({ got: x.got + v, of: x.of + 1 })); setShown(false); setI(i + 1)
    if (v === 0) toast('Added to cards')
  }

  if (done) return (
    <div className="page"><Back to="/practice" label="Practice" />
      <h1 className="title">CASE DONE</h1>
      <div className="card" style={{ textAlign: 'center' }}><div style={{ font: '400 44px/1 var(--display)' }}>{tally.got}/{tally.of}</div><div className="muted">questions you could answer</div></div>
      <div className="btns"><button className="btn" onClick={() => { setI(0); setTally({ got: 0, of: 0 }) }}>Run again</button><Link className="btn ghost" to="/cards">Review cards</Link></div>
    </div>)

  return (
    <div className="page">
      <div className="head"><Back to="/practice" label="Practice" /><span className="small muted">{i + 1} of {items.length}</span></div>
      <div className="kicker">Long case · {c.t}</div>
      <div className="track"><i style={{ width: `${(100 * i) / items.length}%`, background: 'var(--rose)' }} /></div>
      <div className="small muted">{it.sec.title} · {TAG_LABEL[it.tag] || it.tag}</div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span style={{ width: 38, height: 38, borderRadius: 19, background: 'var(--plum)', color: '#fff', display: 'grid', placeItems: 'center', font: '600 13px var(--ui)', flexShrink: 0 }}>EX</span>
        <div className="card" style={{ borderRadius: '4px 16px 16px 16px', flex: 1 }}><div className="q" style={{ fontSize: 18 }}>{it.q}</div></div>
      </div>
      {!shown ? <button className="btn" onClick={() => setShown(true)}>I've answered out loud</button> : <>
        <div className="card read small">
          {it.sec.tp.length ? <><div className="sechead">Topics behind this question</div>{it.sec.tp.map((x, k) => <p key={k}>{x}</p>)}</> : null}
          {it.sec.m.length ? <div className="chips" style={{ marginTop: 6 }}>{it.sec.m.map(m => <Link key={m} className="chip" to={`/topic/${m}`}>{topicName(m)}</Link>)}</div> : null}
          {!it.sec.tp.length && !it.sec.m.length && <>Model answers for case questions arrive with each system's notes. Check yourself against your book.</>}
        </div>
        <div className="grades" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
          <button className="g1" onClick={() => rate(0)}>Blanked</button>
          <button className="g2" onClick={() => rate(0.5)}>Partly</button>
          <button className="g3" onClick={() => rate(1)}>Knew it</button>
        </div>
      </>}
      <div className="src">{c.src}</div>
    </div>
  )
}
