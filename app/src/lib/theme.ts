export type Theme = 'rose' | 'gold'
const KEY = 'medisyn-theme'
const COLORS: Record<Theme, string> = { rose: '#B54B69', gold: '#161513' }
export function getTheme(): Theme {
  try { return localStorage.getItem(KEY) === 'gold' ? 'gold' : 'rose' } catch { return 'rose' }
}
export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[t])
}
export function setTheme(t: Theme) {
  try { localStorage.setItem(KEY, t) } catch { /* ignore */ }
  applyTheme(t)
}
