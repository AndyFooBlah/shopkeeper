import type { CustomerId, GameState, ItemId, World } from './types'
import type { Rng } from './rng'
import type { Minor } from './money'
import type { DifficultyConfig } from './config'
import { theoreticalUnitCost } from './economy'
import { standing } from './score'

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

/**
 * Spending money for one visit.
 *
 * Calibration found 45% of visits were customers asking after things they
 * could not pay for, which wasted nearly half the town's trade. A ranch hand
 * earned $30 a month and a Tombstone miner $4 a day, so a few dollars of
 * household money on a shopping trip is right; the old figures were far too
 * mean, especially once quantities scaled up.
 */
const PURSE: Record<Means, [number, number]> = {
  poor: [50, 200],
  modest: [150, 500],
  comfortable: [400, 1500],
  wealthy: [1000, 4000],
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
  isStaple: (item: ItemId) => boolean = () => false,
): TownProfile {
  const c = cfg.demand.concentration
  // Easy still wants a legible handful, but not so few that a game can hinge
  // on whether the two favourites happen to be profitable. Calibration found
  // seeds where the whole town wanted only coffee and cloth.
  const favouriteCount = Math.max(3, Math.round(sellableItems.length * (1 - c) * 0.6) + 3)
  const favourites = new Set(rng.sample(sellableItems, favouriteCount))
  const weights: Record<ItemId, number> = {}
  for (const item of sellableItems) {
    let w = favourites.has(item) ? rng.float(2, 5) * (1 + c * 4) : rng.float(0.1, 1)
    // Reselling the grocer's own stock is a real part of the trade, but it
    // should not BE the trade: the game is about making things.
    //
    // It does have a distinct economic shape worth keeping, though. Resale
    // costs no working hours, so it scales without limit, while everything
    // the player makes is capped by the twelve hours in a day. A steady
    // grocery counter funding a capacity-limited workshop is a real and
    // teachable structure.
    if (isStaple(item)) w *= 0.7
    weights[item] = w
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
  /**
   * Whether this one comes to the counter to talk.
   *
   * Most trade in a general store is wordless: a customer reads the sign
   * board, takes what they want and puts the money down. Only some come to
   * ask after something, place an order or argue about a price. Separating
   * the two is what lets the shop do a realistic volume of business without
   * asking a seven-year-old to type four hundred conversations a month.
   */
  wantsCounter: boolean
}

/**
 * How many of a thing a household buys at once.
 *
 * Scales inversely with unit value, which is both how real shopping works and
 * the fix for an arithmetic problem the calibration harness exposed: with a
 * flat quantity, covering $30 of rent took 98 calico dresses or 4,200 lb of
 * flour against roughly 160 customer visits in a month, so no shop could ever
 * make rent. Nobody buys one loaf of bread; nobody buys four Sunday dresses.
 */
export function typicalQty(rng: Rng, unitCost: Minor | null): number {
  const c = unitCost ?? 50
  if (c <= 10) return rng.int(4, 12) // bread, candles, nails, flour by the pound
  if (c <= 40) return rng.int(2, 5) // aprons, coffee, buckets
  if (c <= 150) return rng.int(1, 2) // shirts, trousers, a calico dress
  return 1 // a Sunday dress, a quilt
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
  world: World,
  townsfolk: readonly Townsperson[],
  profile: TownProfile,
  rng: Rng,
  cfg: DifficultyConfig,
): Arrival[] {
  const items = Object.keys(profile.weights)
  if (items.length === 0 || townsfolk.length === 0) return []

  const costOf = new Map<ItemId, Minor | null>()
  for (const it of items) costOf.set(it, theoreticalUnitCost(world, it))

  /**
   * Standing scales footfall, and this is what makes the two scores agree.
   *
   * Without it, gouging is simply the better strategy: a swindler converts
   * fewer customers but earns more on each, and since the same number walk
   * through the door every day regardless, the arithmetic favours greed. The
   * calibration harness found exactly that -- a bot pricing at three times
   * cost beat a fair one on Easy. Making the town stop coming closes the loop
   * the design depends on (design.md 8.3).
   */
  const repute = Math.max(0.35, Math.min(1.35, 1 + standing(state) * 0.6))
  const count = poisson(rng, cfg.economy.customersPerDay * repute)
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
      let w = profile.weights[it] ?? 0.1
      // People come back for what they have asked after before.
      if (mem?.interests.includes(it)) w *= 1.6
      // And they mostly ask after things they could actually pay for, so a
      // farmhand's visit is not wasted on a Sunday dress he cannot buy.
      const cost = costOf.get(it)
      if (cost !== null && cost !== undefined && cost > person.purse) w *= 0.02
      return w
    })

    const cost = costOf.get(wants) ?? null
    let qty = typicalQty(rng, cost)
    // Nobody asks for more than they can pay for.
    if (cost !== null && cost > 0) qty = Math.max(1, Math.min(qty, Math.floor(person.purse / cost)))

    arrivals.push({
      customer: person.id,
      name: person.name,
      wants,
      qty,
      atHour: rng.float(0.5, cfg.time.workingHours - 0.5),
      purse: person.purse,
      wantsCounter: rng.chance(cfg.economy.conversationRate),
    })
  }

  return arrivals.sort((a, b) => a.atHour - b.atHour)
}
