import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { EXAM_LABEL, loadCrosswalk, loadNotesIndex, loadNotesSubject, type NotesLib, type NotesSubject } from '../lib/content'
import { db } from '../lib/db'
import { useCore, useFlag } from '../lib/hooks'
import { Back, Md, Row, Icon, pl } from '../components/ui'
import { InkLayer } from '../components/Ink'

function useNotesIndex() {
  const [x, setX] = useState<NotesLib[] | null>(null)
  useEffect(() => { loadNotesIndex().then(setX) }, [])
  return x
}

export function NotesHome() {
  const libs = useNotesIndex()
  if (!libs) return <div className="page"><div className="empty">Loading…</div></div>
  return (
    <div className="page">
      <Back to="/library" label="Library" />
      <div><div className="kicker">Books and notes</div><h1 className="title">NOTES LIBRARY</h1></div>
      {libs.map(l => (
        <section key={l.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="sec">{l.title} <span className="pill tag">{EXAM_LABEL[l.exam] || l.exam}</span></h2>
          <div className="list">{l.subjects.map(s => <Row key={s.slug} to={`/notes/${l.id}/${s.slug}`} tile={Icon.book} title={s.name} sub={pl(s.topics.length, 'topic')} />)}</div>
          <div className="src">{l.credit}</div>
        </section>
      ))}
      {!libs.length && <div className="empty">No notes libraries yet.</div>}
    </div>
  )
}

export function NotesSubjectPage() {
  const { src = '', slug = '' } = useParams()
  const libs = useNotesIndex()
  const [q, setQ] = useState('')
  const reads = useLiveQuery(() => db.flags.where('id').startsWith(`read:${src}:${slug}:`).toArray(), [src, slug]) || []
  const lib = libs?.find(l => l.id === src); const sub = lib?.subjects.find(s => s.slug === slug)
  if (!libs) return <div className="page"><div className="empty">Loading…</div></div>
  if (!lib || !sub) return <div className="page"><Back /><div className="empty">Not found.</div></div>
  const done = new Set(reads.filter(r => r.value).map(r => r.id))
  const list = sub.topics.filter(t => t.title.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="page">
      <Back to="/notes" label="Notes library" />
      <div><div className="kicker">{lib.title} · {EXAM_LABEL[lib.exam] || lib.exam}</div><h1 className="title">{sub.name.toUpperCase()}</h1></div>
      <div className="stat"><span className="small muted">{done.size} of {sub.topics.length} read</span></div>
      <div className="track"><i style={{ width: `${(100 * done.size) / sub.topics.length}%`, background: 'var(--rose)' }} /></div>
      <input className="input" placeholder={`Search ${pl(sub.topics.length, 'topic')}`} value={q} onChange={e => setQ(e.target.value)} />
      <div className="list">{list.map(t => <Row key={t.n} to={`/notes/${src}/${slug}/${t.n}`} title={<>{t.title}{done.has(`read:${src}:${slug}:${t.n}`) && <span style={{ color: 'var(--okt)', marginLeft: 6 }}>●</span>}</>} />)}</div>
      <div className="src">{lib.credit}</div>
    </div>
  )
}

export function NotesReader() {
  const { src = '', slug = '', n = '1' } = useParams()
  const libs = useNotesIndex()
  const [data, setData] = useState<NotesSubject | null | undefined>(undefined)
  const [read, setRead] = useFlag(`read:${src}:${slug}:${n}`)
  useEffect(() => { setData(undefined); loadNotesSubject(src, slug).then(setData) }, [src, slug])
  const lib = libs?.find(l => l.id === src)
  const core = useCore()
  const [tid, setTid] = useState<string | undefined>()
  useEffect(() => { setTid(undefined); loadCrosswalk().then(c => setTid(c.notesTopic[`${src}/${slug}/${n}`])) }, [src, slug, n])
  const idx = useMemo(() => data?.topics.findIndex(t => String(t.n) === n) ?? -1, [data, n])
  if (data === undefined || !libs) return <div className="page"><div className="empty">Loading…</div></div>
  const t = data?.topics[idx]
  if (!data || !t || !lib) return <div className="page"><Back /><div className="empty">Not found.</div></div>
  const prev = data.topics[idx - 1], next = data.topics[idx + 1]
  return (
    <div className="page">
      <Back to={`/notes/${src}/${slug}`} label={data.subject} />
      <div className="kicker">{lib.title} · {EXAM_LABEL[lib.exam] || lib.exam}</div>
      <h1 className="title">{t.title.toUpperCase()}</h1>
      {tid && core?.topics.some(x => x.id === tid) && <Link className="small" to={`/read/topic/${tid}`}>Also in Final Prof: {core.topics.find(x => x.id === tid)!.name}</Link>}
      <div className="chips">
        <span className="pill tag">{data.subject} · {idx + 1} of {data.topics.length}</span>
        <button className={`pill ${read ? 'tag ok' : 'tag'}`} style={{ border: 0 }} onClick={() => setRead(!read)}>{read ? 'Read ✓' : 'Mark as read'}</button>
      </div>
      <InkLayer page={`notes:${src}:${slug}:${n}`}>
        <div className="card notes-body"><Md md={t.md} /></div>
      </InkLayer>
      <div className="src">{lib.credit}</div>
      <div className="btns">
        {prev ? <Link className="btn ghost" to={`/notes/${src}/${slug}/${prev.n}`}>‹ {prev.title.slice(0, 22)}</Link> : <span />}
        {next ? <Link className="btn" to={`/notes/${src}/${slug}/${next.n}`} onClick={() => setRead(true)}>{next.title.slice(0, 22)} ›</Link> : null}
      </div>
    </div>
  )
}
