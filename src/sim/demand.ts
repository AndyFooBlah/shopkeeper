import type { CustomerId, GameState, ItemId, World } from './types'
import type { Rng } from './rng'
import type { Minor } from './money'
import type { DifficultyConfig } from './config'

/**
 * The town's wants.
 *
 * Fixed at the start of a game and revealed through what customers ask for,
 * never an independent random draw per customer. If demand were uncorrelated,
 * buying an oven and then getting three weeks of dress orders would be pure
 * bad luck and the lesson would be "investing is a coin flip". A stable,
 * discoverable profile makes early listening the rewarded skill and keeps the
 * risk readable (design.md 7).
 */
export interface TownProfile {
  /** Relative weight per sellable item. */
  weights: Record<ItemId, number>
}

export type Means = 'poor' | 'modest' | 'comfortable' | 'wealthy'

export interface Townsperson {
  id: CustomerId
  name: string
  means: Means
  /** Roughly what this person can spend in one visit. */
  purse: Minor
}

const PURSE: Record<Means, [number, number]> = {
  poor: [15, 60],
  modest: [40, 175],
  comfortable: [150, 600],
  wealthy: [400, 1500],
}

export function makeTownsfolk(
  rng: Rng,
  firstNames: readonly string[],
  surnames: readonly string[],
  count: number,
): Townsperson[] {
  const used = new Set<string>()
  const out: Townsperson[] = []
  for (let i = 0; i < count; i++) {
    let name = ''
    for (let tries = 0; tries < 20; tries++) {
      name = `${rng.pick(firstNames)} ${rng.pick(surnames)}`
      if (!used.has(name)) break
    }
    used.add(name)
    const means = rng.weighted<Means>(
      ['poor', 'modest', 'comfortable', 'wealthy'],
      (m) => ({ poor: 3, modest: 5, comfortable: 2.5, wealthy: 1 })[m],
    )
    const [lo, hi] = PURSE[means]
    out.push({ id: `c${i + 1}`, name, means, purse: rng.int(lo, hi) })
  }
  return out
}

/**
 * Build the profile. `concentration` near 1 gives a town that wants a handful
 * of things (Easy: obvious what business to be in); near 0 gives a broad,
 * noisy spread that takes real work to read (Hard).
 */
export function makeProfile(
  rng: Rng,
  sellableItems: readonly ItemId[],
  cfg: DifficultyConfig,
): TownProfile {
  const c = cfg.demand.concentration
  const favouriteCount = Math.max(2, Math.round(sellableItems.length * (1 - c) * 0.8) + 2)
  const favourites = new Set(rng.sample(sellableItems, favouriteCount))
  const weights: Record<ItemId, number> = {}
  for (const item of sellableItems) {
    const base = favourites.has(item) ? rng.float(2, 5) : rng.float(0.05, 1)
    // Higher concentration sharpens the contrast between wanted and not.
    weights[item] = Math.pow(base, 1 + c * 2)
  }
  return { weights }
}

/**
 * Nudge the profile. Easy leaves it alone; harder settings let the town's
 * taste move, so a shop that stops listening goes stale.
 */
export function driftProfile(profile: TownProfile, rng: Rng, cfg: DifficultyConfig): void {
  if (cfg.demand.driftPerDay <= 0) return
  if (!rng.chance(cfg.demand.driftPerDay)) return
  const items = Object.keys(profile.weights)
  if (items.length === 0) return
  const up = rng.pick(items)
  const down = rng.pick(items)
  profile.weights[up] = (profile.weights[up] ?? 1) * rng.float(1.2, 1.8)
  profile.weights[down] = Math.max(0.02, (profile.weights[down] ?? 1) * rng.float(0.5, 0.85))
}

export interface Arrival {
  customer: CustomerId
  name: string
  wants: ItemId
  qty: number
  /** Hour of the shop day when the bell rings. */
  atHour: number
  purse: Minor
}

/** Knuth's method; fine for the small means we use. */
function poisson(rng: Rng, mean: number): number {
  const L = Math.exp(-mean)
  let k = 0
  let p = 1
  do {
    k++
    p *= rng.next()
  } while (p > L)
  return k - 1
}

/**
 * Who comes in today and what they ask for.
 *
 * Returning customers are preferred over strangers in proportion to how well
 * they were treated, which is how regulars emerge and how a bad reputation
 * shows up as an empty shop.
 */
export function generateArrivals(
  state: GameState,
  _world: World,
  townsfolk: readonly Townsperson[],
  profile: TownProfile,
  rng: Rng,
  cfg: DifficultyConfig,
): Arrival[] {
  const items = Object.keys(profile.weights)
  if (items.length === 0 || townsfolk.length === 0) return []

  const count = poisson(rng, cfg.economy.customersPerDay)
  const arrivals: Arrival[] = []
  const seen = new Set<CustomerId>()

  for (let i = 0; i < count; i++) {
    const person = rng.weighted(townsfolk, (p) => {
      if (seen.has(p.id)) return 0.15 // can come twice, but rarely
      const mem = state.customers[p.id]
      if (!mem) return 1
      // Regard raises the chance of a return visit; disappointment lowers it.
      return Math.max(0.05, 1 + mem.regard * 1.5 - mem.disappointments * 0.2)
    })
    seen.add(person.id)

    const mem = state.customers[person.id]
    const wants = rng.weighted(items, (it) => {
      const w = profile.weights[it] ?? 0.1
      // People come back for what they have asked after before.
      return mem?.interests.includes(it) ? w * 1.6 : w
    })

    arrivals.push({
      customer: person.id,
      name: person.name,
      wants,
      qty: rng.weighted([1, 1, 1, 2, 2, 3, 4], (n) => 1 / n),
      atHour: rng.float(0.5, cfg.time.workingHours - 0.5),
      purse: person.purse,
    })
  }

  return arrivals.sort((a, b) => a.atHour - b.atHour)
}
