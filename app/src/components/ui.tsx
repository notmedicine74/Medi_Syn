import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { mdToHtml } from '../lib/md'
import { PR_LABEL } from '../lib/content'
import type { Priority } from '../lib/types'

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const Icon = {
  today: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>,
  library: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z" /></svg>,
  practice: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M9 11l3 3 8-8" /><path d="M20 12v7H4V5h11" /></svg>,
  mcq: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><circle cx="5.5" cy="7" r="1.8" /><path d="M10 7h10" /><circle cx="5.5" cy="17" r="1.8" /><path d="M9 15.5l1.5 1.5 3-3M17 17h3" /></svg>,
  cards: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 10h16" /></svg>,
  more: <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M5 19V11M12 19V5M19 19v-6" /></svg>,
  viva: <svg width="19" height="19" viewBox="0 0 24 24" {...P}><path d="M4 5h16v10H9l-5 4z" /></svg>,
  pen: <svg width="19" height="19" viewBox="0 0 24 24" {...P}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>,
  person: <svg width="19" height="19" viewBox="0 0 24 24" {...P}><circle cx="12" cy="7" r="3" /><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /></svg>,
  ecg: <svg width="19" height="19" viewBox="0 0 24 24" {...P}><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>,
  search: <svg width="20" height="20" viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  chev: <svg width="16" height="16" viewBox="0 0 24 24" {...P}><path d="M9 6l6 6-6 6" /></svg>,
  back: <svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M15 6l-6 6 6 6" /></svg>,
  check: <svg width="16" height="16" viewBox="0 0 24 24" {...P} strokeWidth={3}><path d="M5 12l5 5 9-10" /></svg>,
  book: <svg width="19" height="19" viewBox="0 0 24 24" {...P}><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /></svg>,
}

export function Nav() {
  const items = [
    { to: '/', label: 'Today', icon: Icon.today, end: true },
    { to: '/library', label: 'Library', icon: Icon.library },
    { to: '/practice', label: 'Practice', icon: Icon.practice },
    { to: '/mcq', label: 'MCQ', icon: Icon.mcq },
    { to: '/more', label: 'Progress', icon: Icon.more },
  ]
  return (
    <nav className="nav" aria-label="Main">
      <div className="in">
        {items.map(i => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {i.icon}<span>{i.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function Md({ md, className = 'read' }: { md: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: mdToHtml(md) }} />
}

export const pl = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export const PrPill = ({ pr }: { pr: Priority }) => <span className={`pill pr-${pr}`}>{PR_LABEL[pr]}</span>

export function Back({ to, label = 'Back' }: { to?: string; label?: string }) {
  const nav = useNavigate()
  return to ? <Link className="back" to={to}>{Icon.back}{label}</Link>
    : <button className="back" style={{ border: 0, background: 'none', padding: 0 }} onClick={() => nav(-1)}>{Icon.back}{label}</button>
}

export function Row({ to, tile, tileClass, title, sub, right }: { to: string; tile?: ReactNode; tileClass?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <Link className="row" to={to}>
      {tile && <span className={`tile ${tileClass || ''}`}>{tile}</span>}
      <span className="grow"><span className="t">{title}</span>{sub && <span className="s">{sub}</span>}</span>
      {right}
      <span className="chev">{Icon.chev}</span>
    </Link>
  )
}

let toastSet: ((m: string) => void) | null = null
export function toast(m: string) { toastSet?.(m) }
export function Toaster() {
  const [m, setM] = useState('')
  useEffect(() => { toastSet = (x: string) => { setM(x); setTimeout(() => setM(''), 1800) }; return () => { toastSet = null } }, [])
  return m ? <div className="toast" role="status">{m}</div> : null
}
