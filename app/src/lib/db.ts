import Dexie, { type Table } from 'dexie'

export interface Attempt {
  id?: number; at: number; kind: 'saq' | 'mcq' | 'viva' | 'case'
  topicId: string; ref: string; score: number; of: number
  confidence?: 'sure' | 'think' | 'guess'; answer?: string; error?: string
}
export interface CardRow {
  id: string; topicId: string; front: string; back: string; source: 'topic' | 'miss' | 'viva' | 'own'
  due: number; state: string; suspended?: boolean; created: number
}
export interface UserNote { id: string; topicId: string; text: string; updated: number }
export interface Flag { id: string; value: boolean; at: number }
export interface Setting { key: string; value: unknown }
export interface InkStroke { id?: number; page: string; tool: 'pen' | 'hl'; color: string; size: number; pts: number[]; at: number }
export interface ExternalMiss { id?: number; at: number; bank: string; topicId: string; note: string }

class MediSynDB extends Dexie {
  attempts!: Table<Attempt, number>
  cards!: Table<CardRow, string>
  notes!: Table<UserNote, string>
  flags!: Table<Flag, string>
  settings!: Table<Setting, string>
  external!: Table<ExternalMiss, number>
  ink!: Table<InkStroke, number>
  constructor() {
    super('medisyn')
    this.version(1).stores({
      attempts: '++id, at, kind, topicId, ref',
      cards: 'id, topicId, due, source',
      notes: 'id, topicId, updated',
      flags: 'id',
      settings: 'key',
      external: '++id, at, topicId',
    })
    this.version(2).stores({ ink: '++id, page, at' })
  }
}
export const db = new MediSynDB()

export async function getSetting<T>(key: string, dflt: T): Promise<T> {
  const r = await db.settings.get(key)
  return (r?.value as T) ?? dflt
}
export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value })
export const setFlag = (id: string, value: boolean) => db.flags.put({ id, value, at: Date.now() })

export async function exportBackup(): Promise<Blob> {
  const data = {
    app: 'medisyn', version: 1, exported: new Date().toISOString(),
    attempts: await db.attempts.toArray(), cards: await db.cards.toArray(), notes: await db.notes.toArray(),
    flags: await db.flags.toArray(), settings: await db.settings.toArray(), external: await db.external.toArray(), ink: await db.ink.toArray(),
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

// Merge restore: never deletes newer local work.
export async function importBackup(file: File): Promise<string> {
  const d = JSON.parse(await file.text())
  if (d.app !== 'medisyn') throw new Error('Not a Medi Syn backup file')
  await db.transaction('rw', [db.attempts, db.cards, db.notes, db.flags, db.settings, db.external, db.ink], async () => {
    const existing = new Set((await db.attempts.toArray()).map(a => `${a.at}|${a.ref}`))
    for (const a of d.attempts || []) { if (!existing.has(`${a.at}|${a.ref}`)) { delete a.id; await db.attempts.add(a) } }
    for (const c of d.cards || []) { const cur = await db.cards.get(c.id); if (!cur || cur.due < c.due) await db.cards.put(c) }
    for (const n of d.notes || []) { const cur = await db.notes.get(n.id); if (!cur || cur.updated < n.updated) await db.notes.put(n) }
    for (const f of d.flags || []) { const cur = await db.flags.get(f.id); if (!cur || cur.at < f.at) await db.flags.put(f) }
    for (const s of d.settings || []) await db.settings.put(s)
    for (const e of d.external || []) { delete e.id; await db.external.add(e) }
    const inkKeys = new Set((await db.ink.toArray()).map(s => `${s.page}|${s.at}`))
    for (const s of d.ink || []) { if (!inkKeys.has(`${s.page}|${s.at}`)) { delete s.id; await db.ink.add(s) } }
  })
  return `Restored ${(d.attempts || []).length} attempts and ${(d.cards || []).length} cards`
}
