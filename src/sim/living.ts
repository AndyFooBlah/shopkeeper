import type { GameState, ItemId, World } from './types'
import { type Minor } from './money'
import { DAYS_PER_MONTH, MONTHLY_RENT, STARTING_CASH, monthOf } from './config'
import { netWorth } from './score'

/**
 * Living above the shop.
 *
 * The player sleeps in the little room upstairs, which comes with the lease,
 * but they still have to eat. This is not a system to manage: it happens on
 * its own, once a week, and adapts to how the shop is doing. A young person
 * running a business on their own buys beans when money is tight and a bit of
 * meat when it is not, and that is the whole of it.
 *
 * It is deliberately small. The point is to complete the picture, not to add
 * another thing to lose to.
 */

export const DAYS_PER_WEEK = 5

export type LivingTier = 'scrimping' | 'plain' | 'comfortable' | 'well'

export interface LivingLine {
  what: string
  cost: Minor
}

export interface LivingWeek {
  tier: LivingTier
  lines: LivingLine[]
  total: Minor
  /** A sentence for the day's feed. */
  note: string
}

/**
 * Prices are what the shopkeeper pays at the grocer's counter, not retail:
 * they buy at the same prices they buy stock at. Figures are consistent with
 * the sourced pool (beans 5c/lb, cornmeal 2c, flour 3c, potatoes 2c, lard 7c,
 * eggs 2c each, butter 25c/lb, coffee 26c/lb). Salt pork is derived from the
 * 1878 barrel price of $9.25 for roughly 200 lb.
 */
const STAPLES: Record<LivingTier, LivingLine[]> = {
  scrimping: [
    { what: '4 lb of beans', cost: 20 },
    { what: '3 lb of cornmeal', cost: 6 },
    { what: 'salt', cost: 2 },
  ],
  plain: [
    { what: '3 lb of beans', cost: 15 },
    { what: '4 lb of flour', cost: 12 },
    { what: '5 lb of potatoes', cost: 10 },
    { what: '1 lb of lard', cost: 7 },
    { what: 'salt and a little sugar', cost: 6 },
  ],
  comfortable: [
    { what: '4 lb of flour', cost: 12 },
    { what: '5 lb of potatoes', cost: 10 },
    { what: '2 lb of salt pork', cost: 10 },
    { what: 'a dozen eggs', cost: 24 },
    { what: 'half a pound of butter', cost: 13 },
    { what: 'a quarter pound of coffee', cost: 7 },
  ],
  well: [
    { what: '4 lb of flour', cost: 12 },
    { what: '3 lb of fresh beef', cost: 33 },
    { what: 'a dozen eggs', cost: 24 },
    { what: 'a pound of butter', cost: 25 },
    { what: 'half a pound of coffee', cost: 13 },
    { what: 'sugar and spices', cost: 14 },
  ],
}

/**
 * What the wagons are bringing in, by month of play.
 *
 * The game opens in September 1883 and runs to November, so the produce walks
 * from harvest into early winter. Seasonality barely matters over three months
 * (design.md 6.5) but it costs nothing to have the basket notice.
 */
const SEASONAL: Record<number, LivingLine | null> = {
  1: { what: 'a basket of ripe peaches', cost: 15 },
  2: { what: 'apples and squash from the wagon', cost: 12 },
  3: { what: 'stored apples, going soft', cost: 9 },
}

/** Soap, firewood, a candle or two. Not every week. */
const SUNDRIES: LivingLine[] = [
  { what: 'a bar of soap', cost: 6 },
  { what: 'firewood', cost: 20 },
  { what: 'a dozen candles', cost: 20 },
  { what: 'a new shirt collar', cost: 10 },
  { what: 'thread and a needle', cost: 5 },
  { what: 'lamp oil', cost: 15 },
]

/**
 * Net worth the shop ought to be showing on this day to finish the month
 * above the aunt's five hundred.
 *
 * Rent is paid on day one, so the trajectory starts thirty dollars down and
 * has to climb back: about a dollar and a half of profit a trading day.
 */
export function expectedNetWorth(day: number): Minor {
  const through = Math.min(day, DAYS_PER_MONTH) / DAYS_PER_MONTH
  return STARTING_CASH - MONTHLY_RENT + Math.round(MONTHLY_RENT * through)
}

/**
 * How well the player can afford to eat this week.
 *
 * Judged on both the cash in the drawer and whether the shop is keeping pace
 * with what the aunt is expecting. Someone behind the pace eats beans even if
 * they happen to be holding money, because they are going to need it.
 */
export function chooseTier(state: GameState, world: World): LivingTier {
  const cash = state.cash
  const worth = netWorth(state, world).total
  const pace = worth / Math.max(1, expectedNetWorth(state.day))

  if (cash < MONTHLY_RENT * 2 || pace < 0.95) return 'scrimping'
  if (pace < 1.0) return 'plain'
  if (pace < 1.06) return 'comfortable'
  return 'well'
}

const NOTES: Record<LivingTier, string> = {
  scrimping: 'Beans again this week. They keep.',
  plain: 'Plain enough eating, but enough of it.',
  comfortable: 'A decent week: eggs, and butter for the bread.',
  well: 'Beef on Sunday, and coffee worth the name.',
}

/**
 * Put together the week's shopping. Deterministic given the state and the
 * week number, so a rewound game buys the same groceries.
 */
export function weeklyLiving(
  state: GameState,
  world: World,
  weekIndex: number,
): LivingWeek {
  const tier = chooseTier(state, world)
  const lines = [...STAPLES[tier]]

  // Fresh produce only when there is money for it.
  if (tier === 'comfortable' || tier === 'well') {
    const seasonal = SEASONAL[monthOf(state.day)]
    if (seasonal) lines.push(seasonal)
  }

  // Something for the household every other week, cheapest first when poor.
  if (weekIndex % 2 === 1) {
    const affordable =
      tier === 'scrimping'
        ? SUNDRIES.filter((s) => s.cost <= 10)
        : SUNDRIES
    const pick = affordable[weekIndex % affordable.length]
    if (pick) lines.push(pick)
  }

  const total = lines.reduce((n, l) => n + l.cost, 0)
  return { tier, lines, total, note: NOTES[tier] }
}

/** Which trading days the shopping happens on. */
export function isMarketWeekDay(day: number): boolean {
  return day > 0 && day % DAYS_PER_WEEK === 0
}

export function weekIndexOf(day: number): number {
  return Math.floor(day / DAYS_PER_WEEK)
}

/** Items the living basket implies, for a later version that eats its own stock. */
export const LIVING_ITEM_HINTS: ItemId[] = ['beans', 'cornmeal', 'flour', 'potato', 'lard', 'egg', 'butter', 'coffee']
