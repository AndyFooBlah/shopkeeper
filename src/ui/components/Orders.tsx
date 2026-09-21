import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { describeQty } from '../../sim/naming'
import { formatDue } from '../../sim/calendar'
import { play } from '../sound'
import { availableQty } from '../../sim/inventory'

/**
 * Orders promised and coming due.
 *
 * Surfaced at the top of the shop the moment anything is owed, because
 * forgetting an order should be a business failure and not a memory test
 * (design.md 10). A customer who is let down remembers it for the rest of the
 * game, so this is the one journal that pushes rather than waits.
 */
export function OrdersDue({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const due = engine.ordersDue()
  const soon = engine.ordersPending()
  if (due.length === 0 && soon.length === 0) return null

  /** Put goods by so the next customer cannot buy the order out from under it. */
  const setAside = (id: string) => {
    const res = engine.setAsideForOrder(id)
    play(res.ok ? 'chalk' : 'thud')
    onChange()
  }

  return (
    <section className={`panel orders-due ${due.length > 0 ? 'orders-urgent' : ''}`}>
      <h2>{due.length > 0 ? 'Promised, and owed today' : 'Promised, coming due'}</h2>
      <ul className="orders">
        {due.map((o) => {
          const item = engine.world.items[o.item]
          const have = engine.stockOf(o.item)
          const ready = have >= o.qty
          const late = o.dueDay < engine.state.day
          return (
            <li key={o.id} className={late ? 'order-late' : undefined}>
              <span>
                <strong>{engine.state.customers[o.customer]?.name ?? 'A customer'}</strong>
                {' — '}
                {item ? describeQty(item, o.qty) : `${o.qty} ${o.item}`} at {format(o.unitPrice)} each
                {late && (
                  <em className="late-flag"> (owed since {formatDue(o.dueDay, engine.state.day)})</em>
                )}
              </span>
              <span className="muted">
                {ready ? `${have} on the shelf` : `only ${have} made`}
                {o.reserved > 0 && ` · ${o.reserved} put by`}
              </span>
              {o.reserved < o.qty && availableQty(engine.state, o.item) > 0 && (
                <button className="btn btn-small" onClick={() => setAside(o.id)}>
                  Put by
                </button>
              )}
              <button
                className="btn btn-small"
                disabled={!ready}
                onClick={() => {
                  engine.fulfilOrder(o.id)
                  play('coins')
                  onChange()
                }}
              >
                Hand it over
              </button>
            </li>
          )
        })}
        {soon.map((o) => {
          const item = engine.world.items[o.item]
          return (
            <li key={o.id} className="order-soon">
              <span>
                <strong>{engine.state.customers[o.customer]?.name ?? 'A customer'}</strong>
                {' — '}
                {item ? describeQty(item, o.qty) : `${o.qty} ${o.item}`} by{' '}
                {formatDue(o.dueDay, engine.state.day)}
              </span>
              <span className="muted">
                {o.reserved > 0 ? `${o.reserved} of ${o.qty} put by` : `${engine.stockOf(o.item)} on the shelf`}
              </span>
              {o.reserved < o.qty && availableQty(engine.state, o.item) > 0 && (
                <button className="btn btn-small" onClick={() => setAside(o.id)}>
                  Put by
                </button>
              )}
              {o.reserved > 0 && (
                <button
                  className="btn btn-small"
                  onClick={() => {
                    engine.releaseOrderStock(o.id)
                    onChange()
                  }}
                >
                  Put back
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
