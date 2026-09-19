import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'

/**
 * The town: suppliers, the appliance shop and the library.
 *
 * Buying is a catalogue rather than a conversation, and every proprietor's
 * board is fixed. Standing on the customer's side of someone else's counter,
 * looking at a price you cannot argue with, is the experience that makes your
 * own sign board legible to you.
 */
export function Town({
  engine,
  onChange,
  onGoToCounter,
}: {
  engine: Engine
  onChange: () => void
  onGoToCounter: () => void
}) {
  const w = engine.world
  const [openShop, setOpenShop] = useState<string | null>(null)
  const [order, setOrder] = useState<Record<string, number>>({})
  const [note, setNote] = useState<string | null>(null)

  const suppliers = Object.values(w.suppliers)
  const waiting = engine.currentCustomer

  // You cannot walk out of your own shop with someone stood at the counter.
  // The engine refuses it; saying so plainly is kinder than a bare error.
  if (waiting) {
    return (
      <div className="town">
        <section className="panel waiting-notice">
          <h2>You cannot leave just now</h2>
          <p>
            <strong>{waiting.name}</strong> is stood at your counter waiting to be
            served. Deal with them first, and then the street will still be there.
          </p>
          <button className="btn btn-primary" onClick={onGoToCounter}>
            Go to the counter
          </button>
        </section>
      </div>
    )
  }

  if (!openShop) {
    return (
      <div className="town">
        <p className="hint">
          Every trip out is an hour the bell may ring to an empty counter.
        </p>
        <div className="town-map">
          {suppliers.map((s) => (
            <button key={s.id} className="shopfront" onClick={() => setOpenShop(s.id)}>
              <span className="shopfront-sign">{s.name}</span>
              <span className="shopfront-blurb">{s.blurb}</span>
              <span className="shopfront-walk">
                {(s.travelHours * 2).toFixed(1)}h there and back
              </span>
            </button>
          ))}
          {Object.keys(w.books).length > 0 && (
            <button className="shopfront shopfront-library" onClick={() => setOpenShop('library')}>
              <span className="shopfront-sign">The Town Library</span>
              <span className="shopfront-blurb">
                Quiet, dusty, and the only place to learn a new trade.
              </span>
            </button>
          )}
        </div>
      </div>
    )
  }

  if (openShop === 'library') {
    return (
      <div className="town">
        <button className="btn btn-small" onClick={() => setOpenShop(null)}>
          &larr; Back to the street
        </button>
        <section className="panel counter-view">
          <h2>The Town Library</h2>
          <ul className="catalogue">
            {Object.values(w.books).map((b) => {
              const read = engine.state.readBooks.includes(b.id)
              return (
                <li key={b.id}>
                  <span className="cat-name">{b.title}</span>
                  <span className="cat-price">
                    {b.hours}h{b.fee ? ` · ${format(b.fee)}` : ''}
                  </span>
                  <button
                    className="btn btn-small"
                    disabled={read}
                    onClick={() => {
                      const res = engine.readBook(b.id)
                      setNote(res.ok ? `You copy out what you need.` : res.reason)
                      onChange()
                    }}
                  >
                    {read ? 'Read' : 'Read it'}
                  </button>
                </li>
              )
            })}
          </ul>
          {note && <p className="counter-reply">{note}</p>}
        </section>
      </div>
    )
  }

  const shop = w.suppliers[openShop]
  const goods = Object.values(w.items).filter((i) => i.supplier === openShop)

  return (
    <div className="town">
      <button className="btn btn-small" onClick={() => setOpenShop(null)}>
        &larr; Back to the street
      </button>
      <section className="panel counter-view">
        <h2>{shop?.name}</h2>
        <p className="hint">{shop?.blurb}</p>
        <ul className="catalogue">
          {goods.map((g) => {
            const price =
              g.kind === 'equipment'
                ? Math.round((g.listPrice ?? 0) * engine.cfg.economy.equipmentPriceMul)
                : (g.listPrice ?? 0)
            return (
              <li key={g.id}>
                <span className="cat-name">
                  {g.name}
                  <em className="cat-unit">per {g.unit}</em>
                </span>
                <span className="cat-price">{format(price)}</span>
                {g.kind === 'equipment' ? (
                  <button
                    className="btn btn-small"
                    disabled={price > engine.state.cash}
                    onClick={() => {
                      const res = engine.buyEquipment(g.id)
                      setNote(res.ok ? `Bought the ${g.name}.` : res.reason)
                      onChange()
                    }}
                  >
                    Buy
                  </button>
                ) : (
                  <input
                    className="qty-input"
                    type="number"
                    min={0}
                    value={order[g.id] ?? 0}
                    onChange={(e) =>
                      setOrder({ ...order, [g.id]: Math.max(0, Number(e.target.value)) })
                    }
                  />
                )}
              </li>
            )
          })}
        </ul>

        {goods.some((g) => g.kind !== 'equipment') && (
          <div className="basket">
            <span>
              Basket:{' '}
              {format(
                goods.reduce((n, g) => n + (g.listPrice ?? 0) * (order[g.id] ?? 0), 0),
              )}
            </span>
            <button
              className="btn btn-primary"
              onClick={() => {
                const lines = Object.entries(order)
                  .filter(([, q]) => q > 0)
                  .map(([item, qty]) => ({ item, qty }))
                if (lines.length === 0) return
                const res = engine.buySupplies(openShop, lines)
                setNote(res.ok ? 'Loaded up and walked back.' : res.reason)
                if (res.ok) setOrder({})
                onChange()
              }}
            >
              Buy and walk back
            </button>
          </div>
        )}
        {note && <p className="counter-reply">{note}</p>}
      </section>
    </div>
  )
}
