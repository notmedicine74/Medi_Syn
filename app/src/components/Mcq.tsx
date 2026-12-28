import { useState } from 'react'
import type { Mcq } from '../lib/types'
import { record } from '../lib/stats'
import { addCard } from '../lib/srs'
import { Md, toast } from './ui'

type Conf = 'sure' | 'think' | 'guess'

export const CheckNote = ({ on }: { on?: boolean }) => on ? <p className="muted small" style={{ margin: 0 }}>Answer not fully verified — check with your notes</p> : null
export const Img = ({ src }: { src?: string }) => src ? <figure className="mcq-img"><img loading="lazy" src={src} alt="Question image" /></figure> : null
export const Tags = ({ tags }: { tags?: string[] }) => <>{(tags || []).map(t => <span key={t} className="mcq-tag">{t}</span>)}</>
export const AiNote = ({ on }: { on: boolean }) => on ? <p className="muted small">AI-written practice questions based on your PashTaste 1 notes. Not from past papers.</p> : null

export function McqPlayer({ items, topicId }: { items: (Mcq & { topic?: string | null })[]; topicId?: string }) {
  const [i, setI] = useState(0)
  const [conf, setConf] = useState<Conf | null>(null)
  const [pick, setPick] = useState<number | null>(null)
  const [tf, setTf] = useState<(boolean | null)[]>([])
  const [shown, setShown] = useState(false)
  const [score, setScore] = useState({ got: 0, of: 0 })
  if (!items.length) return <div className="empty">No MCQs for this lens yet.</div>
  const m = items[i]
  const tid = m.topic || topicId || 'mcq'
  const done = i >= items.length - 1 && shown

  function submit() {
    let s = 0, of = 1
    if (m.type === 'SBA') { s = m.opts![pick!].ok ? 1 : 0 }
    else { of = m.items!.length; s = m.items!.reduce((acc, it, k) => acc + (tf[k] === it.ok ? 1 : 0), 0) }
    setShown(true); setScore(x => ({ got: x.got + s, of: x.of + of }))
    record({ kind: 'mcq', topicId: tid, ref: `${tid}#${m.id}`, score: s, of, confidence: conf || undefined })
    if (s < of && m.flip) addCard({ id: `miss:${tid}:${m.id}`, topicId: tid, front: m.stem.slice(0, 300), back: m.flip, source: 'miss' })
    if (s < of && conf === 'sure') toast('Sure but wrong: added to your error notebook')
  }
  function next() { setI(i + 1); setPick(null); setTf([]); setShown(false); setConf(null) }
  const ready = conf && (m.type === 'SBA' ? pick != null : tf.length === m.items!.length && tf.every(x => x != null))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="stat"><span className="kicker">{m.type === 'SBA' ? 'Single best answer' : 'Multiple true/false'} · {i + 1} of {items.length}</span><span className="small muted" aria-live="polite">{score.got}/{score.of}</span></div>
      <Tags tags={m.tags} />
      <Md md={m.stem} className="read q" />
      <Img src={m.img} />
      <CheckNote on={m.check} />
      <div className="chips" aria-label="Confidence before answering">
        {(['sure', 'think', 'guess'] as Conf[]).map(c => <button key={c} disabled={shown} className={`chip ${conf === c ? 'on' : ''}`} onClick={() => setConf(c)}>{c === 'sure' ? 'Sure' : c === 'think' ? 'Think so' : 'Guess'}</button>)}
      </div>
      {m.type === 'SBA' ? m.opts!.map((o, k) => (
        <div key={k}>
          <button className={`opt ${pick === k ? 'sel' : ''} ${shown && o.ok ? 'right' : ''} ${shown && pick === k && !o.ok ? 'wrong' : ''}`} disabled={shown} onClick={() => setPick(k)}>
            <span className="k">{'ABCDE'[k]}</span><span>{o.t}</span>
          </button>
          {shown && o.why && <div className="why">{o.why}</div>}
        </div>
      )) : m.items!.map((it, k) => (
        <div key={k}>
          <div className={`opt ${shown ? (tf[k] === it.ok ? 'right' : 'wrong') : ''}`} style={{ alignItems: 'center' }}>
            <span className="k">{'abcde'[k]}</span><span style={{ flex: 1 }}>{it.t}</span>
            <span className="chips">
              {[true, false].map(v => <button key={String(v)} disabled={shown} className={`chip ${tf[k] === v ? 'on' : ''}`} onClick={() => { const n = [...tf]; n[k] = v; setTf(n) }}>{v ? 'T' : 'F'}</button>)}
            </span>
          </div>
          {shown && <div className="why"><b>{tf[k] === it.ok ? 'Correct' : 'Wrong'}: {it.ok ? 'True' : 'False'}.</b> {it.why}</div>}
        </div>
      ))}
      {shown && m.type === 'SBA' && pick != null && <p role="status" aria-live="polite" style={{ margin: 0 }}><b>{m.opts![pick].ok ? 'Correct' : `Wrong. Answer: ${'ABCDE'[m.opts!.findIndex(o => o.ok)]}`}</b></p>}
      {shown && m.flip && <div className="callout read"><b>Flip fact:</b> {m.flip}</div>}
      <div className="btns">
        {!shown ? <button className="btn" disabled={!ready} onClick={submit}>{conf ? 'Check answer' : 'Pick your confidence first'}</button>
          : !done ? <button className="btn" onClick={next}>Next question</button>
            : <div className="card" aria-live="polite" style={{ flex: 1, textAlign: 'center' }}><b>{score.got} / {score.of}</b> on this set</div>}
      </div>
    </div>
  )
}
