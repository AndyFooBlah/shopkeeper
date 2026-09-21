import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { qtyOf, reservedOf } from '../../sim/inventory'
import { displayCost } from '../../sim/economy'
import { CATEGORIES, shelfItems } from '../../content/categories'
import { play } from '../sound'
import { WaitingNotice } from './WaitingNotice'
import { ShoppingList } from './ShoppingList'

/** Stock, equipment and the work of making things. */
export function BackRoom({
  engine,
  onChange,
  onGoToCounter,
  onTakeToShop,
}: {
  engine: Engine
  onChange: () => void
  onGoToCounter: () => void
  onTakeToShop: (supplier: string, lines: { item: string; qty: number }[]) => void
}) {
  const st = engine.state
  const w = engine.world
  const known = st.knownRecipes.map((id) => w.recipes[id]).filter((r) => r !== undefined)
  const waiting = engine.currentCustomer ?? engine.waitingCustomer()

  return (
    <div className="backroom">
      {waiting && (
        <div className="backroom-wide">
          <WaitingNotice engine={engine} onGoToCounter={onGoToCounter} />
        </div>
      )}
      <section className="panel">
        <h2>Making</h2>
        {known.length === 0 && <p className="empty">You know no recipes yet.</p>}
        <ul className="recipes">
          {known.map((r) => {
            const missingKit = r.equipment.filter((e) => !st.equipment.some((q) => q.item === e))
            const short = r.inputs.filter((i) => qtyOf(st, i.item) < i.qty)
            const hours = r.hours * engine.cfg.time.productionSpeedMul
            const can =
              !waiting && missingKit.length === 0 && short.length === 0 && hours <= engine.hoursLeft
            return (
              <li key={r.id} className={can ? '' : 'recipe-blocked'}>
                <div className="recipe-head">
                  <strong>{r.name}</strong>
                  <span className="recipe-meta">
                    makes {r.output.qty} &middot; {hours.toFixed(1)}h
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
                    <span key={i.item} className={qtyOf(st, i.item) < i.qty ? 'need short' : 'need'}>
                      {i.qty} {w.items[i.item]?.name ?? i.item}
                    </span>
                  ))}
                  {r.equipment.map((e) => (
                    <span key={e} className={missingKit.includes(e) ? 'need kit short' : 'need kit'}>
                      {w.items[e]?.name ?? e}
                    </span>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <ShoppingList engine={engine} onTakeToShop={onTakeToShop} />

      <Shelves engine={engine} />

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

/**
 * The shelves.
 *
 * Grouped under fixed headings and alphabetical within each, so a row never
 * moves because a number changed. Previously this walked the inventory object
 * in insertion order, and since selling out deletes the entry entirely, buying
 * more of something sent it to the bottom of the list — the goods shuffled
 * themselves around every time trade happened.
 *
 * Goods you have none of are still listed, greyed, provided you know a recipe
 * that wants them or they are on the sign board. A row reading `flour 0` is
 * half a shopping list; a row that has vanished is a puzzle.
 */
function Shelves({ engine }: { engine: Engine }) {
  const st = engine.state
  const shelves = shelfItems(
    engine.world,
    Object.keys(st.inventory),
    Object.keys(st.signBoard),
    st.knownRecipes,
  )
  const used = CATEGORIES.filter((c) => shelves[c].length > 0)

  return (
    <section className="panel shelves">
      <h2>Shelves</h2>
      {used.length === 0 && <p className="empty">Nothing on them, and nothing you know to make.</p>}
      {used.map((category) => (
        <div key={category} className="shelf">
          <h3>{category}</h3>
          <table className="stock">
            <tbody>
              {shelves[category].map((item) => {
                const have = qtyOf(st, item.id)
                const cost = displayCost(st, engine.world, item.id, 1)
                return (
                  <tr key={item.id} className={have === 0 ? 'row-out' : undefined}>
                    <td>{item.name}</td>
                    <td className="num">
                      {have === 0 ? '—' : have}
                      {reservedOf(st, item.id) > 0 && (
                        <em className="put-by"> ({reservedOf(st, item.id)} by)</em>
                      )}
                    </td>
                    <td className="num muted unit">{item.unit === 'each' ? '' : item.unit}</td>
                    <td className="num cost">{cost === null ? '' : `${format(cost)} each`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  )
}
