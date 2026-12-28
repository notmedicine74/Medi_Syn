import '../qa.css'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCore } from '../lib/hooks'
import { Back, Md } from '../components/ui'
import { Mascot, Scene } from '../components/Mascot'
import type { SceneId } from '../components/Mascot'
import { sitting } from './Read'
import { AiNote, CheckNote, Img } from '../components/Mcq'
import { InkLayer } from '../components/Ink'
import { loadBank } from './McqPractice'
import type { BankMcq } from './McqPractice'

type M = BankMcq & { section: string; flip?: string }
const SECS: { id: string; title: string; scene: SceneId; sub?: string }[] = [
  { id: 'final', title: 'Final Prof', scene: 'finalprof' },
  { id: 'postgrad', title: 'Post-graduation', scene: 'postgrad', sub: 'FCPS Part-I · MD Part-1' },
  { id: 'mrcp1', title: 'MRCP Part 1', scene: 'mrcp' },
  { id: 'mrcp2', title: 'MRCP Part 2', scene: 'mrcp' },
  { id: 'usmle', title: 'USMLE', scene: 'usmle' },
]
const L = 'ABCDEFGH'
const EXAM: Record<string, string> = { final: 'FINAL', postgrad: 'FCPS1', mrcp1: 'MRCP1', usmle: 'USMLE' }

export default function McqRead() {
  const { section, group } = useParams()
  const [all, setAll] = useState<M[] | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => { loadBank().then(b => setAll(b as M[])).catch(() => setErr(true)) }, [])
  const sec = SECS.find(s => s.id === section)
  if (err) return <div className="page"><p>Could not load MCQs.</p></div>
  if (!all) return <div className="page"><p>Loading…</p></div>
  if (!section) return <Home all={all} />
  if (!sec) return <div className="page"><Back to="/mcq" /><p>Unknown section.</p></div>
  const inSec = all.filter(m => m.section === section)
  return group ? <List sec={sec} items={inSec} group={group} /> : <Sec sec={sec} items={inSec} />
}

function Home({ all }: { all: M[] }) {
  return (
    <div className="page">
      <div className="kicker">Read and revise</div>
      <h1 className="title">MCQ</h1>
      <div className="tiles">
        {SECS.map(s => {
          const n = all.filter(m => m.section === s.id).length
          return (
            <Link key={s.id} className="tilecard" to={`/mcq/${s.id}`}>
              <Scene id={s.scene} small />
              <div className="tt">{s.title}</div>
              <div className="ts">{s.sub ? s.sub + ' · ' : ''}{n ? `${n} MCQs` : 'Coming soon'}</div>
            </Link>
          )
        })}
      </div>
      <Link className="card" to="/practice/mcq" style={{ display: 'block', marginTop: 14, textAlign: 'center', fontFamily: 'var(--ui)', fontWeight: 600, minHeight: 48 }}>Practise MCQs as a quiz or timed exam</Link>
    </div>
  )
}

function Sec({ sec, items }: { sec: typeof SECS[0]; items: M[] }) {
  const core = useCore()
  const counts = useMemo(() => { const c: Record<string, number> = {}; items.forEach(m => { const k = m.system || 'other'; c[k] = (c[k] || 0) + 1 }); return c }, [items])
  if (!items.length) return (
    <div className="page"><Back to="/mcq" />
      <h1 className="title">{sec.title}</h1>
      <div className="empty-m"><Mascot pose="empty" h={130} /><p>MCQs for this exam are coming. Send the files and they will appear here.</p></div>
    </div>
  )
  const systems = (core?.systems || []).filter(s => counts[s.id])
  const grid = (list: { id: string; name: string }[]) => (
    <div className="tiles">{list.map(s => (
      <Link key={s.id} className="tilecard" to={`/mcq/${sec.id}/${s.id}`}><div className="tt">{s.name}</div><div className="ts">{counts[s.id]} MCQs</div></Link>
    ))}</div>
  )
  const other = counts.other ? [{ id: 'other', name: 'Other' }] : []
  const known = new Set(systems.map(s => s.id))
  const stray = Object.keys(counts).filter(k => k !== 'other' && !known.has(k)).map(k => ({ id: k, name: k }))
  return (
    <div className="page"><Back to="/mcq" />
      <Scene id={sec.scene} title={sec.title} />
      <AiNote on={items.some(m => m.bank === 'mrcp1-gen')} />
      {sec.id === 'final' ? <>
        {systems.some(s => s.paper === 'P1') && <><div className="mq-h">Paper I</div>{grid(systems.filter(s => s.paper === 'P1'))}</>}
        {systems.some(s => s.paper === 'P2') && <><div className="mq-h">Paper II</div>{grid(systems.filter(s => s.paper === 'P2'))}</>}
        {(other.length > 0 || stray.length > 0) && <>{<div className="mq-h">More</div>}{grid([...stray, ...other])}</>}
      </> : grid([...systems, ...stray, ...other])}
    </div>
  )
}

function List({ sec, items, group }: { sec: typeof SECS[0]; items: M[]; group: string }) {
  const core = useCore()
  const [q, setQ] = useState('')
  const [du, setDu] = useState(false)
  const [show, setShow] = useState(true)
  const [view, setView] = useState<'read' | 'tf' | 'written'>('read')
  const [pk, setPk] = useState<Record<string, boolean>>({})
  const [txt, setTxt] = useState<Record<string, string>>({})
  const [n, setN] = useState(30)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const name = group === 'other' ? 'Other' : core?.systems.find(s => s.id === group)?.name || group
  const topics = useMemo(() => new Map((core?.topics || []).map(t => [t.id, t.name])), [core])
  const MT = { read: 'SBA', tf: 'MTF', written: 'SAQ' } as const
  const inG = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return items.filter(m => (group === 'other' ? !m.system : m.system === group) && (!du || (m.du && m.du.length)) &&
      (!ql || m.stem.toLowerCase().includes(ql) || (m.opts || m.items || []).some(o => o.t.toLowerCase().includes(ql)) || (m.answer || '').toLowerCase().includes(ql)))
  }, [items, group, q, du])
  const cnt = (v: keyof typeof MT) => inG.filter(m => m.type === MT[v]).length
  const list = useMemo(() => inG.filter(m => m.type === MT[view]), [inG, view])
  useEffect(() => setN(30), [q, du, view])
  return (
    <div className="page"><Back to={`/mcq/${sec.id}`} />
      <h1 className="title">{name}</h1>
      <AiNote on={items.some(m => m.bank === 'mrcp1-gen' && m.system === group)} />
      <div className="mq-ctl">
        <input placeholder="Search MCQs" value={q} onChange={e => setQ(e.target.value)} />
        {view === 'read' && <button className="btn sm" onClick={() => setShow(!show)}>{show ? 'Hide answers' : 'Show answers'}</button>}
      </div>
      <div className="seg4" role="group" aria-label="Study mode">
        {([['read', 'Read'], ['tf', 'True/False'], ['written', 'Written']] as const).filter(([v]) => v !== 'written' || cnt('written') > 0).map(([v, l]) =>
          <button key={v} aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => { setView(v); setOpen({}); setPk({}) }}>{l} {cnt(v)}</button>)}
        <Link to={`/practice/mcq?exam=${EXAM[sec.id] || 'FINAL'}&sys=${encodeURIComponent(group!)}`}>Quiz</Link>
      </div>
      {items.some(m => (group === 'other' ? !m.system : m.system === group) && m.du && m.du.length) && <div className="chips">
        <button className={`chip ${du ? 'on' : ''}`} onClick={() => setDu(!du)}>Asked in DU</button>
      </div>}
      {list.length ? <p className="muted">{list.length} {view === 'read' ? 'MCQs' : view === 'tf' ? 'true/false questions' : 'written questions'}</p>
        : <p className="mode-empty muted">{view === 'read' ? 'No single-best-answer questions here yet.' : view === 'tf' ? 'No true/false questions here yet.' : 'No written questions here yet.'}</p>}
      <InkLayer page={'mcq:' + sec.id + ':' + group}>
        {list.slice(0, n).map(m => {
          const sh = show || open[m.id]
          const head = <>{(m.tags || []).map(t => <span key={t} className="mcq-tag">{t}</span>)}<p className="mq-stem">{m.stem}</p><Img src={m.img} /><CheckNote on={m.check} /></>
          if (view === 'written') return (
            <div key={m.id} className="mqc saq-card">
              {head}
              <textarea aria-label="Your answer" rows={4} style={{ width: '100%' }} placeholder="Write your answer" value={txt[m.id] || ''} onChange={e => setTxt({ ...txt, [m.id]: e.target.value })} />
              <button className="qa-show" onClick={() => setOpen({ ...open, [m.id]: !open[m.id] })}>{open[m.id] ? 'Hide model answer' : 'Show model answer'}</button>
              {open[m.id] && <><Md md={m.answer || ''} className="saq-answer read" />
                {!!m.points?.length && <ul className="saq-points">{m.points.map((p, i) => <li key={i}><label><input type="checkbox" checked={!!pk[`${m.id}:p${i}`]} onChange={e => setPk({ ...pk, [`${m.id}:p${i}`]: e.target.checked })} /> {p}</label></li>)}</ul>}</>}
            </div>)
          if (view === 'tf') return (
            <div key={m.id} className="mqc">
              {head}
              {(m.items || []).map((o, i) => {
                const k = `${m.id}:${i}`, done = k in pk, chk = !!open[m.id]
                return (
                  <div key={i}>
                    <div className={`mq-o ${chk ? (done && pk[k] === o.ok ? 'ok' : 'bad') : ''}`}>
                      <span className="mq-l">{L[i].toLowerCase()}</span><span style={{ flex: 1 }}>{o.t}</span>
                      <span className="tfp">
                        {[true, false].map(v => <button key={String(v)} aria-label={v ? 'True' : 'False'} aria-pressed={done && pk[k] === v} disabled={chk} className={done && pk[k] === v ? 'on' : ''} onClick={() => setPk({ ...pk, [k]: v })}>{v ? 'T' : 'F'}</button>)}
                      </span>
                    </div>
                    {chk && <div className="mq-why"><b>{done && pk[k] === o.ok ? 'Right' : 'Wrong'}: {o.ok ? 'True' : 'False'}.</b> {o.why || ''}</div>}
                  </div>)
              })}
              {open[m.id] && m.flip && <div className="mq-why" style={{ marginLeft: 0 }}>{m.flip}</div>}
              {!open[m.id] && <button className="qa-show" onClick={() => setOpen({ ...open, [m.id]: true })}>Check answers</button>}
            </div>)
          return (
            <div key={m.id} className="mqc">
              {head}
              {m.type === 'SBA'
                ? (m.opts || []).map((o, i) => (
                  <div key={i}>
                    <div className={`mq-o ${sh && o.ok ? 'ok' : ''}`}><span className="mq-l">{L[i]}</span><span>{o.t}</span>{sh && o.ok && <span className="mq-tick">Correct</span>}</div>
                    {sh && o.why && <div className="mq-why">{o.why}</div>}
                  </div>))
                : (m.items || []).map((o, i) => (
                  <div key={i}>
                    <div className="mq-o"><span className="mq-l">{L[i].toLowerCase()}</span><span>{o.t}</span>
                      {sh && <span className={`mq-b ${o.ok ? 't' : ''}`} style={{ marginLeft: 'auto' }}>{o.ok ? 'T' : 'F'}</span>}</div>
                    {sh && o.why && <div className="mq-why">{o.why}</div>}
                  </div>))}
              {sh && m.flip && <div className="mq-why" style={{ marginLeft: 0 }}>{m.flip}</div>}
              {!show && !open[m.id] && <button className="qa-show" onClick={() => setOpen({ ...open, [m.id]: true })}>Show answer</button>}
              {((m.du && m.du.length > 0) || m.topic) && (
                <div className="qa-top" style={{ marginTop: 4 }}>
                  {m.du && m.du.length > 0 && <span className="qa-du">DU</span>}
                  {(m.du || []).filter(d => d !== 'DU').map(d => <span key={d} className="qa-sit">{sitting(d)}</span>)}
                  {m.topic && <Link className="qa-topics" style={{ display: 'inline-flex', fontFamily: 'var(--ui)', fontSize: 12, color: 'var(--plum)', border: '1px solid var(--line)', borderRadius: 999, padding: '3px 10px', textDecoration: 'none' }} to={`/read/topic/${m.topic}`}>{topics.get(m.topic) || m.topic}</Link>}
                </div>)}
            </div>
          )
        })}
      </InkLayer>
      {n < list.length && <button className="btn" style={{ width: '100%' }} onClick={() => setN(n + 30)}>Show more</button>}
      <Link className="btn" to={`/practice/mcq?exam=${EXAM[sec.id] || 'FINAL'}&sys=${encodeURIComponent(group!)}`} style={{ marginTop: 14, width: '100%' }}>Practise these as a quiz</Link>
    </div>
  )
}
