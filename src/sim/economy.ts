import type { GameState, ItemId, World } from './types'
import { type Minor, rate } from './money'
import { peekCost } from './inventory'
import type { DifficultyConfig } from './config'

/**
 * What one unit of an item costs in materials, computed from supplier list
 * prices down the recipe tree.
 *
 * Deliberately excludes any share of equipment cost. The number shown to the
 * player is ingredient cost only (design.md 8.1): it keeps the figure honest,
 * keeps the arithmetic simple, and avoids the absurdity of amortising an oven
 * over the two pies sold so far.
 */
export function theoreticalUnitCost(
  world: World,
  item: ItemId,
  seen: Set<ItemId> = new Set(),
): Minor | null {
  if (seen.has(item)) return null // cyclic recipe; treat as uncostable
  const def = world.items[item]
  if (!def) return null
  if (def.listPrice !== undefined) return def.listPrice

  const recipe = Object.values(world.recipes).find((r) => r.output.item === item)
  if (!recipe) return null

  const next = new Set(seen)
  next.add(item)
  let total = 0
  for (const input of recipe.inputs) {
    const c = theoreticalUnitCost(world, input.item, next)
    if (c === null) return null
    total += c * input.qty
  }
  return Math.round(total / recipe.output.qty)
}

/**
 * The cost figure to show the player for `qty` units: what the goods on hand
 * actually cost if we have them, otherwise the theoretical cost.
 */
export function displayCost(
  state: GameState,
  world: World,
  item: ItemId,
  qty = 1,
): Minor | null {
  const actual = peekCost(state, item, qty)
  if (actual !== null) return actual
  const theoretical = theoreticalUnitCost(world, item)
  return theoretical === null ? null : theoretical * qty
}

export interface PriceBand {
  cost: Minor
  low: Minor
  high: Minor
}

/**
 * The band of prices the town considers fair.
 *
 * Centred on cost PLUS a working margin, never on break-even. A shop selling
 * at cost earns nothing and dies to rent in month one, so anchoring the
 * reputation system at break-even would reward the player for going bankrupt
 * (design.md 8.2).
 */
export function fairBand(cost: Minor, cfg: DifficultyConfig): PriceBand {
  return {
    cost,
    low: rate(cost, cfg.economy.bandLow),
    high: rate(cost, cfg.economy.bandHigh),
  }
}

export type PriceVerdict = 'below_cost' | 'cheap' | 'fair' | 'dear' | 'outrageous'

export function judgePrice(price: Minor, band: PriceBand): PriceVerdict {
  if (price < band.cost) return 'below_cost'
  if (price < band.low) return 'cheap'
  if (price <= band.high) return 'fair'
  const over = (price - band.high) / Math.max(1, band.high)
  return over <= 0.35 ? 'dear' : 'outrageous'
}

/**
 * How willing a customer is at this price, as a fraction of what they came
 * for. 1 means they take the lot; 0 means they walk.
 *
 * Within the band they buy readily. Above it, willingness decays over a width
 * set by the difficulty's tolerance. Below cost they always buy — and the town
 * concludes the shopkeeper will not last the year.
 */
export function acceptanceChance(
  price: Minor,
  band: PriceBand,
  cfg: DifficultyConfig,
  regard = 0,
  politeness = 0,
): number {
  if (price <= band.high) return 1
  const width = Math.max(1, band.high * cfg.economy.tolerance)
  const over = (price - band.high) / width
  const base = Math.exp(-over * over * 2)
  // A customer who likes you will stretch a little further, and a shopkeeper
  // with a civil tongue earns a little more than one without. Both are small:
  // manners win you a few sales at the margin, they do not license gouging.
  const lift = 1 + regard * 0.25 + politeness * 0.15
  return Math.max(0, Math.min(1, base * lift))
}

export interface DemandInputs {
  /** What they came in wanting. */
  desired: number
  /** How this customer feels about the shopkeeper, -1..1. */
  regard?: number
  /** How civilly the shop has been dealing lately, -1..1. */
  politeness?: number
  /** Spending money for this visit. */
  purse?: Minor
}

/**
 * The customer's demand curve: how many they will actually take at this price.
 *
 * A curve rather than a coin flip, so a dear price loses part of a basket
 * instead of all of it — someone who wanted six loaves at a fair price buys
 * two at a steep one. Politeness sits on top of the curve and shifts it
 * slightly, which is the whole of its effect: a civil shopkeeper earns a few
 * more sales at the same price, and no more than that.
 */
export function demandedQty(
  price: Minor,
  band: PriceBand,
  cfg: DifficultyConfig,
  d: DemandInputs,
): number {
  if (d.desired <= 0) return 0
  const willingness = acceptanceChance(price, band, cfg, d.regard ?? 0, d.politeness ?? 0)
  let qty = Math.round(d.desired * willingness)
  // A bargain moves a little more stock than they planned on.
  if (price < band.low && willingness >= 1) qty = Math.min(d.desired + 1, Math.ceil(d.desired * 1.25))
  if (d.purse !== undefined && price > 0) qty = Math.min(qty, Math.floor(d.purse / price))
  return Math.max(0, qty)
}
