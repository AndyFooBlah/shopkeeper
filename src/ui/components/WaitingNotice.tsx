import type { Engine } from '../../sim/engine'
import { describeQty } from '../../sim/naming'

/**
 * Somebody is at the counter.
 *
 * Shown wherever the player is not — the back room, the street — because the
 * alternative is a customer standing in an empty shop while the shopkeeper
 * kneads dough, and being marked as missed at the close of the day without
 * anything ever having said so.
 */
export function WaitingNotice({
  engine,
  onGoToCounter,
}: {
  engine: Engine
  onGoToCounter: () => void
}) {
  const waiting = engine.currentCustomer ?? engine.waitingCustomer()
  if (!waiting) return null

  const item = engine.world.items[waiting.wants]

  return (
    <section className="panel waiting-notice">
      <h2>The bell went</h2>
      <p>
        <strong>{waiting.name}</strong> is at the counter,{' '}
        {item ? `after ${describeQty(item, waiting.qty)}` : 'wanting a word'}. Whatever
        you are in the middle of will have to keep.
      </p>
      <button className="btn btn-primary" onClick={onGoToCounter}>
        Go through to the shop
      </button>
    </section>
  )
}
