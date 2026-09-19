import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format, parsePrice } from '../../sim/money'
import { displayCost, fairBand, judgePrice } from '../../sim/economy'
import { qtyOf } from '../../sim/inventory'

/**
 * The window sign board.
 *
 * Posted prices bind: the shopkeeper may discount at the counter but never
 * charge above the board. Chalking it costs no time and it holds far more
 * than anyone needs, so the decision is what to charge, not what to fit.
 */
export function SignBoard({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const st = engine.state
  const [draft, setDraft] = useState<Record<string, string>>({})

  const stocked = Object.keys(st.inventory).filter((i) => qtyOf(st, i) > 0)
  const posted = Object.keys(st.signBoard)
  const items = [...new Set([...stocked, ...posted])].sort((a, b) =>
    (engine.world.items[a]?.name ?? a).localeCompare(engine.world.items[b]?.name ?? b),
  )

  if (items.length === 0) {
    return (
      <section className="panel signboard">
        <h2>Sign board</h2>
        <p className="empty">Nothing to sell yet. The window is bare.</p>
      </section>
    )
  }

  return (
    <section className="panel signboard">
      <h2>Sign board</h2>
      <p className="hint">
        What you chalk here is what you charge. You may come down at the counter,
        never up.
      </p>
      <table className="board">
        <thead>
          <tr>
            <th>Goods</th>
            <th className="num">Have</th>
            <th className="num">Cost</th>
            <th className="num">Your price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((id) => {
            const def = engine.world.items[id]
            const have = qtyOf(st, id)
            const cost = displayCost(st, engine.world, id, 1)
            const price = st.signBoard[id]
            const verdict = cost !== null && price !== undefined
              ? judgePrice(price, fairBand(cost, engine.cfg))
              : null
            return (
              <tr key={id} className={have === 0 ? 'row-out' : undefined}>
                <td>{def?.name ?? id}</td>
                <td className="num">{have || '—'}</td>
                <td className="num cost">{cost === null ? '—' : format(cost)}</td>
                <td className="num">
                  <input
                    className={`price-input ${verdict ? `v-${verdict}` : ''}`}
                    value={draft[id] ?? (price === undefined ? '' : format(price))}
                    placeholder="—"
                    onChange={(e) => setDraft({ ...draft, [id]: e.target.value })}
                    onBlur={(e) => {
                      const parsed = parsePrice(e.target.value)
                      if (parsed !== null) engine.postPrice(id, parsed)
                      else if (e.target.value.trim() === '' && price !== undefined) {
                        engine.removePrice(id)
                      }
                      setDraft({ ...draft, [id]: '' })
                      onChange()
                    }}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
