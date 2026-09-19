import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { monthSummaries, netWorth } from '../../sim/score'
import { DAYS_PER_MONTH, STARTING_CASH } from '../../sim/config'

type Tab = 'ledger' | 'recipes' | 'orders'

/**
 * The journals. All written by the shop, none by the player.
 *
 * The ledger summarises each day rather than printing a line per sale: a
 * well-run month is six hundred transactions, and no child is reading that.
 * What matters is that every sale carries what the goods cost beside what
 * they fetched.
 */
export function Journals({ engine }: { engine: Engine }) {
  const [tab, setTab] = useState<Tab>('ledger')
  const st = engine.state
  const w = engine.world

  return (
    <div className="journals">
      <nav className="subnav">
        {(['ledger', 'recipes', 'orders'] as Tab[]).map((t) => (
          <button
            key={t}
            className={`subnav-btn ${tab === t ? 'on' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'ledger' ? 'Accounts' : t === 'recipes' ? 'Recipe journal' : 'Order book'}
          </button>
        ))}
      </nav>

      {tab === 'ledger' && <Ledger engine={engine} />}

      {tab === 'recipes' && (
        <section className="panel">
          <h2>Recipe journal</h2>
          {st.knownRecipes.length === 0 && <p className="empty">Nothing copied out yet.</p>}
          <ul className="recipes">
            {st.knownRecipes.map((id) => {
              const r = w.recipes[id]
              if (!r) return null
              return (
                <li key={id}>
                  <div className="recipe-head">
                    <strong>{r.name}</strong>
                    <span className="recipe-meta">
                      makes {r.output.qty} {w.items[r.output.item]?.plural ?? ''} in {r.hours}h
                    </span>
                  </div>
                  <div className="recipe-needs">
                    {r.inputs.map((i) => (
                      <span key={i.item} className="need">
                        {i.qty} {w.items[i.item]?.name}
                      </span>
                    ))}
                    {r.equipment.map((e) => (
                      <span key={e} className="need kit">
                        {w.items[e]?.name}
                      </span>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {tab === 'orders' && (
        <section className="panel">
          <h2>Order book</h2>
          {st.orders.length === 0 && <p className="empty">No orders promised.</p>}
          <ul className="orders">
            {st.orders.map((o) => (
              <li key={o.id} className={`order-${o.status}`}>
                {o.qty} {w.items[o.item]?.name} for{' '}
                {st.customers[o.customer]?.name ?? 'a customer'} &mdash; day {o.dueDay} at{' '}
                {format(o.unitPrice)} each ({o.status})
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Ledger({ engine }: { engine: Engine }) {
  const st = engine.state
  const nw = netWorth(st, engine.world)
  const months = monthSummaries(st, DAYS_PER_MONTH)

  // One row per day, because a good month is hundreds of sales.
  const byDay = new Map<number, { revenue: number; cogs: number; spent: number; sales: number }>()
  for (const e of st.ledger) {
    const row = byDay.get(e.day) ?? { revenue: 0, cogs: 0, spent: 0, sales: 0 }
    if (e.amount > 0) {
      row.revenue += e.amount
      if (e.kind === 'sale') row.sales += 1
    } else row.spent += -e.amount
    if (e.kind === 'sale') row.cogs += e.cogs ?? 0
    byDay.set(e.day, row)
  }

  return (
    <>
      <section className="panel worth">
        <h2>What the shop is worth</h2>
        <div className="worth-grid">
          <div><span className="worth-label">In the drawer</span><span>{format(nw.cash)}</span></div>
          <div><span className="worth-label">On the shelves</span><span>{format(nw.stock)}</span></div>
          <div><span className="worth-label">Equipment</span><span>{format(nw.equipment)}</span></div>
          <div className="worth-total">
            <span className="worth-label">Altogether</span>
            <span>{format(nw.total)}</span>
          </div>
        </div>
        <p className={`worth-verdict ${nw.total >= STARTING_CASH ? 'good' : 'bad'}`}>
          {nw.total >= STARTING_CASH
            ? `That is ${format(nw.total - STARTING_CASH)} more than was left to you.`
            : `That is ${format(STARTING_CASH - nw.total)} less than was left to you.`}
        </p>
      </section>

      <section className="panel">
        <h2>Accounts</h2>
        <table className="ledger">
          <thead>
            <tr>
              <th>Day</th>
              <th className="num">Sales</th>
              <th className="num">Took</th>
              <th className="num">Goods cost</th>
              <th className="num">Made</th>
              <th className="num">Spent</th>
            </tr>
          </thead>
          <tbody>
            {[...byDay.entries()].reverse().map(([day, r]) => (
              <tr key={day}>
                <td>{day}</td>
                <td className="num">{r.sales || '—'}</td>
                <td className="num">{r.revenue ? format(r.revenue) : '—'}</td>
                <td className="num cost">{r.cogs ? format(r.cogs) : '—'}</td>
                <td className="num profit">{r.revenue ? format(r.revenue - r.cogs) : '—'}</td>
                <td className="num spent">{r.spent ? format(r.spent) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {months.length > 0 && (
        <section className="panel">
          <h2>By the month</h2>
          <table className="ledger">
            <thead>
              <tr><th>Month</th><th className="num">Took</th><th className="num">Spent</th><th className="num">Rent</th><th className="num">Left over</th></tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <td>{m.month}</td>
                  <td className="num">{format(m.revenue)}</td>
                  <td className="num spent">{format(m.expenses)}</td>
                  <td className="num spent">{format(m.rent)}</td>
                  <td className={`num ${m.profit >= 0 ? 'profit' : 'spent'}`}>{format(m.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
