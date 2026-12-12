import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CardRow } from '../lib/db'
import { Rating, intervalLabel, review } from '../lib/srs'
import type { Grade } from 'ts-fsrs'

export default function Cards() {
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(Date.now()).filter(c => !c.suspended).sortBy('due'), []) || []
  const total = useLiveQuery(() => db.cards.count(), []) ?? 0
  const [flip, setFlip] = useState(false)
  const c: CardRow | undefined = due[0]

  async function grade(g: Grade) { if (!c) return; setFlip(false); await review(c, g) }
  const G: [Grade, string, string][] = [[Rating.Again, 'Again', 'g1'], [Rating.Hard, 'Hard', 'g2'], [Rating.Good, 'Good', 'g3'], [Rating.Easy, 'Easy', 'g4']]

  return (
    <div className="page">
      <div className="head"><div><div className="kicker">Anki mode · FSRS</div><h1 className="title">CARDS</h1></div><span className="small muted">{due.length} due · {total} total</span></div>
      {!c ? <div className="card empty">{total ? 'Nothing due. Come back later, or add cards from a topic.' : 'No cards yet. Open a topic → Cards → Add, or miss a question and it becomes a card.'}</div> : <>
        <button className="card flash" onClick={() => setFlip(true)} style={{ cursor: 'pointer' }} aria-label="Show answer">
          <span className="kicker">{c.source === 'miss' ? 'From a miss' : c.source === 'viva' ? 'Spoken answer' : 'Topic card'}</span>
          <span className="front">{c.front}</span>
          {flip ? <span className="back" style={{ whiteSpace: 'pre-wrap' }}>{c.back}</span> : <span className="small muted">Tap to show the answer</span>}
        </button>
        {flip && <div className="grades">{G.map(([g, label, cls]) => <button key={label} className={cls} onClick={() => grade(g)}>{label}<small>{intervalLabel(c, g)}</small></button>)}</div>}
      </>}
    </div>
  )
}
