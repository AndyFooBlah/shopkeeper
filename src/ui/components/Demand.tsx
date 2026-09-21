import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { qtyOf } from '../../sim/inventory'

/**
 * What the town has been asking for.
 *
 * The one thing a shopkeeper learns by standing behind a counter, and until
 * now the game gave no way to learn it: most trade is wordless, so four
 * callers in five went past as a line in a scrolling feed. A scripted
 * beginner blind to the day's demand won a month 0% of the time on Easy; one
 * who could see it, 56%.
 *
 * It reports observation, never the hidden price band: who came, what they
 * asked after, and what happened. Whether your price is fair is still for you
 * to work out.
 */
export function Demand({ engine, compact = false }: { engine: Engine; compact?: boolean }) {
  const [window, setWindow] = useState(7)
  const rows = engine.demandSeen(window)
  const shown = compact ? rows.slice(0, 5) : rows

  if (rows.length === 0) {
    return (
      <section className="panel">
        <h2>What people ask for</h2>
        <p className="empty">Nobody has been in yet. Open up and see who calls.</p>
      </section>
    )
  }

  const busiest = rows[0]!.asked

  return (
    <section className="panel demand">
      <div className="demand-head">
        <h2>What people ask for</h2>
        {!compact && (
          <span className="demand-window">
            {[3, 7, 20].map((d) => (
              <button
                key={d}
                className={`chip ${window === d ? 'chip-on' : ''}`}
                onClick={() => setWindow(d)}
              >
                {d === 20 ? 'all month' : `${d} days`}
              </button>
            ))}
          </span>
        )}
      </div>

      <table className="demand-table">
        <thead>
          <tr>
            <th>Goods</th>
            <th className="num">Asked for</th>
            <th className="num">Sold</th>
            <th className="num" title="looked at your price and walked">Too dear</th>
            <th className="num" title="you had none, or none to spare, or no price on them">
              Missed
            </th>
            <th className="num">Have</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const def = engine.world.items[r.item]
            const missed = r.missedNoStock + r.missedNoPrice
            return (
              <tr key={r.item}>
                <td>
                  {def?.name ?? r.item}
                  <span className="demand-bar" style={{ width: `${(r.asked / busiest) * 100}%` }} />
                </td>
                <td className="num">{r.asked}</td>
                <td className="num profit">{r.sold || '—'}</td>
                <td className={`num ${r.walkedTooDear > 0 ? 'spent' : ''}`}>
                  {r.walkedTooDear || '—'}
                </td>
                <td className={`num ${missed > 0 ? 'spent' : ''}`}>
                  {missed || '—'}
                  {r.missedNoPrice > 0 && (
                    <em className="demand-why" title="you had these but no price was chalked up">
                      {' '}
                      ({r.missedNoPrice} unpriced)
                    </em>
                  )}
                </td>
                <td className="num muted">{qtyOf(engine.state, r.item) || '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {!compact && (
        <p className="hint">
          What they asked for, and what became of it. <strong>Too dear</strong> is
          people who read your price and walked: a few is the cost of doing
          business, a column of them means come down.
        </p>
      )}
    </section>
  )
}
