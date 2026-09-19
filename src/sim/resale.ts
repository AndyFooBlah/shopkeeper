import type { Durability, GameState } from './types'
import { type Minor, rate } from './money'
import type { DifficultyConfig } from './config'

/**
 * Equipment resale (design.md 6.6).
 *
 * Two rates for the same object: what you get when you choose to sell, and
 * what you get when the landlord sells it for you. The gap is the lesson —
 * selling from desperation costs more than selling from a plan.
 */

/** What a class of thing holds when sold back in good order. */
export const BASE_RATE: Record<Durability, number> = {
  sturdy: 0.7, // cast iron, anvils, hand tools
  standard: 0.6, // mills, looms, presses
  complex: 0.5, // sewing machines, specialist gear
}

/** Penalty applied to the base rate for the 1st, 2nd, 3rd recent sale. */
const LADDER_STEPS = [0, -0.1, -0.25]
const LADDER_FLOOR = 0.3

/**
 * Sales inside this trailing window count against the ladder. Ageing out of
 * the window IS the recovery: a single correction early on does not follow
 * the player around, but a liquidation streak is punished.
 */
export const LADDER_WINDOW_DAYS = 30

/** Forced repossession rates, per item taken, in order. */
const FORCED_RATES = [0.3, 0.25, 0.2]

export function recentSaleCount(state: GameState, day: number): number {
  return state.equipmentSaleDays.filter((d) => day - d < LADDER_WINDOW_DAYS).length
}

/** The rate the appliance shop will offer right now. */
export function voluntaryRate(
  state: GameState,
  durability: Durability,
  day: number,
  cfg: DifficultyConfig,
): number {
  const base = BASE_RATE[durability]
  if (!cfg.resale.ladder) return base
  const n = recentSaleCount(state, day)
  const step = LADDER_STEPS[n] ?? null
  return step === null ? LADDER_FLOOR : Math.max(LADDER_FLOOR, base + step)
}

export function voluntaryPrice(
  state: GameState,
  purchasePrice: Minor,
  durability: Durability,
  day: number,
  cfg: DifficultyConfig,
): Minor {
  return rate(purchasePrice, voluntaryRate(state, durability, day, cfg))
}

/** Rate for the nth item (0-based) the landlord takes in one settlement. */
export function forcedRate(indexTaken: number): number {
  return FORCED_RATES[indexTaken] ?? FORCED_RATES[FORCED_RATES.length - 1]!
}

export function forcedPrice(purchasePrice: Minor, indexTaken: number): Minor {
  return rate(purchasePrice, forcedRate(indexTaken))
}

/**
 * Whether the town has noticed the player liquidating. Surfaces as customer
 * remarks only — it must never reduce demand, or a struggling player faces
 * compounding penalties and a death spiral no child can climb out of.
 */
export function gossipActive(
  state: GameState,
  day: number,
  cfg: DifficultyConfig,
): boolean {
  return cfg.resale.gossip && recentSaleCount(state, day) >= 2
}
