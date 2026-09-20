import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { describeQty } from '../../sim/naming'
import { play } from '../sound'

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
  const soon = engine.ordersPending().filter((o) => o.dueDay <= engine.state.day + 2)
  if (due.length === 0 && soon.length === 0) return null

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
                {late && <em className="late-flag"> (owed since day {o.dueDay})</em>}
              </span>
              <span className="muted">{ready ? `${have} on the shelf` : `only ${have} made`}</span>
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
                {item ? describeQty(item, o.qty) : `${o.qty} ${o.item}`} by day {o.dueDay}
              </span>
              <span className="muted">{engine.stockOf(o.item)} ready</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
