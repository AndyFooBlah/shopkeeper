import { useState } from 'react'
import { monthGrid } from '../../sim/calendar'
import { MONTHLY_RENT } from '../../sim/config'
import { format } from '../../sim/money'

const COLS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * The wall calendar.
 *
 * Ruled as a paper calendar is: seven columns from Sunday, days already traded
 * struck through, today ringed, rent days in red. The shop trades Monday to
 * Friday, so the weekends are simply blank -- which is also the clearest way
 * to show a child that "day 12" is a real date with a real week around it.
 */
export function Calendar({ day, compact = false }: { day: number; compact?: boolean }) {
  const [offset, setOffset] = useState(0)
  const grid = monthGrid(Math.max(1, day), offset)

  return (
    <section className={`panel calendar ${compact ? 'calendar-compact' : ''}`}>
      <div className="calendar-head">
        <button className="btn btn-small" onClick={() => setOffset((o) => o - 1)} aria-label="Previous month">
          &larr;
        </button>
        <h2>{grid.label}</h2>
        <button className="btn btn-small" onClick={() => setOffset((o) => o + 1)} aria-label="Next month">
          &rarr;
        </button>
      </div>

      <table className="calendar-grid">
        <thead>
          <tr>
            {COLS.map((c, i) => (
              <th key={i} scope="col">
                <span className="col-long">{c}</span>
                <span className="col-short">{c[0]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: Math.ceil(grid.cells.length / 7) }, (_, week) => (
            <tr key={week}>
              {grid.cells.slice(week * 7, week * 7 + 7).map((cell, i) => {
                if (cell.date === null) return <td key={i} className="cal-pad" />
                const classes = [
                  'cal-day',
                  cell.closed ? 'cal-closed' : '',
                  cell.past ? 'cal-past' : '',
                  cell.today ? 'cal-today' : '',
                  cell.rentDue ? 'cal-rent' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <td key={i} className={classes}>
                    <span className="cal-date">{cell.date}</span>
                    {cell.rentDue && <span className="cal-mark">rent</span>}
                    {cell.closed && <span className="cal-note">shut</span>}
                    {cell.past && <span className="cal-cross" aria-hidden="true" />}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="calendar-key">
        <span className="key-swatch cal-rent-key" /> rent due, {format(MONTHLY_RENT)}
        <span className="key-swatch cal-closed-key" /> shut
      </p>
      {offset !== 0 && (
        <button className="btn btn-small" onClick={() => setOffset(0)}>
          Back to this month
        </button>
      )}
    </section>
  )
}
