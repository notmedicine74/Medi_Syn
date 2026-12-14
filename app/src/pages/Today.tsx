import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../lib/db'
import { useCore, useSetting } from '../lib/hooks'
import { readiness } from '../lib/stats'
import { loadNotesIndex, type NotesLib } from '../lib/content'
import { Icon, Row, PrPill } from '../components/ui'
import { Mascot } from '../components/Mascot'

const TIPS = [
  'In a viva, open with a one-line definition, then classify. Examiners mark structure before detail.',
  'For a written SAQ, write the headings first (definition, causes, features, investigations, management), then fill them in.',
  'Answer out loud before you reveal viva points. Ticking what you only thought is cheating yourself.',
  'Short cases: inspection first, then palpation, then a single most likely diagnosis with two differentials.',
  'Do your due cards before new material. Ten minutes of reviews protects hours of earlier work.',
  'Mark a topic "checked" only after you have compared it with your textbook page.',
  'When you miss a must-say point, say the full answer aloud once. Spoken answers stick better for vivas.',
]

function dayKey(t: number) { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` }

export default function Today() {
  const core = useCore()
  const [examDate] = useSetting<string>('examDate', '')
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(Date.now()).filter(c => !c.suspended).count(), []) ?? 0
  const reads = useLiveQuery(() => db.flags.where('id').startsWith('read:').filter(f => f.value).toArray(), []) || []
  const [libs, setLibs] = useState<NotesLib[]>([])
  useEffect(() => { loadNotesIndex().then(setLibs) }, [])

  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const days = examDate ? Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000) : null

  // streak: consecutive days with any attempt, ending today or yesterday
  const daySet = new Set(attempts.map(a => dayKey(a.at)))
  let streak = 0
  for (let k = daySet.has(dayKey(Date.now())) ? 0 : 1; ; k++) { if (daySet.has(dayKey(Date.now() - k * 86400000))) streak++; else break }
  const todayCount = attempts.filter(a => dayKey(a.at) === dayKey(Date.now())).length

  const doneRefs = new Set(attempts.filter(a => a.kind === 'saq').map(a => a.ref))
  const vivaRefs = new Set(attempts.filter(a => a.kind === 'viva').map(a => a.topicId))
  const nextWrite = core?.topics.flatMap(t => t.qs.map(q => ({ t, q }))).find(({ t, q }) => !doneRefs.has(`${t.id}#${q.n}`))
  const nextViva = core?.topics.find(t => t.authored && !vivaRefs.has(t.id)) || core?.topics.find(t => t.authored)
  const nextCase = core?.cases.flatMap(s => s.cases).find(c => !attempts.some(a => a.kind === 'case' && a.ref.startsWith(c.id)))
  const covered = new Set(attempts.map(a => a.topicId)).size

  const last = [...attempts].sort((a, b) => b.at - a.at)[0]
  const lastTopic = last && core?.topics.find(t => t.id === last.topicId)

  // weak spots: lowest average among topics with 2+ scored attempts
  const byTopic = new Map<string, { s: number; n: number }>()
  for (const a of attempts) if (a.of > 0) { const x = byTopic.get(a.topicId) || { s: 0, n: 0 }; x.s += a.score / a.of; x.n++; byTopic.set(a.topicId, x) }
  const weak = [...byTopic.entries()].filter(([, v]) => v.n >= 2).map(([id, v]) => ({ id, pct: Math.round((100 * v.s) / v.n) }))
    .filter(x => x.pct < 60).sort((a, b) => a.pct - b.pct).slice(0, 3)

  // MRCP notes: next unread
  const readSet = new Set(reads.map(r => r.id))
  let nextNote: { to: string; title: string; lib: string } | null = null
  let notesTotal = 0, notesRead = 0
  for (const l of libs) for (const s of l.subjects) for (const t of s.topics) {
    notesTotal++
    if (readSet.has(`read:${l.id}:${s.slug}:${t.n}`)) notesRead++
    else if (!nextNote) nextNote = { to: `/notes/${l.id}/${s.slug}/${t.n}`, title: t.title, lib: l.title }
  }

  const W = readiness(attempts, 'saq'), V = readiness(attempts, 'viva'), CL = readiness(attempts, 'case'), M = readiness(attempts, 'mcq')
  const tip = TIPS[Math.floor(Date.now() / 86400000) % TIPS.length]

  return (
    <div className="page">
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, justifyContent: 'space-between' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="brand">MEDI <b>SYN</b></div>
          <div className="small muted" style={{ marginTop: 6 }}>{date}</div>
          <h1 className="title" style={{ fontSize: 30 }}>{greet.toUpperCase()}</h1>
          <div className="small muted">Prescribe yourself a MediSyn.</div>
        </div>
        <Mascot pose="home_greeting" h={120} eager />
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

      <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
        {[[String(streak), streak === 1 ? 'day streak' : 'day streak'], [String(todayCount), 'done today'], [String(due), 'cards due'], [`${notesRead}`, 'notes read']].map(([n, l]) => (
          <div className="card tight" key={l} style={{ textAlign: 'center', padding: '10px 4px' }}>
            <div style={{ font: '400 24px/1 var(--display)', color: 'var(--rose)' }}>{n}</div>
            <div className="small muted" style={{ lineHeight: 1.2, marginTop: 4 }}>{l}</div>
          </div>))}
      </div>

      {last && lastTopic && <>
        <h2 className="sec">Continue</h2>
        <div className="list"><Row to={`/topic/${lastTopic.id}`} tile={Icon.book} title={lastTopic.name} sub={`Last ${last.kind === 'saq' ? 'written answer' : last.kind} · ${last.score}/${last.of}`} /></div>
      </>}

      <h2 className="sec">Today's plan</h2>
      <div className="list">
        {due > 0 && <Row to="/cards" tile={Icon.cards} tileClass="cream" title={`${due} cards due`} sub="Do these first" />}
        {nextViva && <Row to={`/viva/${nextViva.id}`} tile={Icon.viva} title={`Viva: ${nextViva.name}`} sub="Viva chain · level 1 to 5" />}
        {nextWrite && <Row to={`/write/${nextWrite.t.id}/${nextWrite.q.n}`} tile={Icon.pen} title={`Written: ${nextWrite.t.name}`} sub={<>Past question · asked {nextWrite.q.times}× · <PrPill pr={nextWrite.q.priority} /></>} />}
        {nextCase && <Row to={`/case/${nextCase.id}`} tile={Icon.person} title={`Long case: ${nextCase.t}`} sub="Examiner questions" />}
        {nextNote && <Row to={nextNote.to} tile={Icon.library} title={nextNote.title} sub={`${nextNote.lib} · next unread`} />}
      </div>

      <h2 className="sec">Jump in</h2>
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        {[['Written', '/practice/written', Icon.pen], ['Viva', '/practice/viva', Icon.viva], ['Long case', '/practice/long', Icon.person],
          ['Short case', '/practice/short', Icon.person], ['Mock exam', '/exam', Icon.practice], ['Library', '/library', Icon.library]].map(([l, to, ic]) => (
          <Link key={l as string} to={to as string} className="card tight" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 4px' }}>
            <span className="tile">{ic}</span><span style={{ font: '500 14px/1.1 var(--ui)' }}>{l}</span>
          </Link>))}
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
      <p className="small muted" style={{ margin: 0 }}>Each part of Final Prof passes separately at 60%.</p>

      {weak.length > 0 && <>
        <h2 className="sec">Weak spots</h2>
        <div className="list">{weak.map(w => <Row key={w.id} to={`/topic/${w.id}`} title={core?.topics.find(t => t.id === w.id)?.name || w.id} sub={`Average ${w.pct}%`} />)}</div>
      </>}

      {notesTotal > 0 && <>
        <h2 className="sec">MRCP Part 1 notes</h2>
        <Link to="/library/mrcp-1" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="stat"><span>PashTaste 1 · Notes</span><span className="muted">{notesRead} / {notesTotal}</span></div>
          <div className="track"><i style={{ width: `${(100 * notesRead) / notesTotal}%`, background: 'var(--rose)' }} /></div>
        </Link>
      </>}

      <div className="callout"><div className="sechead">Study tip</div><div className="read" style={{ fontSize: 15.5 }}>{tip}</div></div>
    </div>
  )
}
