import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format, parsePrice } from '../../sim/money'
import { displayCost, fairBand, judgePrice } from '../../sim/economy'
import { availableQty, qtyOf, reservedOf } from '../../sim/inventory'
import { play } from '../sound'

/**
 * The window sign board.
 *
 * Posted prices bind: the shopkeeper may discount at the counter but never
 * charge above the board. Chalking it costs no time and it holds far more
 * than anyone needs, so the decision is what to charge, not what to fit.
 */
export function SignBoard({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const st = engine.state
  /**
   * What is being typed, per item, while it is being typed.
   *
   * A key present here means "the player is editing this one"; absent means
   * "show the posted price". It used to be emptied to '' on blur instead of
   * being removed, and since '' is not nullish the field then rendered blank
   * over a perfectly good posted price -- which looked exactly like the price
   * had failed to save.
   */
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [rejected, setRejected] = useState<string | null>(null)

  const clearDraft = (id: string) =>
    setDraft((d) => {
      const next = { ...d }
      delete next[id]
      return next
    })

  const commit = (id: string, raw: string) => {
    const text = raw.trim()
    if (text === '') {
      if (st.signBoard[id] !== undefined) {
        engine.removePrice(id)
        play('chalk')
      }
      clearDraft(id)
      setRejected(null)
      onChange()
      return
    }
    const parsed = parsePrice(text)
    if (parsed === null) {
      setRejected(id)
      return // keep what they typed so they can correct it
    }
    engine.postPrice(id, parsed)
    play('chalk')
    clearDraft(id)
    setRejected(null)
    onChange()
  }

  /**
   * How the town took to each price today.
   *
   * Not the fair band, which stays hidden, but the evidence of it. Playtesting
   * found there was no legible way to tell the town thought a price too high;
   * a count of who looked and walked is the observation a shopkeeper is meant
   * to be making.
   */
  const resistance = engine.priceResistance()

  /** Goods on the shelf that nobody can buy, because nothing is chalked up. */
  const unpriced = Object.keys(st.inventory).filter(
    (i) => availableQty(st, i) > 0 && st.signBoard[i] === undefined,
  )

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
        What you chalk here is what you charge. Type a price and press Enter.
        You may come down at the counter, never up.
      </p>
      {unpriced.length > 0 && (
        <p className="counter-reply unpriced-warning">
          Nobody can buy what has no price on it.{' '}
          {unpriced.length === 1
            ? `Your ${engine.world.items[unpriced[0]!]?.name ?? unpriced[0]} has none.`
            : `${unpriced.length} of these have none.`}
        </p>
      )}
      <table className="board">
        <thead>
          <tr>
            <th>Goods</th>
            <th className="num">Have</th>
            <th className="num">Costs you</th>
            <th className="num">Your price</th>
            <th className="num">Today</th>
          </tr>
        </thead>
        <tbody>
          {items.map((id) => {
            const def = engine.world.items[id]
            const have = availableQty(st, id)
            const cost = displayCost(st, engine.world, id, 1)
            const price = st.signBoard[id]
            const editing = draft[id] !== undefined
            const verdict =
              cost !== null && price !== undefined
                ? judgePrice(price, fairBand(cost, engine.cfg))
                : null
            return (
              <tr
                key={id}
                className={
                  have === 0 ? 'row-out' : price === undefined ? 'row-unpriced' : undefined
                }
              >
                <td>{def?.name ?? id}</td>
                <td className="num">
                  {have || '—'}
                  {reservedOf(st, id) > 0 && (
                    <em className="put-by" title="put by for an order">
                      {' '}
                      ({reservedOf(st, id)} by)
                    </em>
                  )}
                </td>
                <td className="num cost">{cost === null ? '—' : format(cost)}</td>
                <td className="num">
                  <input
                    className={`price-input ${rejected === id ? 'v-bad' : verdict ? `v-${verdict}` : ''}`}
                    inputMode="decimal"
                    aria-label={`Price for ${def?.name ?? id}`}
                    value={editing ? draft[id]! : price === undefined ? '' : format(price)}
                    placeholder={cost === null ? '—' : format(Math.round(cost * 1.45))}
                    onChange={(e) => {
                      setDraft({ ...draft, [id]: e.target.value })
                      setRejected(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commit(id, (e.target as HTMLInputElement).value)
                        ;(e.target as HTMLInputElement).blur()
                      }
                      if (e.key === 'Escape') {
                        clearDraft(id)
                        setRejected(null)
                      }
                    }}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) => commit(id, e.target.value)}
                  />
                </td>
                <td className="num trade-today">
                  {(() => {
                    const r = resistance[id]
                    if (!r || (r.sold === 0 && r.turnedAway === 0)) return '\u2014'
                    return (
                      <>
                        {r.sold > 0 && <span className="sold-count">{r.sold} sold</span>}
                        {r.turnedAway > 0 && (
                          <span className="walked-count" title="looked at the price and left">
                            {r.sold > 0 ? ' · ' : ''}
                            {r.turnedAway} walked
                          </span>
                        )}
                      </>
                    )
                  })()}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {Object.values(resistance).some((r) => r.turnedAway >= 2) && (
        <p className="counter-reply">
          Some of the town looked at your prices today and thought better of it.
          A price much above what a thing costs you will do that.
        </p>
      )}
      {rejected && (
        <p className="counter-reply">
          That is not a price I can read. Try something like <strong>25c</strong>,{' '}
          <strong>$1.50</strong> or just <strong>25</strong>.
        </p>
      )}
    </section>
  )
}
