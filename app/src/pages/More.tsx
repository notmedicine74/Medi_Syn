import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db, exportBackup, importBackup } from '../lib/db'
import { useCore, useSetting } from '../lib/hooks'
import { readiness } from '../lib/stats'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { toast } from '../components/ui'

export default function More() {
  const core = useCore()
  const [examDate, setExamDate] = useSetting<string>('examDate', '')
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) || []
  const external = useLiveQuery(() => db.external.orderBy('at').reverse().toArray(), []) || []
  const [theme, setT] = useState<Theme>(getTheme)
  const file = useRef<HTMLInputElement>(null)
  const [bank, setBank] = useState('AMBOSS'); const [ext, setExt] = useState(''); const [extTopic, setExtTopic] = useState('')

  const misses = attempts.filter(a => a.score < a.of).sort((a, b) => b.at - a.at).slice(0, 40)
  const name = (id: string) => core?.topics.find(t => t.id === id)?.name || id
  const bySystem = core ? core.systems.map(s => {
    const ids = new Set(s.ds); const xs = attempts.filter(a => ids.has(a.topicId) && a.of > 0)
    return { s, n: new Set(xs.map(a => a.topicId)).size, total: s.ds.length, pct: xs.length ? Math.round(100 * xs.reduce((x, a) => x + a.score / a.of, 0) / xs.length) : 0 }
  }) : []
  const stale = core ? core.topics.filter(t => t.pr !== 'LOW').filter(t => { const last = Math.max(0, ...attempts.filter(a => a.topicId === t.id).map(a => a.at)); return Date.now() - last > 14 * 86400000 }).length : 0

  async function doExport() {
    const b = await exportBackup(); const a = document.createElement('a')
    a.href = URL.createObjectURL(b); a.download = `medisyn-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
  }
  async function doImport(f: File) { try { toast(await importBackup(f)) } catch (e) { toast((e as Error).message) } }
  async function addExt() { if (!ext.trim()) return; await db.external.add({ at: Date.now(), bank, topicId: extTopic, note: ext.trim() }); setExt(''); toast('Logged') }

  return (
    <div className="page">
      <div><div className="kicker">Individual tracker</div><h1 className="title">PROGRESS</h1></div>
      <div className="grid2">
        {(['saq', 'viva', 'case', 'mcq'] as const).map(k => { const r = readiness(attempts, k); return (
          <div className="card tight" key={k}><div className="stat"><span>{{ saq: 'Written', viva: 'Viva', case: 'Clinical', mcq: 'MCQ' }[k]}</span><b>{r.n ? `${r.pct}%` : '—'}</b></div><div className="small muted">{r.n} items</div></div>) })}
      </div>
      <div className="card small read">{stale} must/high/moderate topics not touched in 14 days.</div>

      <h2 className="sec">By system</h2>
      <div className="list">{bySystem.map(({ s, n, total, pct }) => (
        <div className="row" key={s.id}><span className="grow"><span className="t">{s.name}</span><span className="s">{s.paper === 'P1' ? 'Paper I' : 'Paper II'} · {n}/{total} topics started</span></span><b className="small">{n ? `${pct}%` : '—'}</b></div>))}</div>

      <h2 className="sec">Error notebook</h2>
      <div className="list">
        {misses.map(a => <Link key={a.id} className="row" to={`/topic/${a.topicId}`}><span className="grow"><span className="t">{name(a.topicId)}</span><span className="s">{a.kind.toUpperCase()} · {a.score}/{a.of}{a.confidence === 'sure' ? ' · sure but wrong' : ''} · {new Date(a.at).toLocaleDateString('en-GB')}</span></span></Link>)}
        {!misses.length && <div className="row"><span className="grow s">Misses land here automatically.</span></div>}
      </div>

      <h2 className="sec">Outside question-bank log</h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="chips">{['AMBOSS', 'Passmedicine', 'Pastest', 'Other'].map(b => <button key={b} className={`chip ${bank === b ? 'on' : ''}`} onClick={() => setBank(b)}>{b}</button>)}</div>
        <select className="input" value={extTopic} onChange={e => setExtTopic(e.target.value)} aria-label="Topic">
          <option value="">Topic (optional)</option>{core?.topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input className="input" placeholder="What you got wrong, in one line" value={ext} onChange={e => setExt(e.target.value)} />
        <button className="btn sm" onClick={addExt}>Log it</button>
        {external.slice(0, 8).map(e => <div key={e.id} className="small read" style={{ borderTop: '1px solid var(--line)', paddingTop: 6 }}><b>{e.bank}</b>{e.topicId ? ` · ${name(e.topicId)}` : ''}: {e.note}</div>)}
      </div>

      <h2 className="sec">Theme</h2>
      <div className="themeseg" role="group" aria-label="Theme">
        {([['rose', 'Rose', '#B54B69'], ['gold', 'Matte gold', '#D9A520']] as const).map(([k, l, c]) => (
          <button key={k} className={theme === k ? 'on' : ''} aria-pressed={theme === k} onClick={() => { setTheme(k); setT(k) }}><i style={{ background: c }} />{l}</button>))}
      </div>

      <h2 className="sec">Settings and backup</h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label className="small">Final Prof exam date<input className="input" type="date" value={examDate} onChange={e => setExamDate(e.target.value)} /></label>
        <div className="btns"><button className="btn plum" onClick={doExport}>Save backup file</button><button className="btn ghost" onClick={() => file.current?.click()}>Restore</button></div>
        <input ref={file} type="file" accept="application/json" hidden onChange={e => e.target.files?.[0] && doImport(e.target.files[0])} />
        <p className="small muted" style={{ margin: 0 }}>Everything is stored on this phone. Save a backup file to Google Drive now and then; restoring merges and never deletes newer work.</p>
      </div>
      <div className="small muted" style={{ textAlign: 'center', padding: '8px 0' }}>Medi Syn · content built {core ? new Date(core.built).toLocaleDateString('en-GB') : ''}</div>
    </div>
  )
}
