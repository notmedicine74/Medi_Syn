import { db, type Attempt } from './db'

// Latest attempt per ref, then mean percentage.
export function readiness(attempts: Attempt[], kind: Attempt['kind']): { pct: number; n: number } {
  const last = new Map<string, Attempt>()
  for (const a of attempts) if (a.kind === kind) { const p = last.get(a.ref); if (!p || p.at < a.at) last.set(a.ref, a) }
  const xs = [...last.values()].filter(a => a.of > 0)
  if (!xs.length) return { pct: 0, n: 0 }
  return { pct: Math.round(100 * xs.reduce((s, a) => s + a.score / a.of, 0) / xs.length), n: xs.length }
}

export async function record(a: Omit<Attempt, 'id' | 'at'>) {
  await db.attempts.add({ ...a, at: Date.now() })
}
