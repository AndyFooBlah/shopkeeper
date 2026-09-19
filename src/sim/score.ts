import type { GameState, World } from './types'
import type { Minor } from './money'
import { theoreticalUnitCost } from './economy'
import { STARTING_CASH } from './config'

/**
 * Net worth: everything the player owns, not just the cash in the drawer.
 *
 * Stock is counted at what it cost and equipment at what was paid for it, so
 * buying a $20 oven is net-worth-neutral on the day you buy it. That is the
 * point: spending $20 on an oven is not losing $20, it is trading cash for an
 * oven (design.md 11.2). A cash-only test would reward doing nothing.
 */
export interface NetWorth {
  cash: Minor
  stock: Minor
  equipment: Minor
  total: Minor
}

export function netWorth(state: GameState, world: World): NetWorth {
  let stock = 0
  for (const [item, lots] of Object.entries(state.inventory)) {
    for (const lot of lots) {
      const unit = lot.unitCost || theoreticalUnitCost(world, item) || 0
      stock += lot.qty * unit
    }
  }
  const equipment = state.equipment.reduce((n, e) => n + e.purchasePrice, 0)
  return { cash: state.cash, stock, equipment, total: state.cash + stock + equipment }
}

/**
 * Liquidation value, used at the twelve-month horizon rather than at the
 * month-1 gate. The gap between this and net worth is itself a later lesson.
 */
export function liquidationValue(
  state: GameState,
  world: World,
  stockRate = 0.5,
  equipmentRate = 0.5,
): Minor {
  const nw = netWorth(state, world)
  return nw.cash + Math.round(nw.stock * stockRate) + Math.round(nw.equipment * equipmentRate)
}

/** The month-1 test: did the aunt's five hundred dollars survive and grow? */
export function passesMonth1(state: GameState, world: World): boolean {
  return netWorth(state, world).total >= STARTING_CASH
}

export type TownOpinion = 'swindler' | 'sharp' | 'fair' | 'generous' | 'fool' | 'unknown'

/**
 * What the town makes of the shopkeeper. Never shown as a number — it surfaces
 * in how customers greet and deal with the player, and plainly in the epilogue.
 */
export function townOpinion(state: GameState): TownOpinion {
  const r = state.priceRecord
  const total = r.below_cost + r.cheap + r.fair + r.dear + r.outrageous
  if (total === 0) return 'unknown'
  const high = (r.dear + r.outrageous) / total
  const low = (r.below_cost + r.cheap) / total
  if (r.outrageous / total > 0.35) return 'swindler'
  if (high > 0.4) return 'sharp'
  if (r.below_cost / total > 0.35) return 'fool'
  if (low > 0.45) return 'generous'
  return 'fair'
}

/**
 * Standing with the townspeople, derived from how individual customers feel
 * rather than stored separately. Range roughly -1 .. +1.
 */
export function standing(state: GameState): number {
  const mems = Object.values(state.customers)
  if (mems.length === 0) return 0
  let weight = 0
  let sum = 0
  for (const m of mems) {
    const w = Math.max(1, m.visits)
    sum += m.regard * w
    weight += w
  }
  return weight === 0 ? 0 : sum / weight
}

export interface MonthSummary {
  month: number
  revenue: Minor
  cogs: Minor
  expenses: Minor
  rent: Minor
  profit: Minor
}

export function monthSummaries(state: GameState, daysPerMonth: number): MonthSummary[] {
  const byMonth = new Map<number, MonthSummary>()
  for (const e of state.ledger) {
    const m = Math.floor((e.day - 1) / daysPerMonth) + 1
    const s =
      byMonth.get(m) ??
      { month: m, revenue: 0, cogs: 0, expenses: 0, rent: 0, profit: 0 }
    if (e.amount > 0) s.revenue += e.amount
    else if (e.kind === 'rent') s.rent += -e.amount
    else s.expenses += -e.amount
    if (e.cogs !== undefined && e.kind === 'sale') s.cogs += e.cogs
    byMonth.set(m, s)
  }
  const out = [...byMonth.values()].sort((a, b) => a.month - b.month)
  for (const s of out) s.profit = s.revenue - s.expenses - s.rent
  return out
}
