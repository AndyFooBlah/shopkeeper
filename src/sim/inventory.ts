import type { GameState, ItemId, Lot, World } from './types'
import type { Minor } from './money'

/** Total units of an item on hand. */
export function qtyOf(state: GameState, item: ItemId): number {
  return (state.inventory[item] ?? []).reduce((n, lot) => n + lot.qty, 0)
}

export function hasQty(state: GameState, item: ItemId, qty: number): boolean {
  return qtyOf(state, item) >= qty
}

/** Units put by for orders. */
export function reservedOf(state: GameState, item: ItemId): number {
  return state.reserved[item] ?? 0
}

/**
 * What may actually be sold over the counter: everything on the shelf that is
 * not spoken for by an order.
 */
export function availableQty(state: GameState, item: ItemId): number {
  return Math.max(0, qtyOf(state, item) - reservedOf(state, item))
}

export function hasAvailable(state: GameState, item: ItemId, qty: number): boolean {
  return availableQty(state, item) >= qty
}

/** Add a lot, keeping lots in acquisition order so removal is FIFO. */
export function addLot(state: GameState, item: ItemId, lot: Lot): void {
  if (lot.qty <= 0) return
  const lots = state.inventory[item] ?? (state.inventory[item] = [])
  lots.push(lot)
}

/**
 * Remove qty units FIFO and report what they actually cost.
 *
 * FIFO rather than average cost so the ledger can state a true cost of goods
 * for each sale rather than a smeared one.
 */
export function removeLots(
  state: GameState,
  item: ItemId,
  qty: number,
): { totalCost: Minor; removed: number } {
  const lots = state.inventory[item] ?? []
  let need = qty
  let totalCost = 0
  let removed = 0
  while (need > 0 && lots.length > 0) {
    const lot = lots[0]!
    const take = Math.min(lot.qty, need)
    totalCost += take * lot.unitCost
    lot.qty -= take
    need -= take
    removed += take
    if (lot.qty === 0) lots.shift()
  }
  if (lots.length === 0) delete state.inventory[item]
  return { totalCost, removed }
}

/** Cost of the next unit that would be sold, or null if none in stock. */
export function nextUnitCost(state: GameState, item: ItemId): Minor | null {
  const lot = (state.inventory[item] ?? [])[0]
  return lot ? lot.unitCost : null
}

/** Cost of the next `qty` units FIFO, without removing them. */
export function peekCost(state: GameState, item: ItemId, qty: number): Minor | null {
  const lots = state.inventory[item] ?? []
  let need = qty
  let total = 0
  for (const lot of lots) {
    const take = Math.min(lot.qty, need)
    total += take * lot.unitCost
    need -= take
    if (need === 0) return total
  }
  return null
}

export interface Spoiled {
  item: ItemId
  qty: number
  cost: Minor
}

/**
 * Find lots past their shelf life. Without spoilage the correct play is to buy
 * every perishable at once and inventory decisions vanish (design.md 6.5).
 *
 * This only LOOKS. It used to discard the stock itself and then emit an event
 * whose reducer discarded it again, so perishables vanished at twice the rate
 * they should have -- and worse, a restored game could not reproduce it,
 * because half the change never went through the log.
 */
export function findExpiredLots(state: GameState, day: number): Spoiled[] {
  const out: Spoiled[] = []
  for (const [item, lots] of Object.entries(state.inventory)) {
    let qty = 0
    let cost = 0
    for (const lot of lots) {
      if (lot.expiresDay !== undefined && lot.expiresDay <= day) {
        qty += lot.qty
        cost += lot.qty * lot.unitCost
      }
    }
    if (qty > 0) out.push({ item, qty, cost })
  }
  return out
}

export function makeLot(
  world: World,
  item: ItemId,
  qty: number,
  unitCost: Minor,
  day: number,
): Lot {
  const def = world.items[item]
  const lot: Lot = { qty, unitCost, acquiredDay: day }
  if (def?.shelfLifeDays !== undefined) lot.expiresDay = day + def.shelfLifeDays
  return lot
}
