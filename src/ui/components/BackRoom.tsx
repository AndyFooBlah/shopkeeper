import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { qtyOf } from '../../sim/inventory'
import { displayCost } from '../../sim/economy'
import { play } from '../sound'

/** Stock, equipment and the work of making things. */
export function BackRoom({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const st = engine.state
  const w = engine.world
  const raw = Object.keys(st.inventory).filter((i) => w.items[i]?.kind === 'raw')
  const made = Object.keys(st.inventory).filter((i) => w.items[i]?.kind === 'finished')

  const known = st.knownRecipes.map((id) => w.recipes[id]).filter((r) => r !== undefined)

  return (
    <div className="backroom">
      <section className="panel">
        <h2>Making</h2>
        {known.length === 0 && <p className="empty">You know no recipes yet.</p>}
        <ul className="recipes">
          {known.map((r) => {
            const missingKit = r.equipment.filter(
              (e) => !st.equipment.some((q) => q.item === e),
            )
            const short = r.inputs.filter((i) => qtyOf(st, i.item) < i.qty)
            const hours = r.hours * engine.cfg.time.productionSpeedMul
            const can = missingKit.length === 0 && short.length === 0 && hours <= engine.hoursLeft
            return (
              <li key={r.id} className={can ? '' : 'recipe-blocked'}>
                <div className="recipe-head">
                  <strong>{r.name}</strong>
                  <span className="recipe-meta">
                    makes {r.output.qty} · {hours.toFixed(1)}h
                  </span>
                  <button
                    className="btn btn-small"
                    disabled={!can}
                    onClick={() => {
                      const res = engine.produce(r.id, 1)
                      play(res.ok ? 'chalk' : 'thud')
                      onChange()
                    }}
                  >
                    Make
                  </button>
                </div>
                <div className="recipe-needs">
                  {r.inputs.map((i) => (
                    <span
                      key={i.item}
                      className={qtyOf(st, i.item) < i.qty ? 'need short' : 'need'}
                    >
                      {i.qty} {w.items[i.item]?.name ?? i.item}
                    </span>
                  ))}
                  {r.equipment.map((e) => (
                    <span
                      key={e}
                      className={missingKit.includes(e) ? 'need kit short' : 'need kit'}
                    >
                      {w.items[e]?.name ?? e}
                    </span>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="panel">
        <h2>Shelves</h2>
        <StockTable engine={engine} ids={made} label="Made and ready" />
        <StockTable engine={engine} ids={raw} label="Materials" />
      </section>

      <section className="panel">
        <h2>Equipment</h2>
        {st.equipment.length === 0 && <p className="empty">The back room is bare.</p>}
        <ul className="kit">
          {st.equipment.map((e, i) => (
            <li key={`${e.item}-${i}`}>
              <span>{w.items[e.item]?.name ?? e.item}</span>
              <span className="muted">paid {format(e.purchasePrice)}</span>
              <button
                className="btn btn-small"
                onClick={() => {
                  engine.sellEquipment(e.item)
                  play('coins')
                  onChange()
                }}
              >
                Sell back
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function StockTable({ engine, ids, label }: { engine: Engine; ids: string[]; label: string }) {
  if (ids.length === 0) return <p className="empty">{label}: nothing.</p>
  return (
    <>
      <h3>{label}</h3>
      <table className="stock">
        <tbody>
          {ids.map((id) => (
            <tr key={id}>
              <td>{engine.world.items[id]?.name ?? id}</td>
              <td className="num">{qtyOf(engine.state, id)}</td>
              <td className="num cost">
                {format(displayCost(engine.state, engine.world, id, 1) ?? 0)} each
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
