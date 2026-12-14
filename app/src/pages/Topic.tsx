import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCore, useFlag, useSetting, useTopic } from '../lib/hooks'
import { db } from '../lib/db'
import { LENSES, TAG_LABEL, loadTeacherOnly } from '../lib/content'
import type { Lens, TeacherNote } from '../lib/types'
import { addCard } from '../lib/srs'
import { Back, Md, PrPill, toast } from '../components/ui'
import { McqPlayer } from '../components/Mcq'
import { cleanSvg } from '../lib/md'
import { InkLayer } from '../components/Ink'

type Tab = 'notes' | 'past' | 'viva' | 'mcq' | 'cards' | 'teacher'

export default function TopicPage() {
  const { id = '' } = useParams()
  const core = useCore()
  const topic = useTopic(id)
  const [lens, setLens] = useSetting<Lens>('lens', 'FINAL')
  const [tab, setTab] = useState<Tab>('notes')
  const [checked, setChecked] = useFlag(`checked:${id}`)
  const [tOnly, setTOnly] = useState<TeacherNote[]>([])
  const attempts = useLiveQuery(() => db.attempts.where('topicId').equals(id).toArray(), [id]) || []
  const myNote = useLiveQuery(() => db.notes.get(`note:${id}`), [id])
  const [draft, setDraft] = useState<string | null>(null)
  useEffect(() => { loadTeacherOnly().then(t => setTOnly(t[id] || [])) }, [id])

  const t = core?.topics.find(x => x.id === id)
  if (!core || topic === undefined) return <div className="page"><div className="empty">Loading…</div></div>
  if (!t) return <div className="page"><Back /><div className="empty">Topic not found.</div></div>

  const teacher = [...(topic?.teacherNotes || []), ...tOnly]
  const caseItems = core.cases.flatMap(s => s.cases.flatMap(c => c.sec.filter(x => x.m.includes(id)).flatMap(x => x.items.map(it => ({ ...it, c })))))
  const mcqs = (topic?.mcq || []).filter(m => lens === 'FINAL' || !m.exam || m.exam.includes(lens))
  const best = (n: number) => { const xs = attempts.filter(a => a.ref === `${id}#${n}`); return xs.length ? xs[xs.length - 1] : null }

  const tabs: [Tab, string][] = [['notes', 'Notes'], ['past', `Past Qs ${t.qs.length}`], ['viva', 'Viva'], ['mcq', `MCQ ${mcqs.length || ''}`], ['cards', 'Cards'], ['teacher', `Teacher ${teacher.length || ''}`]]

  async function addAllCards() {
    for (const [k, c] of (topic?.cards || []).entries()) await addCard({ id: `t:${id}:${k}`, topicId: id, front: c.f, back: c.b, source: 'topic' })
    toast(`${(topic?.cards?.length || 0) === 1 ? '1 card' : `${topic?.cards?.length || 0} cards`} added to Anki mode`)
  }
  async function saveNote() { await db.notes.put({ id: `note:${id}`, topicId: id, text: draft ?? '', updated: Date.now() }); setDraft(null); toast('Note saved') }

  return (
    <div className="page">
      <Back to="/practice/topics" label="Practice" />
      <div className="kicker">{t.paper === 'P1' ? 'Paper I' : 'Paper II'} · {t.system}</div>
      <h1 className="title">{t.name.toUpperCase()}</h1>
      <div className="chips">
        <PrPill pr={t.pr} />
        <span className="pill tag">{t.qc} past Qs · last {t.last}</span>
        {topic && (checked ? <button className="pill tag ok" style={{ border: 0 }} onClick={() => setChecked(false)}>Checked by me ✓</button>
          : <button className="pill tag ai" style={{ border: 0 }} onClick={() => setChecked(true)}>AI-written · tap when checked</button>)}
      </div>
      <div className="seg" role="tablist" aria-label="Exam lens">
        {LENSES.map(l => <button key={l.id} role="tab" aria-selected={lens === l.id} className={lens === l.id ? 'on' : ''} onClick={() => setLens(l.id as Lens)}>{l.label}</button>)}
      </div>
      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>

      {tab === 'notes' && <InkLayer page={`topic:${id}:${lens}`}><div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {lens !== 'FINAL' && topic?.lens?.[lens] && <div className="callout"><div className="sechead">{LENSES.find(l => l.id === lens)?.label} lens</div><Md md={topic.lens[lens]!} /></div>}
        {topic ? topic.notes.map((s, k) => (
          <div className="card" key={k}><div className="sechead">{s.h}</div><Md md={s.md} />{s.src && <div className="src">Source: {s.src}</div>}</div>
        )) : <div className="card read">Notes for this topic are not written yet. Practise its past questions and viva questions meanwhile; notes arrive system by system.</div>}
        {topic?.diagrams?.map(d => (
          <div className="card" key={d.slot}><div className="sechead">Diagram</div>
            <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: cleanSvg(d.svg).replace('<svg ', '<svg width="100%" ') }} /></div>
        ))}
        <div className="card">
          <div className="sechead">What examiners ask most</div>
          <div className="bars">{t.parts.map(p => <div className="bar" key={p.part}><span>{p.part}</span><span className="track"><i style={{ width: `${p.pct}%` }} /></span><span className="small">{p.pct}%</span></div>)}</div>
        </div>
        {topic?.images?.length ? <details className="card box"><summary className="sechead" style={{ margin: 0 }}>Image slots ({topic.images.length}) ›</summary>
          {topic.images.map(im => <div key={im.slot} className="read" style={{ borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}>
            <b>Slot {im.slot} · {im.route === 'flow' ? 'Google Flow illustration' : im.route === 'svg' ? 'Drawn diagram' : 'Real image (never AI)'}</b><br />{im.shows}
            {im.prompt && <><br /><i>Prompt:</i> {im.prompt}</>}{im.check && <div className="src">Check against: {im.check}</div>}</div>)}
        </details> : null}
        <div className="card">
          <div className="sechead">My notes</div>
          <textarea className="answer" style={{ minHeight: 110 }} placeholder="Your own notes, mnemonics, traps you keep missing…" value={draft ?? myNote?.text ?? ''} onChange={e => setDraft(e.target.value)} />
          {draft != null && <div className="btns" style={{ marginTop: 8 }}><button className="btn sm" onClick={saveNote}>Save note</button></div>}
        </div>
        {topic?.sources?.length ? <div className="src">Sources: {topic.sources.map(s => `${s.book}${s.ed ? ` ${s.ed}e` : ''}${s.page ? `, ${s.page}` : ''}`).join(' · ')}</div> : null}
      </div></InkLayer>}

      {tab === 'past' && <div className="list">
        {t.qs.map(q => { const b = best(q.n); return (
          <Link key={q.n} to={`/write/${id}/${q.n}`} className="row" style={{ alignItems: 'flex-start' }}>
            <span className="grow"><span className="read" style={{ whiteSpace: 'pre-wrap' }}>{q.text}</span>
              <span className="yrs">Asked {q.times}× · {q.years.join(', ')}</span></span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}><PrPill pr={q.priority} />{b && <span className="small" style={{ color: 'var(--okt)' }}>{b.score}/{b.of}</span>}</span>
          </Link>) })}
      </div>}

      {tab === 'viva' && <>
        {topic?.viva?.length ? <Link className="btn" to={`/viva/${id}`}>Start viva chain · {topic.viva.length === 1 ? '1 question' : `${topic.viva.length} questions`}</Link>
          : <div className="card read">The viva chain for this topic is not written yet.</div>}
        {caseItems.length > 0 && <><h2 className="sec">Asked in long and short cases</h2>
          <div className="list">{caseItems.map((it, k) => (
            <Link key={k} to={`/case/${it.c.id}`} className="row"><span className="grow"><span className="read">{it.q}</span><span className="s">{TAG_LABEL[it.tag] || it.tag} · {it.c.t}</span></span></Link>))}</div></>}
      </>}

      {tab === 'mcq' && (topic ? <McqPlayer key={lens} items={mcqs} topicId={id} /> : <div className="empty">MCQs arrive with this topic's notes.</div>)}

      {tab === 'cards' && (topic?.cards?.length ? <>
        <button className="btn" onClick={addAllCards}>Add {topic.cards.length === 1 ? '1 card' : `${topic.cards.length} cards`} to Anki mode</button>
        <div className="list">{topic.cards.map((c, k) => <div className="row" key={k}><span className="grow"><span className="read" style={{ fontWeight: 700 }}>{c.f}</span><span className="read small" style={{ color: 'var(--char)' }}>{c.b}</span></span></div>)}</div>
      </> : <div className="empty">Cards arrive with this topic's notes.</div>)}

      {tab === 'teacher' && (teacher.length ? teacher.map((n, k) => (
        <div className="card" key={k}><div className="sechead">{n.title}{n.teacher ? ` · ${n.teacher}` : ''}</div><Md md={n.md} /></div>
      )) : <div className="card read">No teacher notes yet. Drop a Markdown file into <code>content/teachers/</code> with <code>topics: {id}</code> at the top and it appears here.</div>)}
    </div>
  )
}
