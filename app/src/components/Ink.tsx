import { useEffect, useRef, useState, type ReactNode, type PointerEvent as RPE } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getStroke } from 'perfect-freehand'
import { db, type InkStroke } from '../lib/db'

type Tool = 'off' | 'pen' | 'hl' | 'erase'
const PEN_COLORS = ['#673147', '#B54B69', '#30252D', '#355B48']
const HL_COLORS = ['#F2C6C2', '#E5B96B', '#C8DCC9']

function pathOf(pts: number[], w: number, size: number, hl: boolean): string {
  const input: [number, number, number][] = []
  for (let i = 0; i < pts.length; i += 3) input.push([pts[i] * w, pts[i + 1] * w, pts[i + 2]])
  const outline = getStroke(input, { size: size * (w / 390), thinning: hl ? 0 : 0.55, smoothing: 0.6, streamline: 0.5, simulatePressure: !hl && input.every(p => p[2] === 0.5) })
  if (!outline.length) return ''
  return 'M' + outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z'
}

// Pen, highlighter and eraser over any content. Strokes are stored per page, in coordinates
// relative to the layer's width, so they stay in place on any screen size.
export function InkLayer({ page, children }: { page: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(390)
  const [h, setH] = useState(400)
  const [tool, setTool] = useState<Tool>('off')
  const [pen, setPen] = useState(PEN_COLORS[0])
  const [hl, setHl] = useState(HL_COLORS[0])
  const [live, setLive] = useState<number[] | null>(null)
  const strokes = useLiveQuery(() => db.ink.where('page').equals(page).sortBy('at'), [page]) || []

  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => { setW(el.clientWidth); setH(el.scrollHeight) })
    ro.observe(el); return () => ro.disconnect()
  }, [])

  const pt = (e: RPE) => {
    const r = box.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / w, (e.clientY - r.top) / w, e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5]
  }
  async function eraseAt(e: RPE) {
    const [x, y] = pt(e); const tol = 14 / w
    const hit = strokes.find(s => { for (let i = 0; i < s.pts.length; i += 3) if (Math.abs(s.pts[i] - x) < tol && Math.abs(s.pts[i + 1] - y) < tol) return true; return false })
    if (hit?.id) await db.ink.delete(hit.id)
  }
  function down(e: RPE) {
    if (tool === 'off') return
    (e.target as Element).setPointerCapture(e.pointerId)
    if (tool === 'erase') { eraseAt(e); return }
    setLive(pt(e))
  }
  function move(e: RPE) {
    if (tool === 'erase' && e.buttons) { eraseAt(e); return }
    if (!live) return
    setLive(l => (l ? [...l, ...pt(e)] : l))
  }
  async function up() {
    if (!live || live.length < 6) { setLive(null); return }
    const s: InkStroke = { page, tool: tool === 'hl' ? 'hl' : 'pen', color: tool === 'hl' ? hl : pen, size: tool === 'hl' ? 18 : 3.2, pts: live.map(v => Math.round(v * 10000) / 10000), at: Date.now() }
    setLive(null); await db.ink.add(s)
  }
  async function undo() { const last = strokes[strokes.length - 1]; if (last?.id) await db.ink.delete(last.id) }

  const drawing = tool !== 'off'
  return (
    <div ref={box} style={{ position: 'relative' }}>
      {children}
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: drawing ? 'auto' : 'none', touchAction: drawing ? 'none' : 'auto', zIndex: 5, cursor: drawing ? 'crosshair' : 'default' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {strokes.filter(s => s.tool === 'hl').map(s => <path key={s.id} d={pathOf(s.pts, w, s.size, true)} fill={s.color} opacity={0.55} style={{ mixBlendMode: 'multiply' }} />)}
        {strokes.filter(s => s.tool === 'pen').map(s => <path key={s.id} d={pathOf(s.pts, w, s.size, false)} fill={s.color} />)}
        {live && <path d={pathOf(live, w, tool === 'hl' ? 18 : 3.2, tool === 'hl')} fill={tool === 'hl' ? hl : pen} opacity={tool === 'hl' ? 0.55 : 1} />}
      </svg>
      <div style={{ position: 'fixed', right: 'var(--gutter)', bottom: 'calc(var(--navh) + 14px + env(safe-area-inset-bottom))', zIndex: 40, display: 'flex', gap: 6, alignItems: 'center', background: 'var(--white)', border: '1px solid var(--line)', borderRadius: 16, padding: 6, boxShadow: '0 4px 16px var(--shadow)' }}>
        {drawing && <>
          <ToolBtn on={tool === 'pen'} label="Pen" onClick={() => setTool('pen')}><path d="M4 20h4L19 9l-4-4L4 16z" /></ToolBtn>
          <ToolBtn on={tool === 'hl'} label="Highlighter" onClick={() => setTool('hl')}><path d="M9 15l-3 5h6l1-2" /><path d="M9 15l7-11 4 3-7 11z" /></ToolBtn>
          <ToolBtn on={tool === 'erase'} label="Eraser" onClick={() => setTool('erase')}><path d="M7 20h12" /><path d="M4 15l9-9 6 6-7 7H8z" /></ToolBtn>
          <ToolBtn on={false} label="Undo" onClick={undo}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></ToolBtn>
          {(tool === 'hl' ? HL_COLORS : PEN_COLORS).map(c => (
            <button key={c} aria-label={`Colour ${c}`} onClick={() => (tool === 'hl' ? setHl(c) : setPen(c))}
              style={{ width: 22, height: 22, borderRadius: 11, border: 0, background: c, boxShadow: (tool === 'hl' ? hl : pen) === c ? '0 0 0 2px var(--white), 0 0 0 4px var(--ink)' : 'none' }} aria-pressed={(tool === 'hl' ? hl : pen) === c} />))}
        </>}
        <button aria-label={drawing ? 'Stop drawing' : 'Draw on this page'} onClick={() => setTool(drawing ? 'off' : 'pen')}
          style={{ width: 44, height: 44, borderRadius: 12, border: 0, background: drawing ? 'var(--plum)' : 'var(--rose)', color: 'var(--on)', display: 'grid', placeItems: 'center' }}>
          {drawing ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>}
        </button>
      </div>
    </div>
  )
}

function ToolBtn({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} aria-pressed={on} onClick={onClick}
      style={{ width: 40, height: 40, borderRadius: 10, border: 0, background: on ? 'var(--soft)' : 'transparent', color: on ? 'var(--rose)' : 'var(--plum)', display: 'grid', placeItems: 'center' }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </button>
  )
}
