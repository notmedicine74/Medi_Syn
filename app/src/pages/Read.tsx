import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCore, useFlag, useSetting, useTopic } from '../lib/hooks'
import { LENSES, loadQaChapter, loadQaIndex, loadTeacherOnly } from '../lib/content'
import type { QaChapter as QaCh, QaItem } from '../lib/content'
import type { Lens, TeacherNote } from '../lib/types'
import { Back, Md, PrPill } from '../components/ui'
import { InkLayer } from '../components/Ink'
import { cleanHtml, cleanSvg } from '../lib/md'

function QaCard({ qa, hideAll }: { qa: QaItem; hideAll: boolean }) {
  const core = useCore()
  const nameOf = (id: string) => core?.topics.find(t => t.id === id)?.name || id
  const [hid, setHid] = useState<boolean | null>(null)
  const hidden = hid ?? hideAll
  useEffect(() => { setHid(null) }, [hideAll])
  const du = qa.tags.filter(t => t !== 'DU')
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div>{qa.q.map((x, i) => <div key={i} className="read" style={{ fontWeight: 700, fontSize: 16.5 }}>{x}</div>)}</div>
      {qa.tags.includes('DU') && <div className="chips"><span className="pill tag">DU</span>{du.map(t => <span key={t} className="pill tag">{t}</span>)}</div>}
      {qa.topics.length > 0 && <div className="chips">{qa.topics.map(id => <Link key={id} className="chip" to={`/read/topic/${id}`}>{nameOf(id)}</Link>)}</div>}
      {!hidden && <div className="read" dangerouslySetInnerHTML={{ __html: cleanHtml(qa.a) }} />}
      <div className="btns"><button className="btn sm" onClick={() => setHid(!hidden)}>{hidden ? 'Show answer' : 'Hide answer'}</button></div>
    </div>
  )
}

export function QaChapter() {
  const { slug = '' } = useParams()
  const [ch, setCh] = useState<QaCh | null | undefined>(undefined)
  const [paper, setPaper] = useState(1)
  const [q, setQ] = useState('')
  const [du, setDu] = useState(false)
  const [hideAll, setHideAll] = useState(false)
  const [shown, setShown] = useState(3)
  const [read, setRead] = useFlag(`read:qa:${slug}`)
  useEffect(() => { setCh(undefined); setShown(3); loadQaChapter(slug).then(c => { setCh(c); if (c) setPaper(c.paper) }) }, [slug])
  useEffect(() => { loadQaIndex() }, [])
  const back = `/library/paper-${paper}`
  const ql = q.trim().toLowerCase()
  const secs = useMemo(() => (ch?.sections || []).map((s, i) => ({
    i, h: s.h,
    qa: s.qa.filter(x => (!du || x.tags.includes('DU')) && (!ql || x.q.some(t => t.toLowerCase().includes(ql)))),
  })).filter(s => s.qa.length), [ch, du, ql])
  if (ch === undefined) return <div className="page"><Back to={back} label="Library" /><div className="empty">Loading…</div></div>
  if (!ch) return <div className="page"><Back to={back} label="Library" /><div className="empty">Chapter not found.</div></div>
  const filtering = !!ql || du
  const visible = filtering ? secs : secs.slice(0, shown)
  const jump = (i: number) => {
    const pos = secs.findIndex(s => s.i === i)
    if (pos >= shown) setShown(pos + 1)
    setTimeout(() => document.getElementById(`qs-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  return (
    <div className="page">
      <Back to={back} label={`Paper ${paper === 1 ? 'I' : 'II'}`} />
      <div className="kicker">Final Prof Q&amp;A · Paper {paper === 1 ? 'I' : 'II'} · Chapter {ch.ch}</div>
      <h1 className="title">{ch.title}</h1>
      <div className="chips" style={{ flexWrap: 'nowrap', overflowX: 'auto' }} aria-label="Sections">
        {ch.sections.map((s, i) => <button key={i} className="chip" style={{ flexShrink: 0 }} onClick={() => jump(i)}>{s.h}</button>)}
      </div>
      <input className="input" placeholder="Search questions in this chapter" value={q} onChange={e => setQ(e.target.value)} aria-label="Search questions" />
      <div className="chips">
        <button className={`chip ${du ? 'on' : ''}`} onClick={() => setDu(!du)}>DU asked</button>
        <button className={`chip ${hideAll ? 'on' : ''}`} onClick={() => setHideAll(!hideAll)}>{hideAll ? 'Show all answers' : 'Hide all answers'}</button>
        <button className={`chip ${read ? 'on' : ''}`} onClick={() => setRead(!read)}>{read ? 'Chapter read ✓' : 'Mark chapter read'}</button>
      </div>
      <InkLayer page={'qa:' + slug}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visible.map(s => (
            <section key={s.i} id={`qs-${s.i}`} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 className="sec">{s.h}</h2>
              {s.qa.map(x => <QaCard key={x.id} qa={x} hideAll={hideAll} />)}
            </section>
          ))}
          {!filtering && shown < secs.length && <button className="btn" onClick={() => setShown(shown + 3)}>Show more sections ({secs.length - shown} left)</button>}
          {!secs.length && <div className="empty">No questions match.</div>}
        </div>
      </InkLayer>
    </div>
  )
}

function TopicQa({ paper, id }: { paper: number; id: string }) {
  const [items, setItems] = useState<QaItem[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    loadQaIndex().then(async idx => {
      const out: QaItem[] = []
      for (const c of idx.filter(x => x.paper === paper)) {
        const ch = await loadQaChapter(c.slug)
        ch?.sections.forEach(s => s.qa.forEach(x => { if (x.topics.includes(id)) out.push(x) }))
        if (!live) return
      }
      if (live) setItems(out)
    })
    return () => { live = false }
  }, [paper, id])
  if (!items) return <div className="small muted">Loading Q&amp;A…</div>
  if (!items.length) return null
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h2 className="sec">Final Prof Q&amp;A on this topic <span className="small muted">({items.length})</span></h2>
      {items.map(x => (
        <div className="card" key={x.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={() => setOpen(open === x.id ? null : x.id)}>
            {x.q.map((t, i) => <div key={i} style={{ fontWeight: 700 }}>{t}</div>)}
          </button>
          {open === x.id && <div className="read" dangerouslySetInnerHTML={{ __html: cleanHtml(x.a) }} />}
        </div>
      ))}
    </section>
  )
}

export function TopicRead() {
  const { id = '' } = useParams()
  const core = useCore()
  const topic = useTopic(id)
  const [lens, setLens] = useSetting<Lens>('lens', 'FINAL')
  const [tOnly, setTOnly] = useState<TeacherNote[]>([])
  useEffect(() => { loadTeacherOnly().then(t => setTOnly(t[id] || [])) }, [id])
  const t = core?.topics.find(x => x.id === id)
  if (!core || topic === undefined) return <div className="page"><div className="empty">Loading…</div></div>
  if (!t) return <div className="page"><Back /><div className="empty">Topic not found.</div></div>
  const teacher = [...(topic?.teacherNotes || []), ...tOnly]
  const pn = t.paper === 'P1' ? 1 : 2
  return (
    <div className="page">
      <Back to={`/library/paper-${pn}`} label={`Paper ${pn === 1 ? 'I' : 'II'}`} />
      <div className="kicker">{t.paper === 'P1' ? 'Paper I' : 'Paper II'} · {t.system}</div>
      <h1 className="title">{t.name.toUpperCase()}</h1>
      <div className="chips"><PrPill pr={t.pr} /></div>
      <div className="seg" role="tablist" aria-label="Exam lens">
        {LENSES.map(l => <button key={l.id} role="tab" aria-selected={lens === l.id} className={lens === l.id ? 'on' : ''} onClick={() => setLens(l.id as Lens)}>{l.label}</button>)}
      </div>
      <InkLayer page={`topicread:${id}:${lens}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {topic ? <>
            {lens !== 'FINAL' && topic.lens?.[lens] && <div className="callout"><div className="sechead">{LENSES.find(l => l.id === lens)?.label} lens</div><Md md={topic.lens[lens]!} /></div>}
            {topic.notes.map((s, k) => <div className="card" key={k}><div className="sechead">{s.h}</div><Md md={s.md} />{s.src && <div className="src">Source: {s.src}</div>}</div>)}
            {topic.diagrams?.map(d => (
              <div className="card" key={d.slot}><div className="sechead">Diagram</div>
                <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: cleanSvg(d.svg).replace('<svg ', '<svg width="100%" ') }} /></div>
            ))}
          </> : <div className="small muted">Notes for this topic are on the way.</div>}
          {teacher.map((n, k) => <div className="card" key={k}><div className="sechead">{n.title}{n.teacher ? ` · ${n.teacher}` : ''}</div><Md md={n.md} /></div>)}
          <TopicQa paper={pn} id={id} />
        </div>
      </InkLayer>
      <Link className="btn" to={`/topic/${id}`}>Practise this topic</Link>
    </div>
  )
}
