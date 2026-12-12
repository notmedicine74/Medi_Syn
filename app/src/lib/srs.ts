import { fsrs, createEmptyCard, Rating, type Card, type Grade } from 'ts-fsrs'
import { db, type CardRow } from './db'

const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: true })
export { Rating }

export async function addCard(c: Omit<CardRow, 'due' | 'state' | 'created'>) {
  if (await db.cards.get(c.id)) return
  const empty = createEmptyCard(new Date())
  await db.cards.put({ ...c, due: empty.due.getTime(), state: JSON.stringify(empty), created: Date.now() })
}

export async function review(row: CardRow, grade: Grade) {
  const card: Card = JSON.parse(row.state, (k, v) => (k === 'due' || k === 'last_review') && v ? new Date(v) : v)
  const { card: next } = scheduler.next(card, new Date(), grade)
  await db.cards.put({ ...row, due: next.due.getTime(), state: JSON.stringify(next) })
  return next
}

export function intervalLabel(row: CardRow, grade: Grade): string {
  const card: Card = JSON.parse(row.state, (k, v) => (k === 'due' || k === 'last_review') && v ? new Date(v) : v)
  const ms = scheduler.next(card, new Date(), grade).card.due.getTime() - Date.now()
  const m = ms / 60000
  if (m < 60) return `${Math.max(1, Math.round(m))}m`
  if (m < 1440) return `${Math.round(m / 60)}h`
  const d = m / 1440
  return d < 30 ? `${Math.round(d)}d` : `${Math.round(d / 30)}mo`
}

export const dueCount = () => db.cards.where('due').belowOrEqual(Date.now()).filter(c => !c.suspended).count()
