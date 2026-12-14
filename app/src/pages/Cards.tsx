import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CardRow } from '../lib/db'
import { Rating, intervalLabel, review } from '../lib/srs'
import type { Grade } from 'ts-fsrs'
import { Mascot, type Pose } from '../components/Mascot'
import { Back } from '../components/ui'

type Deck = 'all' | 'topic' | 'miss' | 'viva'
const DECKS: [Deck, string][] = [['all', 'All'], ['topic', 'Topic cards'], ['miss', 'From misses'], ['viva', 'Viva answers']]
const G: [Grade, string, string][] = [[Rating.Again, 'Again', 'g1'], [Rating.Hard, 'Hard', 'g2'], [Rating.Good, 'Good', 'g3'], [Rating.Easy, 'Easy', 'g4']]

/** ts-fsrs state enum: 0 New, 1 Learning, 2 Review, 3 Relearning. -1 if unreadable. */
function stateOf(c: CardRow): number {
  try { return (JSON.parse(c.state) as { state: number }).state } catch { return -1 }
}

export default function Cards() {
  const all: CardRow[] = useLiveQuery(() => db.cards.toArray(), []) ?? []
  const [deck, setDeck] = useState<Deck>('all')
  const [flip, setFlip] = useState(false)
  const [feedback, setFeedback] = useState<Pose | null>(null)

  const now = Date.now()
  const filtered = all.filter(x => deck === 'all' || x.source === deck)
  const dueList = filtered.filter(x => !x.suspended && x.due <= now).sort((a, b) => a.due - b.due)
  const c: CardRow | undefined = dueList[0]
  const stats: [string, number][] = [
    ['Due now', dueList.length],
    ['New', filtered.filter(x => stateOf(x) === 0).length],
    ['Learning', filtered.filter(x => stateOf(x) === 1 || stateOf(x) === 3).length],
    ['Total', filtered.length],
  ]

  useEffect(() => {
    if (!feedback) return
    const t = window.setTimeout(() => setFeedback(null), 1200)
    return () => window.clearTimeout(t)
  }, [feedback])

  async function grade(g: Grade) {
    if (!c) return
    setFeedback(g === Rating.Again ? 'quiz_wrong' : g === Rating.Hard ? null : 'quiz_correct')
    setFlip(false)
    await review(c, g)
  }

  return (
    <div className="page">
      <Back to="/practice" label="Practice" />
      <div className="head"><div><div className="kicker">Practice · Medi Syn cards (FSRS)</div><h1 className="title">CARDS</h1></div><span className="small muted">{dueList.length} due · {filtered.length} total</span></div>

      <div className="chips" role="group" aria-label="Deck filter">
        {DECKS.map(([id, label]) => <button key={id} className={`chip${deck === id ? ' on' : ''}`} aria-pressed={deck === id}
          onClick={() => { setDeck(id); setFlip(false) }}>{label}</button>)}
      </div>

      <div className="grid2">
        {stats.map(([label, value]) => <div className="card tight" key={label}><div className="stat">{value}</div><div className="small muted">{label}</div></div>)}
      </div>

      {c ? <>
        {feedback && <Mascot pose={feedback} h={90} className="pop" />}
        <button className="card flash" onClick={() => setFlip(true)} style={{ cursor: 'pointer' }} aria-label="Show answer">
          <span className="kicker">{c.source === 'miss' ? 'From a miss' : c.source === 'viva' ? 'Spoken answer' : 'Topic card'}</span>
          <span className="front">{c.front}</span>
          {flip ? <span className="flipback" style={{ whiteSpace: 'pre-wrap' }}>{c.back}</span> : <span className="small muted">Tap to show the answer</span>}
        </button>
        {flip && <div className="grades">{G.map(([g, label, cls]) => <button key={label} className={cls} onClick={() => grade(g)}>{label}<small>{intervalLabel(c, g)}</small></button>)}</div>}
      </> : filtered.length === 0 ? (
        <div className="empty-m">
          <Mascot pose="empty" h={140} />
          <p className="small muted">{all.length ? 'No cards in this deck yet. Try All, or add cards from a topic.' : 'No cards yet. Open a topic → Cards → Add, or miss a question and it becomes a card.'}</p>
        </div>
      ) : (
        <div className="empty-m">
          <Mascot pose="achievement" h={160} />
          <p className="small muted">All caught up. Come back later.</p>
        </div>
      )}

      <details className="card box">
        <summary>Browse {filtered.length === 1 ? '1 card' : `${filtered.length} cards`}</summary>
        <ul>
          {[...filtered].sort((a, b) => a.due - b.due).slice(0, 100).map(x => (
            <li key={x.id}>
              <span>{x.front}</span>{' '}
              <span className="small muted">due {new Date(x.due).toLocaleDateString()}{x.suspended ? ' · suspended' : ''}</span>{' '}
              <button className="btn ghost sm" onClick={() => void db.cards.update(x.id, { suspended: !x.suspended })}>{x.suspended ? 'Unsuspend' : 'Suspend'}</button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
