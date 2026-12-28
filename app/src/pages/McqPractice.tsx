import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore } from '../lib/hooks'
import { db } from '../lib/db'
import { record } from '../lib/stats'
import { Back, Md } from '../components/ui'
import { CheckNote, Img, McqPlayer, Tags } from '../components/Mcq'
import { Mascot, Scene } from '../components/Mascot'
import type { Mcq } from '../lib/types'

export type BankMcq = Mcq & { bank: string; topic: string | null; system: string | null; du?: string[] }

let cache: Promise<BankMcq[]> | null = null
export function loadBank(): Promise<BankMcq[]> {
  if (!cache) cache = fetch(`${import.meta.env.BASE_URL}packs/mcq/bank.json`).then(r => { if (!r.ok) throw new Error('bank'); return r.json() }).catch(e => { cache = null; throw e })
  return cache
}

const EXAMS: [string, string][] = [['FINAL', 'Final Prof'], ['FCPS1', 'FCPS-I'], ['MD', 'MD'], ['MRCP1', 'MRCP Part 1'], ['USMLE', 'USMLE']]
const bankName = (b: string) => b === 'finalprof-qa' ? 'Final Prof Q&A' : b === 'mrcp1-gen' ? 'MRCP Part 1 practice (AI-written)' : b === 'medisyn' ? 'Medi Syn' : b
const mins = (m: BankMcq) => m.type === 'MTF' ? 1 : 1.5
const tidOf = (m: BankMcq) => m.topic || 'mcq'
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] } return r }
type Ans = { sba?: number; tf?: (boolean | null)[] }
const grade = (m: BankMcq, a: Ans | undefined) => {
  if (m.type === 'SBA') return { got: a?.sba != null && m.opts![a.sba].ok ? 1 : 0, of: 1 }
  return { got: m.items!.reduce((s, it, k) => s + (a?.tf?.[k] === it.ok ? 1 : 0), 0), of: m.items!.length }
}

function Chips<T extends string>({ opts, val, set }: { opts: [T, string][]; val: T; set: (v: T) => void }) {
  return <div className="chips">{opts.map(([v, l]) => <button key={v} className={`chip ${val === v ? 'on' : ''}`} onClick={() => set(v)}>{l}</button>)}</div>
}

export default function McqPractice() {
  const core = useCore()
  const [bank, setBank] = useState<BankMcq[] | null>(null)
  const [err, setErr] = useState(false)
  const attempts = useLiveQuery(() => db.attempts.where('kind').equals('mcq').toArray(), []) || []
  const [qp] = useSearchParams()
  const [exam, setExam] = useState(EXAMS.some(e => e[0] === qp.get('exam')) ? qp.get('exam')! : 'FINAL')
  const [paper, setPaper] = useState<'all' | 'P1' | 'P2'>('all')
  const [sys, setSys] = useState(qp.get('sys') || 'all')
  const [type, setType] = useState<'all' | 'SBA' | 'MTF'>('all')
  const [src, setSrc] = useState('all')
  const [du, setDu] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [num, setNum] = useState(20)
  const [mode, setMode] = useState<'practice' | 'exam'>('practice')
  const [run, setRun] = useState<BankMcq[] | null>(null)

  useEffect(() => { loadBank().then(setBank).catch(() => setErr(true)) }, [])
  const sysMap = useMemo(() => new Map((core?.systems || []).map(s => [s.id, s])), [core])
  const wrongSet = useMemo(() => new Set(attempts.filter(a => a.score < a.of).map(a => a.ref)), [attempts])

  const base = useMemo(() => (bank || []).filter(m => m.type !== 'SAQ' && (m.exam?.length ? m.exam : ['FINAL']).some(e => (e === 'MRCP' ? 'MRCP1' : e) === exam) &&
    (paper === 'all' || (m.system && sysMap.get(m.system)?.paper === paper)) &&
    (type === 'all' || m.type === type) && (src === 'all' || m.bank === src) &&
    (!du || !!m.du?.length) && (!wrong || wrongSet.has(`${tidOf(m)}#${m.id}`))), [bank, exam, paper, type, src, du, wrong, wrongSet, sysMap])
  const sysCounts = useMemo(() => { const c = new Map<string, number>(); base.forEach(m => m.system && c.set(m.system, (c.get(m.system) || 0) + 1)); return c }, [base])
  const matched = useMemo(() => sys === 'all' ? base : base.filter(m => m.system === sys), [base, sys])
  const banks = useMemo(() => [...new Set((bank || []).map(m => m.bank))], [bank])

  if (run) return <div className="page"><button className="btn ghost sm" style={{ marginBottom: 8, alignSelf: 'flex-start', display: 'inline-flex' }} onClick={() => setRun(null)}>Back to setup</button>
    {mode === 'practice' ? <McqPlayer items={run} /> : <ExamRunner items={run} onExit={() => setRun(null)} />}</div>

  const nq = num === 0 ? matched.length : Math.min(num, matched.length)
  const empty = bank && !matched.length
  return (
    <div className="page">
      <Back to="/practice" label="Practice" />
      {empty ? <div className="empty"><h1 className="sr-only">MCQ practice</h1><Mascot pose="empty" h={130} /><div>No questions match these choices. Try widening the filters.</div></div>
        : <Scene id="written" title="MCQ" sub="Single best answer and true/false" />}
      {err && <div className="empty">Could not load the MCQ bank.</div>}
      {!bank && !err && <div className="empty">Loading…</div>}
      {bank && <>
        <h2 className="sec">Exam</h2>
        <Chips opts={EXAMS} val={exam} set={v => { setExam(v); setSys('all') }} />
        <h2 className="sec">Paper</h2>
        <Chips opts={[['all', 'Both'], ['P1', 'Paper I'], ['P2', 'Paper II']]} val={paper} set={v => { setPaper(v); setSys('all') }} />
        <h2 className="sec">System</h2>
        <div className="chips">
          <button className={`chip ${sys === 'all' ? 'on' : ''}`} onClick={() => setSys('all')}>All ({base.length})</button>
          {[...sysCounts].map(([id, n]) => <button key={id} className={`chip ${sys === id ? 'on' : ''}`} onClick={() => setSys(id)}>{sysMap.get(id)?.name || id} ({n})</button>)}
        </div>
        <h2 className="sec">Type</h2>
        <Chips opts={[['all', 'Both'], ['SBA', 'SBA'], ['MTF', 'MTF']]} val={type} set={setType} />
        {banks.length > 1 && <><h2 className="sec">Source</h2>
          <Chips opts={[['all', 'All'], ...banks.map(b => [b, bankName(b)] as [string, string])]} val={src} set={setSrc} /></>}
        <div className="chips" style={{ marginTop: 8 }}>
          <button className={`chip ${du ? 'on' : ''}`} onClick={() => setDu(!du)}>Asked in DU</button>
          <button className={`chip ${wrong ? 'on' : ''}`} onClick={() => setWrong(!wrong)}>Only ones I got wrong</button>
        </div>
        <h2 className="sec">Number of questions</h2>
        <Chips opts={[['10', '10'], ['20', '20'], ['50', '50'], ['0', 'All']]} val={String(num)} set={v => setNum(+v)} />
        <h2 className="sec">Mode</h2>
        <div className="seg4"><button className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>Practice</button><button className={mode === 'exam' ? 'on' : ''} onClick={() => setMode('exam')}>Exam (timed)</button></div>
        <div className="small muted" style={{ margin: '10px 0' }}>{matched.length} question{matched.length === 1 ? '' : 's'} match</div>
        <button className="btn" style={{ width: '100%' }} disabled={!nq} onClick={() => setRun(shuffle(matched).slice(0, nq))}>Start{nq ? ` (${nq})` : ''}</button>
      </>}
    </div>
  )
}

function ExamRunner({ items, onExit }: { items: BankMcq[]; onExit: () => void }) {
  const total = Math.round(items.reduce((s, m) => s + mins(m), 0) * 60)
  const [left, setLeft] = useState(total)
  const [i, setI] = useState(0)
  const [ans, setAns] = useState<Ans[]>(() => items.map(() => ({})))
  const [flags, setFlags] = useState<boolean[]>(() => items.map(() => false))
  const [fin, setFin] = useState(false)
  const [line, setLine] = useState(70)

  useEffect(() => {
    if (fin) return
    const t = setInterval(() => setLeft(l => l - 1), 1000)
    return () => clearInterval(t)
  }, [fin])
  useEffect(() => { if (left <= 0 && !fin) finish() }, [left]) // eslint-disable-line

  function finish() {
    if (fin) return
    setFin(true)
    items.forEach((m, k) => { const g = grade(m, ans[k]); record({ kind: 'mcq', topicId: tidOf(m), ref: `${tidOf(m)}#${m.id}`, score: g.got, of: g.of }) })
  }
  const answered = (k: number) => items[k].type === 'SBA' ? ans[k].sba != null : !!ans[k].tf?.some(x => x != null)

  if (fin) {
    const res = items.map((m, k) => grade(m, ans[k]))
    const got = res.reduce((s, r) => s + r.got, 0), of = res.reduce((s, r) => s + r.of, 0)
    const pct = Math.round(100 * got / (of || 1))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 className="title">MCQ RESULT</h1>
        <div className="card" style={{ textAlign: 'center' }}>
          <b className="num lg" style={{ color: "var(--ink)" }}>{got} / {of} · {pct}%</b>
          <div className="small muted">{pct >= line ? 'Above' : 'Below'} the {line}% line</div>
          <div className="chips" style={{ justifyContent: 'center', marginTop: 8 }}>
            <button className={`chip ${line === 70 ? 'on' : ''}`} onClick={() => setLine(70)}>FCPS 70%</button>
            <button className={`chip ${line === 60 ? 'on' : ''}`} onClick={() => setLine(60)}>MBBS 60%</button>
          </div>
        </div>
        {items.map((m, k) => (
          <div className="card" key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="stat"><span className="kicker">Q{k + 1} · {m.type}</span><span className="small">{res[k].got}/{res[k].of}</span></div>
            <Tags tags={m.tags} />
            <Tags tags={m.tags} />
      <Md md={m.stem} className="read q" />
      <Img src={m.img} />
            <Img src={m.img} />
            <CheckNote on={m.check} />
            {m.type === 'SBA' ? m.opts!.map((o, j) => (
              <div key={j} className={`opt ${o.ok ? 'right' : ans[k].sba === j ? 'wrong' : ''}`}><span className="k">{'ABCDE'[j]}</span><span>{o.t}{o.why && <div className="why">{o.why}</div>}</span></div>
            )) : m.items!.map((it, j) => (
              <div key={j} className={`opt ${ans[k].tf?.[j] === it.ok ? 'right' : 'wrong'}`}><span className="k">{'abcde'[j]}</span><span>{it.t}: <b>{it.ok ? 'True' : 'False'}</b>{ans[k].tf?.[j] == null ? ' (blank)' : ''}{it.why && <div className="why">{it.why}</div>}</span></div>
            ))}
            {m.flip && <div className="callout read"><b>Flip fact:</b> {m.flip}</div>}
          </div>
        ))}
        <button className="btn" onClick={onExit}>Done</button>
      </div>
    )
  }

  const m = items[i]
  const a = ans[i]
  const set = (x: Ans) => setAns(p => p.map((v, k) => k === i ? x : v))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 className="sr-only">MCQ practice</h1>
      <div className="stat"><span className="kicker">{m.type === 'SBA' ? 'Single best answer' : 'Multiple true/false'} · {i + 1} of {items.length}</span><b style={{ color: left < 60 ? 'var(--err)' : undefined }}>{fmt(Math.max(left, 0))}</b></div>
      <div className="mcqpal">{items.map((_, k) => <button key={k} className={`${answered(k) ? 'done' : ''} ${flags[k] ? 'flag' : ''} ${k === i ? 'cur' : ''}`} onClick={() => setI(k)}>{k + 1}</button>)}</div>
      <Tags tags={m.tags} />
      <Md md={m.stem} className="read q" />
      <Img src={m.img} />
      <CheckNote on={m.check} />
      {m.type === 'SBA' ? m.opts!.map((o, k) => (
        <button key={k} className={`opt ${a.sba === k ? 'sel' : ''}`} onClick={() => set({ sba: k })}><span className="k">{'ABCDE'[k]}</span><span>{o.t}</span></button>
      )) : m.items!.map((it, k) => (
        <div key={k} className="opt" style={{ alignItems: 'center' }}>
          <span className="k">{'abcde'[k]}</span><span style={{ flex: 1 }}>{it.t}</span>
          <span className="chips">{[true, false].map(v => <button key={String(v)} className={`chip ${a.tf?.[k] === v ? 'on' : ''}`} onClick={() => { const n = [...(a.tf || [])]; n[k] = a.tf?.[k] === v ? null : v; set({ tf: n }) }}>{v ? 'T' : 'F'}</button>)}</span>
        </div>
      ))}
      <div className="btns">
        <button className="btn ghost" onClick={() => setFlags(f => f.map((x, k) => k === i ? !x : x))}>{flags[i] ? 'Unflag' : 'Flag'}</button>
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        <button className="btn ghost" disabled={i === items.length - 1} onClick={() => setI(i + 1)}>Next</button>
        <button className="btn" onClick={() => { if (confirm(`Submit? ${items.filter((_, k) => !answered(k)).length} unanswered.`)) finish() }}>Submit</button>
      </div>
    </div>
  )
}
