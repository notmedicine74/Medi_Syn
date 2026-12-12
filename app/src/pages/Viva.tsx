import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCore, useTopic } from '../lib/hooks'
import { record } from '../lib/stats'
import { addCard } from '../lib/srs'
import { Back, toast } from '../components/ui'

export default function Viva() {
  const { id = '' } = useParams()
  const core = useCore()
  const topic = useTopic(id)
  const chain = useMemo(() => [...(topic?.viva || [])].sort((a, b) => a.lvl - b.lvl), [topic])
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const [ticks, setTicks] = useState<boolean[]>([])
  const [probe, setProbe] = useState(false)
  const [tally, setTally] = useState({ got: 0, of: 0, blanked: 0 })
  const [finished, setFinished] = useState(false)
  const t = core?.topics.find(x => x.id === id)

  if (!core || topic === undefined) return <div className="page"><div className="empty">Loading…</div></div>
  if (!chain.length) return <div className="page"><Back /><div className="empty">No viva chain for this topic yet.</div></div>

  const node = chain[i]
  const missedMust = shown && node.pts.some((p, k) => p.must && !ticks[k])

  async function advance(blanked: boolean) {
    const got = node.pts.filter((_, k) => ticks[k]).length
    const nt = { got: tally.got + (blanked ? 0 : got), of: tally.of + node.pts.length, blanked: tally.blanked + (blanked ? 1 : 0) }
    if (blanked || got < node.pts.length) await addCard({ id: `viva:${id}:${node.id}`, topicId: id, front: node.q, back: node.pts.map(p => `• ${p.t}`).join('\n'), source: 'viva' })
    setTally(nt)
    if (i >= chain.length - 1) {
      await record({ kind: 'viva', topicId: id, ref: `${id}#viva`, score: nt.got, of: nt.of })
      setFinished(true)
    } else { setI(i + 1); setShown(false); setTicks([]); setProbe(false) }
    if (blanked) toast('Added as a spoken-answer card, due soon')
  }

  if (finished) {
    const pct = Math.round((100 * tally.got) / Math.max(1, tally.of))
    return (
      <div className="page">
        <Back to={`/topic/${id}`} label={t?.name} />
        <h1 className="title">VIVA DONE</h1>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ font: '400 48px/1 var(--display)', color: pct >= 60 ? 'var(--okt)' : 'var(--rose)' }}>{pct}%</div>
          <div className="muted">{tally.got} of {tally.of} expected points · about {Math.round((pct / 100) * 30)}/30 on a BMDC oral board</div>
          <div className="small muted" style={{ marginTop: 6 }}>{tally.blanked} blanked · missed points are now flashcards</div>
        </div>
        <div className="btns"><button className="btn" onClick={() => { setI(0); setShown(false); setTicks([]); setTally({ got: 0, of: 0, blanked: 0 }); setFinished(false) }}>Run again</button><Link className="btn ghost" to="/cards">Review cards</Link></div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="head"><Back to={`/topic/${id}`} label={t?.name} /><span className="small muted">Board style · {tally.got}/{tally.of}</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${chain.length}, 1fr)`, gap: 4 }} aria-label={`Question ${i + 1} of ${chain.length}`}>
        {chain.map((_, k) => <span key={k} style={{ height: 6, borderRadius: 3, background: k < i ? 'var(--rose)' : k === i ? 'var(--plum)' : 'var(--line)' }} />)}
      </div>
      <div className="small muted">Level {node.lvl} of 5 · question {i + 1} of {chain.length}</div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span style={{ width: 38, height: 38, borderRadius: 19, background: 'var(--plum)', color: '#fff', display: 'grid', placeItems: 'center', font: '600 13px var(--ui)', flexShrink: 0 }}>EX</span>
        <div className="card" style={{ borderRadius: '4px 16px 16px 16px', flex: 1 }}><div className="small muted">Examiner</div><div className="q" style={{ fontSize: 18 }}>{node.q}</div></div>
      </div>
      {!shown ? <>
        <div className="callout read small">Answer out loud as you would in front of the board, then reveal and tick what you actually said.</div>
        <div className="btns"><button className="btn warn" onClick={() => advance(true)}>I blanked</button><button className="btn" onClick={() => setShown(true)}>Reveal expected points</button></div>
      </> : <>
        <div className="card">
          <div className="sechead">Expected points</div>
          {node.pts.map((p, k) => (
            <div className="point" key={k}>
              <button className={`mark ${ticks[k] ? 'full' : ''}`} aria-label={`I said: ${p.t}`} onClick={() => { const x = [...ticks]; x[k] = !x[k]; setTicks(x) }}>{ticks[k] ? '✓' : ''}</button>
              <span className="pt">{p.t}{p.must && <span className="must">MUST</span>}</span>
            </div>))}
        </div>
        {missedMust && node.if_missed && (probe
          ? <div className="card" style={{ border: '1.5px dashed var(--plum)' }}><div className="sechead" style={{ color: 'var(--plum)' }}>Examiner probes</div><div className="q" style={{ fontSize: 17 }}>“{node.if_missed}”</div></div>
          : <button className="btn ghost" onClick={() => setProbe(true)}>See the examiner's follow-up</button>)}
        <div className="btns"><button className="btn warn" onClick={() => advance(true)}>I blanked</button><button className="btn" onClick={() => advance(false)}>Next question</button></div>
      </>}
    </div>
  )
}
