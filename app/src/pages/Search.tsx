import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MiniSearch from 'minisearch'
import { useCore } from '../lib/hooks'
import { loadNotesIndex } from '../lib/content'
import { Back } from '../components/ui'

interface Doc { id: string; kind: string; title: string; text: string; to: string }

export default function Search() {
  const core = useCore()
  const [q, setQ] = useState('')
  const [ms, setMs] = useState<MiniSearch<Doc> | null>(null)
  useEffect(() => {
    if (!core) return
    const docs: Doc[] = []
    for (const t of core.topics) {
      docs.push({ id: `t:${t.id}`, kind: 'Topic', title: t.name, text: t.system, to: `/topic/${t.id}` })
      for (const x of t.qs) docs.push({ id: `q:${t.id}:${x.n}`, kind: 'Past question', title: t.name, text: x.text, to: `/write/${t.id}/${x.n}` })
    }
    for (const s of core.cases) for (const c of s.cases) c.sec.forEach((sec, si) => sec.items.forEach((it, ii) =>
      docs.push({ id: `c:${c.id}:${si}:${ii}`, kind: 'Case question', title: c.t, text: it.q, to: `/case/${c.id}` })))
    loadNotesIndex().then(libs => {
      const extra: Doc[] = []
      for (const l of libs) for (const s of l.subjects) for (const x of s.topics) extra.push({ id: `n:${l.id}:${s.slug}:${x.n}`, kind: l.title, title: x.title, text: s.name, to: `/notes/${l.id}/${s.slug}/${x.n}` })
      m.addAll(extra); setMs(null); setMs(m)
    })
    const m = new MiniSearch<Doc>({ fields: ['title', 'text'], storeFields: ['kind', 'title', 'text', 'to'], searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 2 } } })
    m.addAll(docs); setMs(m)
  }, [core])
  const res = useMemo(() => (ms && q.trim().length > 1 ? ms.search(q).slice(0, 60) : []), [ms, q])
  return (
    <div className="page">
      <Back />
      <h1 className="title">SEARCH</h1>
      <input className="input" autoFocus placeholder="Topics, past questions, case questions…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search" />
      <div className="list">
        {res.map(r => (
          <Link key={r.id} to={r.to as string} className="row" style={{ alignItems: 'flex-start' }}>
            <span className="grow"><span className="s">{r.kind as string} · {r.title as string}</span><span className="read" style={{ fontSize: 15 }}>{(r.text as string).slice(0, 220)}</span></span>
          </Link>))}
        {q.trim().length > 1 && !res.length && <div className="row"><span className="grow s">No results.</span></div>}
      </div>
    </div>
  )
}
