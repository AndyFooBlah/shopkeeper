import { useEffect, useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { play } from '../sound'
import { WaitingNotice } from './WaitingNotice'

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
  handedList,
  onListTaken,
}: {
  engine: Engine
  onChange: () => void
  onGoToCounter: () => void
  /** A list worked out in the back room and carried to the counter. */
  handedList?: { supplier: string; lines: { item: string; qty: number }[] } | null
  onListTaken?: () => void
}) {
  const w = engine.world
  const [openShop, setOpenShop] = useState<string | null>(null)
  const [order, setOrder] = useState<Record<string, number>>({})
  const [note, setNote] = useState<string | null>(null)

  /**
   * Walk straight into the right shop with the basket already filled.
   *
   * The point of working out a list is not having to carry it in your head to
   * the other end of the street.
   */
  useEffect(() => {
    if (!handedList) return
    setOpenShop(handedList.supplier)
    setOrder(Object.fromEntries(handedList.lines.map((l) => [l.item, l.qty])))
    setNote('Your list, ready to buy.')
    onListTaken?.()
  }, [handedList, onListTaken])

  const suppliers = Object.values(w.suppliers)
  const waiting = engine.currentCustomer ?? engine.waitingCustomer()

  // You cannot walk out of your own shop with somebody stood at the counter.
  if (waiting) {
    return (
      <div className="town">
        <WaitingNotice engine={engine} onGoToCounter={onGoToCounter} />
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
            <button key={s.id} className="shopfront" onClick={() => { play('door'); setOpenShop(s.id) }}>
              <span className="shopfront-sign">{s.name}</span>
              <span className="shopfront-blurb">{s.blurb}</span>
              <span className="shopfront-walk">
                {(s.travelHours * 2).toFixed(1)}h there and back
              </span>
            </button>
          ))}
          {Object.keys(w.books).length > 0 && (
            <button className="shopfront shopfront-library" onClick={() => { play('door'); setOpenShop('library') }}>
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

  const shop = w.suppliers[openShop]!
  const goods = Object.values(w.items).filter((i) => i.supplier === openShop)
  const priceOf = (g: (typeof goods)[number]) =>
    g.kind === 'equipment'
      ? Math.round((g.listPrice ?? 0) * engine.cfg.economy.equipmentPriceMul)
      : (g.listPrice ?? 0)

  const cartLines = goods
    .map((g) => ({ g, qty: order[g.id] ?? 0 }))
    .filter((l) => l.qty > 0)
  const total = cartLines.reduce((n, l) => n + priceOf(l.g) * l.qty, 0)
  const affordable = total <= engine.state.cash
  const hours = engine.travelHours(openShop)
  const enoughDay = hours <= engine.hoursLeft
  const missed = engine.callersDuring(hours)

  const bump = (id: string, by: number, max = 999) =>
    setOrder((o) => ({ ...o, [id]: Math.max(0, Math.min(max, (o[id] ?? 0) + by)) }))

  return (
    <div className="town">
      <button className="btn btn-small" onClick={() => { setOpenShop(null); setOrder({}); setNote(null) }}>
        &larr; Back to the street
      </button>

      <div className="shop-visit">
        <section className="panel counter-view">
          <h2>{shop.name}</h2>
          <p className="hint">{shop.blurb}</p>
          <p className="hint">
            Their board does not move, whatever you say. {hours.toFixed(1)} hours there and back.
          </p>
          <ul className="catalogue">
            {goods.map((g) => {
              const price = priceOf(g)
              const owned = g.kind === 'equipment' && engine.state.equipment.some((e) => e.item === g.id)
              const inCart = order[g.id] ?? 0
              return (
                <li key={g.id} className={inCart > 0 ? 'in-cart' : undefined}>
                  <span className="cat-name">
                    {g.name}
                    <em className="cat-unit">
                      per {g.unit}
                      {owned && ' \u00b7 you have one'}
                    </em>
                  </span>
                  <span className="cat-price">{format(price)}</span>
                  <span className="qty-stepper">
                    <button
                      className="btn btn-small"
                      onClick={() => bump(g.id, -1)}
                      disabled={inCart === 0}
                      aria-label={`One fewer ${g.name}`}
                    >
                      &minus;
                    </button>
                    <input
                      className="qty-field"
                      inputMode="numeric"
                      aria-label={`How many ${g.plural ?? g.name}`}
                      /**
                       * Empty rather than 0 when there are none.
                       *
                       * A field showing a 0 that will not delete is baffling:
                       * typing 1 beside it gives 10 and a child has bought ten
                       * of something by accident. Blank means none, and the
                       * text is selected on focus so a typed digit replaces
                       * what is there instead of joining it.
                       */
                      value={inCart === 0 ? '' : String(inCart)}
                      placeholder="0"
                      onFocus={(ev) => ev.currentTarget.select()}
                      onChange={(ev) => {
                        const digits = ev.target.value.replace(/[^0-9]/g, '').slice(0, 3)
                        const max = g.kind === 'equipment' ? 1 : 999
                        setOrder((o) => ({
                          ...o,
                          [g.id]: digits === '' ? 0 : Math.min(max, Number(digits)),
                        }))
                      }}
                      onKeyDown={(ev) => {
                        if (ev.key === 'ArrowUp') {
                          ev.preventDefault()
                          bump(g.id, 1, g.kind === 'equipment' ? 1 : 999)
                        }
                        if (ev.key === 'ArrowDown') {
                          ev.preventDefault()
                          bump(g.id, -1)
                        }
                      }}
                    />
                    <button
                      className="btn btn-small"
                      onClick={() => bump(g.id, 1, g.kind === 'equipment' ? 1 : 999)}
                      aria-label={`One more ${g.name}`}
                    >
                      +
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className={`panel basket-panel ${cartLines.length > 0 ? 'basket-full' : ''}`}>
          <h2>Your basket</h2>
          {cartLines.length === 0 ? (
            <p className="empty">Nothing in it yet. Nothing is bought until you say so.</p>
          ) : (
            <>
              <table className="basket-lines">
                <tbody>
                  {cartLines.map(({ g, qty }) => (
                    <tr key={g.id}>
                      <td>
                        {qty} &times; {g.name}
                      </td>
                      <td className="num">{format(priceOf(g) * qty)}</td>
                      <td>
                        <button className="btn btn-small" onClick={() => setOrder((o) => ({ ...o, [g.id]: 0 }))} aria-label={`Take out the ${g.name}`}>
                          &times;
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr className="basket-total">
                    <td>Altogether</td>
                    <td className="num">{format(total)}</td>
                    <td />
                  </tr>
                  <tr>
                    <td className="muted">Left in the drawer after</td>
                    <td className={`num ${affordable ? '' : 'spent'}`}>
                      {format(engine.state.cash - total)}
                    </td>
                    <td />
                  </tr>
                </tbody>
              </table>

              {!affordable && (
                <p className="counter-reply spent">That comes to more than you have.</p>
              )}
              {!enoughDay && (
                <p className="counter-reply spent">
                  Not enough of the day left to walk there and back.
                </p>
              )}
              {enoughDay && missed.callers > 0 && (
                /**
                 * The walk is the expensive part.
                 *
                 * Hours are one half of it and the town screen always said so.
                 * The other half is the bell ringing to an empty counter, which
                 * it never did: a beginner walking to town every morning gives
                 * away a third of the month and never sees a number for it.
                 */
                <p className="counter-reply spent">
                  While you are out, <strong>{missed.callers}</strong>{' '}
                  {missed.callers === 1 ? 'person calls' : 'people call'} and find the
                  door shut
                  {missed.lost > 0 && (
                    <>
                      {' '}— <strong>{missed.lost}</strong> of them came for something
                      you have on the shelf at a price they can pay
                    </>
                  )}
                  . Fill the basket for several days while you are here.
                </p>
              )}
              {enoughDay && missed.callers === 0 && hours > engine.hoursLeft / 2 && (
                <p className="counter-reply">
                  This walk is {hours.toFixed(1)} of the {engine.hoursLeft.toFixed(1)} hours
                  you have left. Worth filling the basket while you are here.
                </p>
              )}

              <div className="basket-actions">
                <button
                  className="btn btn-primary"
                  disabled={!affordable || !enoughDay}
                  onClick={() => {
                    const supplies = cartLines.filter((l) => l.g.kind !== 'equipment').map((l) => ({ item: l.g.id, qty: l.qty }))
                    const kit = cartLines.filter((l) => l.g.kind === 'equipment').map((l) => l.g.id)
                    const res = engine.buyCart(openShop, supplies, kit)
                    if (res.ok) {
                      play('coins')
                      setNote(`Paid ${format(res.value.total)} and walked back.`)
                      setOrder({})
                    } else {
                      play('thud')
                      setNote(res.reason)
                    }
                    onChange()
                  }}
                >
                  Buy it and walk back
                </button>
                <button className="btn" onClick={() => setOrder({})}>
                  Change my mind
                </button>
              </div>
            </>
          )}
          {note && <p className="counter-reply">{note}</p>}
        </section>
      </div>
    </div>
  )
}
