import '../qa.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { useCore, useFlag, useSetting, useTopic } from '../lib/hooks'
import { LENSES, EXAM_LABEL, loadCrosswalk, loadNotesIndex, loadNotesSubject, loadQaChapter, loadQaIndex, loadTeacherOnly } from '../lib/content'
import type { QaChapter as QaCh, QaItem } from '../lib/content'
import type { Lens, TeacherNote } from '../lib/types'
import { Back, Md, PrPill } from '../components/ui'
import { InkLayer } from '../components/Ink'
import { cleanHtml, cleanSvg } from '../lib/md'

const MON: Record<string, string> = { J: 'Jan', M: 'May', N: 'Nov' }
export function sitting(t: string) {
  const m = /^(\d{2})([JMN])$/.exec(t)
  return m ? `${MON[m[2]]} 20${m[1]}` : t
}
function prep(html: string) {
  return cleanHtml(html)
    .replace(/<(p|li)(\s[^>]*)?>(\s*)<b>([^<]{1,45}:)\s*<\/b>/g, '<$1>$3<b class="qa-lbl">$4</b>')
    .replace(/<table/g, '<div class="tw"><table').replace(/<\/table>/g, '</table></div>')
}

const isScenario = (q: string[]) => q.length > 1 && (q[0].length > 120 || /years old|presented|complains/i.test(q[0]))

type Lookup = (id: string) => QaItem | undefined | Promise<QaItem | undefined>

function SeeBox({ id, lookup, onClose }: { id: string; lookup?: Lookup; onClose: () => void }) {
  const [t, setT] = useState<QaItem | null | undefined>(undefined)
  useEffect(() => { let live = true; Promise.resolve(lookup?.(id)).then(x => { if (live) setT(x || null) }).catch(() => { if (live) setT(null) }); return () => { live = false } }, [id, lookup])
  const html = useMemo(() => t && !t.noAnswer ? prep(t.a) : '', [t])
  return (
    <div className="qa-nested">
      <button className="qa-nested-x" aria-label="Close" onClick={onClose}>×</button>
      {t === undefined ? <div className="small muted">Loading…</div>
        : t === null ? <div className="small muted">Answer not available.</div>
          : <>
            <p className="qa-nested-q"><b>{t.q[0]}</b></p>
            {t.noAnswer ? <p className="small muted">The source gives no written answer for this question.</p> : <div className="qa-body" dangerouslySetInnerHTML={{ __html: html }} />}
          </>}
    </div>
  )
}

export function QaCard({ qa, hideAll, n, seePos, lookup }: { qa: QaItem; hideAll: boolean; n?: number; seePos?: number; lookup?: Lookup }) {
  const [open, setOpen] = useState<{ id: string; host: HTMLElement } | null>(null)
  const onBody = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = (e.target as HTMLElement).closest?.('a[data-see]') as HTMLElement | null
    if (!a) return
    e.preventDefault()
    const id = a.getAttribute('data-see') || ''
    if (open?.id === id && open.host.previousElementSibling === (a.closest('li,p,td,div') || null)) { open.host.remove(); setOpen(null); return }
    open?.host.remove()
    const blk = (a.closest('li,p,td') || a.parentElement) as HTMLElement
    const host = document.createElement('div')
    blk.after(host)
    setOpen({ id, host })
  }
  useEffect(() => () => { open?.host.remove() }, [open])
  const core = useCore()
  const nameOf = (id: string) => core?.topics.find(t => t.id === id)?.name || id
  const [hid, setHid] = useState<boolean | null>(null)
  const [full, setFull] = useState(false)
  const hidden = hid ?? hideAll
  useEffect(() => { setHid(null) }, [hideAll])
  const du = qa.tags.filter(t => t !== 'DU')
  const isDu = qa.tags.includes('DU')
  const html = useMemo(() => hidden ? '' : prep(qa.a), [hidden, qa.a])
  useEffect(() => { if (hidden && open) { open.host.remove(); setOpen(null) } }, [hidden, open])
  const long = qa.a.length > 1200
  const scen = isScenario(qa.q)
  return (
    <article className="qa-card">
      <div className="qa-top">
        {n != null && <span className="qa-num">Q {n}</span>}
        {isDu && <span className="qa-du">DU</span>}
        {du.map(t => <span key={t} className="qa-sit">{sitting(t)}</span>)}
      </div>
      {scen
        ? <>
          <p className="qa-scn">{qa.q[0]}</p>
          <ol className="qa-subs" style={{ fontWeight: 700, margin: '6px 0 8px', paddingLeft: '1.4em' }}>{qa.q.slice(1).map((x, i) => <li key={i}>{x}</li>)}</ol>
        </>
        : <>
          <h3 className="qa-q">{qa.q[0]}</h3>
          {qa.q.slice(1).map((x, i) => <p key={i} className="qa-also"><b>Also asked as:</b>{x}</p>)}
        </>}
      {qa.noAnswer
        ? <p className="qa-none">The source gives no written answer for this question.</p>
        : hidden
        ? <button className="qa-show" onClick={() => setHid(false)}>Show answer</button>
        : <div className="qa-ans">
          {qa.see && <p className="qa-see" style={{ color: 'var(--plum, #7b3f7b)', fontSize: '0.85em', margin: '0 0 6px' }}>{seePos ? `Same answer as Q ${seePos}` : 'Same answer as an earlier question'}</p>}
          <div className="qa-ah"><span>Answer</span><button className="qa-txt" onClick={() => setHid(true)}>Hide</button></div>
          <div className={`qa-body ${long && !full ? 'clamp' : ''}`} onClick={onBody} dangerouslySetInnerHTML={{ __html: html }} />
          {open && createPortal(<SeeBox id={open.id} lookup={lookup} onClose={() => { open.host.remove(); setOpen(null) }} />, open.host)}
          {long && <button className="qa-more" aria-expanded={full} onClick={() => setFull(!full)}>{full ? 'Show less' : 'Read full answer'}</button>}
        </div>}
      {qa.topics.length > 0 && <div className="qa-topics">{qa.topics.map(id => <Link key={id} to={`/read/topic/${id}`}>{nameOf(id)}</Link>)}</div>}
    </article>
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
  const lookup = useCallback((id: string) => ch?.sections.flatMap(s => s.qa).find(x => x.id === id), [ch])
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
              <h2 className="qa-h"><span>{s.h}</span><small>{s.qa.length} question{s.qa.length === 1 ? '' : 's'}</small></h2>
              {s.qa.map((x, k) => <QaCard key={x.id} qa={x} hideAll={hideAll} n={k + 1} lookup={lookup} seePos={x.see ? s.qa.findIndex(y => y.id === x.see) + 1 || undefined : undefined} />)}
            </section>
          ))}
          {!filtering && shown < secs.length && <button className="btn" onClick={() => setShown(shown + 3)}>Show more sections ({secs.length - shown} left)</button>}
          {!secs.length && <div className="empty">No questions match.</div>}
        </div>
      </InkLayer>
    </div>
  )
}

const lookupAny: Lookup = async (id) => {
  const m = /^(p\d+-c\d+)-/.exec(id)
  if (!m) return undefined
  const ch = await loadQaChapter(m[1])
  return ch?.sections.flatMap(s => s.qa).find(x => x.id === id)
}

function TopicQa({ paper, id, items }: { paper: number; id: string; items: QaItem[] | null }) {
  void paper; void id
  const [hideAll] = useState(true)
  if (!items) return <div className="small muted">Loading Q&amp;A…</div>
  if (!items.length) return null
  return (
    <section id="sec-qa" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 className="sec">Final Prof Q&amp;A <span className="small muted">({items.length})</span></h2>
      {items.map(x => <QaCard key={x.id} qa={x} hideAll={hideAll} lookup={lookupAny} />)}
    </section>
  )
}

interface MrcpNote { key: string; title: string; md: string; credit: string; exam: string }

function MrcpCard({ n }: { n: MrcpNote }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="fold" onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>{n.title}</summary>
      {open && <><div className="card notes-body"><Md md={n.md} /></div><div className="src">{n.credit}</div></>}
    </details>
  )
}

export function TopicRead() {
  const { id = '' } = useParams()
  const core = useCore()
  const topic = useTopic(id)
  const [lens, setLens] = useSetting<Lens>('lens', 'FINAL')
  const [tOnly, setTOnly] = useState<TeacherNote[]>([])
  const [qas, setQas] = useState<QaItem[] | null>(null)
  const [mrcp, setMrcp] = useState<MrcpNote[] | null>(null)
  const [cw, setCw] = useState<Awaited<ReturnType<typeof loadCrosswalk>> | null>(null)
  useEffect(() => { loadTeacherOnly().then(t => setTOnly(t[id] || [])) }, [id])
  useEffect(() => { let live = true; setCw(null); loadCrosswalk().then(c => { if (live) setCw(c) }); return () => { live = false } }, [id])
  const qaIds = useMemo(() => new Set(cw ? Object.entries(cw.qaTopic).filter(([, t]) => t === id).map(([k]) => k) : []), [cw, id])
  const noteKeys = useMemo(() => cw ? Object.entries(cw.notesTopic).filter(([, t]) => t === id).map(([k]) => k) : [], [cw, id])
  const teacher = [...(topic?.teacherNotes || []), ...tOnly]
  const hasNotes = !!topic && (topic.notes.length > 0 || !!topic.diagrams?.length)
  const avail = (l: Lens) => l === 'FINAL' ? (hasNotes || teacher.length > 0 || qaIds.size > 0)
    : l === 'MRCP' ? (!!topic?.lens?.MRCP || noteKeys.length > 0) : !!topic?.lens?.[l]
  const eff: Lens = cw && topic !== undefined && !avail(lens) && avail('FINAL') ? 'FINAL' : lens
  const showQa = eff === 'FINAL', showMrcp = eff === 'MRCP'
  useEffect(() => {
    setQas(null)
    if (!cw || !showQa) return
    let live = true
    ;(async () => {
      const out: QaItem[] = []
      if (qaIds.size) {
        const idx = await loadQaIndex()
        for (const c of idx) {
          const ch = await loadQaChapter(c.slug)
          ch?.sections.forEach(s => s.qa.forEach(x => { if (qaIds.has(x.id)) out.push(x) }))
          if (!live) return
        }
      }
      if (live) setQas(out)
    })()
    return () => { live = false }
  }, [cw, showQa, qaIds])
  useEffect(() => {
    setMrcp(null)
    if (!cw || !showMrcp) return
    let live = true
    ;(async () => {
      const libs = await loadNotesIndex()
      const notes: MrcpNote[] = []
      for (const k of noteKeys) {
        const [lib, slug, n] = k.split('/')
        const sub = await loadNotesSubject(lib, slug)
        const t = sub?.topics.find(x => String(x.n) === n)
        const l = libs.find(x => x.id === lib)
        if (t) notes.push({ key: k, title: t.title, md: t.md, credit: l?.credit || '', exam: l ? (EXAM_LABEL[l.exam] || l.exam) : '' })
        if (!live) return
      }
      if (live) setMrcp(notes)
    })()
    return () => { live = false }
  }, [cw, showMrcp, noteKeys])
  const t = core?.topics.find(x => x.id === id)
  if (!core || topic === undefined) return <div className="page"><div className="empty">Loading…</div></div>
  if (!t) return <div className="page"><Back /><div className="empty">Topic not found.</div></div>
  const pn = t.paper === 'P1' ? 1 : 2
  const sec = `paper-${pn}`
  const lensLabel = LENSES.find(l => l.id === eff)?.label || eff
  const authored = eff !== 'FINAL' ? topic?.lens?.[eff] : undefined
  const others = LENSES.filter(l => l.id !== eff && avail(l.id as Lens))
  const empty = !!cw && !avail(eff)
  const sum: [string, string, number][] = eff === 'FINAL' ? [
    ['sec-notes', 'Notes', hasNotes ? topic!.notes.length : 0],
    ['sec-teacher', 'Teacher', teacher.length],
    ['sec-qa', 'Q&As', qas ? qas.length : qaIds.size],
  ] : eff === 'MRCP' ? [
    ['sec-lens', 'Lens', authored ? 1 : 0],
    ['sec-mrcp', 'MRCP', noteKeys.length],
  ] : [['sec-lens', 'Lens', authored ? 1 : 0]]
  const go = (a: string) => document.getElementById(a)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div className="page">
      <Back to={`/library/${sec}/${t.sid}`} label={t.system} />
      <div className="kicker">{t.paper === 'P1' ? 'Paper I' : 'Paper II'} · {t.system}</div>
      <h1 className="title">{t.name.toUpperCase()}</h1>
      <div className="chips"><PrPill pr={t.pr} />
        {sum.filter(x => x[2] > 0).map(x => <button key={x[0]} className="chip" onClick={() => go(x[0])}>{x[1]} {x[2]}</button>)}
      </div>
      <div className="seg" role="tablist" aria-label="Exam lens">
        {LENSES.map(l => <button key={l.id} role="tab" aria-selected={eff === l.id} className={eff === l.id ? 'on' : ''} onClick={() => setLens(l.id as Lens)}>{l.label}</button>)}
      </div>
      <InkLayer page={`topicread:${id}:${eff}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {empty && <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>No {lensLabel} material for this topic yet. It will appear here when those files are added.</div>
            {others.length > 0 && <div className="chips"><span className="small muted">Available in:</span>
              {others.map(l => <button key={l.id} className="chip" onClick={() => setLens(l.id as Lens)}>{l.label}</button>)}</div>}
          </div>}
          {authored && <section id="sec-lens" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="callout"><div className="sechead">{lensLabel} lens</div><Md md={authored} /></div>
          </section>}
          {eff === 'FINAL' && hasNotes && <section id="sec-notes" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="sec">Final Prof notes</h2>
            {topic!.notes.map((s, k) => <div className="card" key={k}><div className="sechead">{s.h}</div><Md md={s.md} />{s.src && <div className="src">Source: {s.src}</div>}</div>)}
            {topic!.diagrams?.map(d => (
              <div className="card" key={d.slot}><div className="sechead">Diagram</div>
                <div style={{ width: '100%' }} dangerouslySetInnerHTML={{ __html: cleanSvg(d.svg).replace('<svg ', '<svg width="100%" ') }} /></div>
            ))}
          </section>}
          {eff === 'FINAL' && teacher.length > 0 && <section id="sec-teacher" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="sec">Teacher notes</h2>
            {teacher.map((n, k) => <div className="card" key={k}><div className="sechead">{n.title}{n.teacher ? ` · ${n.teacher}` : ''}</div><Md md={n.md} /></div>)}
          </section>}
          {eff === 'FINAL' && qaIds.size > 0 && <TopicQa paper={pn} id={id} items={qas} />}
          {eff === 'MRCP' && noteKeys.length > 0 && (mrcp === null ? <div className="small muted">Loading notes…</div> : mrcp.length > 0 && <section id="sec-mrcp" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="sec">MRCP Part 1 notes <span className="small muted">({mrcp.length})</span></h2>
            {mrcp.map(n => <MrcpCard key={n.key} n={n} />)}
          </section>)}
        </div>
      </InkLayer>
      <Link className="btn" to={`/topic/${id}`}>Practise this topic</Link>
    </div>
  )
}
