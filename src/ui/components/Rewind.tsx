import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { monthOf } from '../../sim/config'

/**
 * Going back.
 *
 * Any past day, not a save point, because the whole game is an event log and
 * a snapshot is taken at the close of every day. Rewinding is free and
 * instant: nothing is re-rolled and no conversation is re-run, since every
 * outcome already lives in the log.
 *
 * The count is shown rather than hidden. Going back is allowed, and the score
 * board says how often you did.
 */
export function Rewind({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const [confirming, setConfirming] = useState<number | null>(null)
  const points = engine.rewindPoints.filter((d) => d < engine.state.day)

  if (points.length === 0) {
    return (
      <section className="panel">
        <h2>Going back</h2>
        <p className="empty">
          Nothing to go back to yet. The shop keeps a record at the close of each day.
        </p>
      </section>
    )
  }

  return (
    <section className="panel">
      <h2>Going back</h2>
      <p className="hint">
        You may return to the close of any day and try it differently. Nothing is
        lost by it except the days after.
        {engine.rewindCount > 0 && ` You have gone back ${engine.rewindCount} time${engine.rewindCount === 1 ? '' : 's'} so far.`}
      </p>
      <div className="rewind-days">
        {points.map((day) => (
          <button
            key={day}
            className={`rewind-day ${confirming === day ? 'confirming' : ''}`}
            onClick={() => {
              if (confirming === day) {
                engine.rewindTo(day)
                setConfirming(null)
                onChange()
              } else {
                setConfirming(day)
              }
            }}
          >
            {confirming === day ? 'Really?' : `Day ${day}`}
            <span className="rewind-month">month {monthOf(day)}</span>
          </button>
        ))}
      </div>
      {confirming !== null && (
        <p className="counter-reply">
          Going back to the close of day {confirming} will undo everything after it.{' '}
          <button className="btn btn-small" onClick={() => setConfirming(null)}>
            Leave it
          </button>
        </p>
      )}
    </section>
  )
}
