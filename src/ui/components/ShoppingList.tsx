import { useMemo, useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { describeQty } from '../../sim/naming'
import { planToMake, planTotals, type MakePlan } from '../../sim/planner'
import { CANDLELIGHT_SPEED_MUL } from '../../sim/config'
import type { ItemId, SupplierId } from '../../sim/types'

/**
 * "I want to make five pies — what must I buy?"
 *
 * Arithmetic a shopkeeper does on the back of an envelope, and not one of the
 * decisions the game is about. Doing it in your head across four ingredients,
 * what is on the shelf and what is put by for an order is bookkeeping, not
 * judgement.
 *
 * It shows the hours as well as the money, because hours are what the shop
 * actually runs out of, and it hands the list straight to the right shop so
 * the trip can be made in one go.
 */
export function ShoppingList({
  engine,
  onTakeToShop,
}: {
  engine: Engine
  onTakeToShop: (supplier: SupplierId, lines: { item: ItemId; qty: number }[]) => void
}) {
  const st = engine.state
  const known = st.knownRecipes.map((id) => engine.world.recipes[id]).filter((r) => r !== undefined)
  const [recipeId, setRecipeId] = useState(known[0]?.id ?? '')
  const [wanted, setWanted] = useState('6')

  const qty = Math.max(0, Math.min(999, Number(wanted) || 0))
  const plan = useMemo(() => {
    if (!recipeId || qty <= 0) return null
    return planToMake(
      st,
      engine.world,
      engine.cfg,
      recipeId,
      qty,
      st.evening ? CANDLELIGHT_SPEED_MUL : 1,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, recipeId, qty, st.evening, JSON.stringify(st.inventory), JSON.stringify(st.reserved)])

  if (known.length === 0) {
    return (
      <section className="panel">
        <h2>What you would need</h2>
        <p className="empty">Learn a recipe at the library and this will work it out for you.</p>
      </section>
    )
  }

  const totals = plan ? planTotals(plan) : null
  const affordable = totals ? totals.cost <= st.cash : true
  const enoughTime = totals ? totals.hours <= engine.hoursLeft : true

  return (
    <section className="panel shopping-list">
      <h2>What you would need</h2>

      <div className="plan-controls">
        <label>
          <span>Make</span>
          <input
            className="qty-field"
            inputMode="numeric"
            value={wanted}
            onChange={(e) => setWanted(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
          />
        </label>
        <label className="plan-recipe">
          <span>of</span>
          <select value={recipeId} onChange={(e) => setRecipeId(e.target.value)}>
            {known.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!plan || !totals ? (
        <p className="empty">Say how many.</p>
      ) : (
        <>
          <p className="plan-summary">
            {plan.batches} batch{plan.batches === 1 ? '' : 'es'} makes{' '}
            {describeQty(engine.world.items[engine.world.recipes[plan.recipe]!.output.item]!, plan.yield)}
            {plan.yield > plan.wanted && <em> ({plan.yield - plan.wanted} over)</em>} ·{' '}
            <strong className={enoughTime ? '' : 'spent'}>{totals.hours.toFixed(1)} hours</strong>{' '}
            of the {engine.hoursLeft.toFixed(1)} you have{st.evening ? ' of candle' : ''}
          </p>

          <RequirementTable plan={plan} />
          {plan.alsoMake.map((sub) => (
            <div key={sub.recipe} className="plan-sub">
              <h3>and first, {sub.batches} of {sub.recipeName}</h3>
              <RequirementTable plan={sub} />
            </div>
          ))}

          {totals.missingEquipment.length > 0 && (
            <p className="counter-reply spent">
              You have no{' '}
              {totals.missingEquipment
                .map((e) => engine.world.items[e]?.name ?? e)
                .join(', nor any ')}
              .
            </p>
          )}

          {totals.bySupplier.length === 0 ? (
            <p className="plan-done">Everything is on the shelf already. Get to work.</p>
          ) : (
            <div className="plan-trips">
              <p className="hint">
                {totals.bySupplier.length} trip{totals.bySupplier.length === 1 ? '' : 's'} ·{' '}
                <strong className={affordable ? '' : 'spent'}>{format(totals.cost)}</strong>
                {!affordable && ' — more than is in the drawer'}
              </p>
              {totals.bySupplier.map((trip) => (
                <div key={trip.supplier} className="plan-trip">
                  <div className="plan-trip-head">
                    <strong>{engine.world.suppliers[trip.supplier]?.name ?? trip.supplier}</strong>
                    <span className="muted">
                      {format(trip.cost)} · {engine.travelHours(trip.supplier).toFixed(1)}h there and back
                    </span>
                    <button
                      className="btn btn-small"
                      onClick={() => onTakeToShop(trip.supplier, trip.lines)}
                    >
                      Take this list
                    </button>
                  </div>
                  <p className="plan-trip-lines">
                    {trip.lines
                      .map((l) => {
                        const def = engine.world.items[l.item]
                        return def ? describeQty(def, l.qty) : `${l.qty} ${l.item}`
                      })
                      .join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function RequirementTable({ plan }: { plan: MakePlan }) {
  return (
    <table className="stock plan-table">
      <thead>
        <tr>
          <th>Needs</th>
          <th className="num">For {plan.batches}</th>
          <th className="num">Have</th>
          <th className="num">Short</th>
          <th className="num">Cost</th>
        </tr>
      </thead>
      <tbody>
        {plan.requirements.map((r) => (
          <tr key={r.item} className={r.short === 0 ? 'req-ok' : undefined}>
            <td>{r.name}</td>
            <td className="num">{r.need}</td>
            <td className="num">{r.have || '—'}</td>
            <td className={`num ${r.short > 0 ? 'spent' : ''}`}>{r.short || '—'}</td>
            <td className="num cost">
              {r.mustBeMade ? 'must be made' : r.short > 0 ? format(r.cost) : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
