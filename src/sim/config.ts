import type { Difficulty } from './types'
import { type Minor, major, USD_1880 } from './money'

/**
 * Difficulty is presented to the player as one slider but is four independent
 * knobs underneath (design.md 12), so a teacher can pair sanitised content
 * with harder economics, or a teenager can have easy numbers with free typing.
 */
export interface DifficultyConfig {
  economy: {
    /**
     * Mean customers through the door per day. Most are over-the-counter
     * trade settled against the sign board; only `conversationRate` of them
     * become an actual exchange at the counter.
     */
    customersPerDay: number
    /** Fraction of arrivals the player actually talks to. */
    conversationRate: number
    /** Fair-price band as multiples of ingredient cost (design.md 8.2). */
    bandLow: number
    bandHigh: number
    /**
     * How far above the band a price can stray before refusal is certain.
     * Wider is more forgiving.
     */
    tolerance: number
    /** Multiplier on equipment list prices. */
    equipmentPriceMul: number
  }
  demand: {
    /** How concentrated the town's wants are. 1 = very narrow, 0 = flat. */
    concentration: number
    /** Per-day probability that the profile shifts. 0 = fixed for the game. */
    driftPerDay: number
  }
  time: {
    /** Working hours in a shop day. */
    workingHours: number
    /** Multiplier on recipe hours. Below 1 is faster. */
    productionSpeedMul: number
    /** Hours the player may work on after closing, by candlelight. */
    eveningHours: number
  }
  resale: {
    /** Desperation ladder and gossip active? Off in Easy (design.md 6.6). */
    ladder: boolean
    gossip: boolean
  }
  interaction: {
    /** Offer clickable quick replies alongside free text. */
    quickReplies: boolean
  }
  content: {
    /** Withhold entries flagged easy_ok:false in the name and event pools. */
    sanitised: boolean
  }
}

/** Fixed across all difficulties — they come from the aunt's letter. */
export const STARTING_CASH: Minor = major(USD_1880, 500)
export const MONTHLY_RENT: Minor = major(USD_1880, 30)
export const DAYS_PER_MONTH = 20 // five trading days a week, four weeks
export const GAME_LENGTH_DAYS = DAYS_PER_MONTH * 3
export const STARTING_RECIPES = 3

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    economy: { customersPerDay: 39, conversationRate: 0.15, bandLow: 1.25, bandHigh: 1.75, tolerance: 0.6, equipmentPriceMul: 0.55 },
    demand: { concentration: 0.85, driftPerDay: 0 },
    time: { workingHours: 13, productionSpeedMul: 0.42, eveningHours: 3 },
    resale: { ladder: false, gossip: false },
    interaction: { quickReplies: true },
    content: { sanitised: true },
  },
  medium: {
    economy: { customersPerDay: 25, conversationRate: 0.23, bandLow: 1.3, bandHigh: 1.6, tolerance: 0.5, equipmentPriceMul: 0.9 },
    demand: { concentration: 0.5, driftPerDay: 0.04 },
    time: { workingHours: 11, productionSpeedMul: 0.85, eveningHours: 3.5 },
    resale: { ladder: true, gossip: true },
    interaction: { quickReplies: true },
    content: { sanitised: false },
  },
  hard: {
    economy: { customersPerDay: 9, conversationRate: 0.4, bandLow: 1.35, bandHigh: 1.5, tolerance: 0.25, equipmentPriceMul: 1.25 },
    demand: { concentration: 0.3, driftPerDay: 0.08 },
    time: { workingHours: 10, productionSpeedMul: 1.25, eveningHours: 4 },
    resale: { ladder: true, gossip: true },
    interaction: { quickReplies: false },
    content: { sanitised: false },
  },
}

/**
 * Day numbers are 1-based. Rent falls due on the first day of every month,
 * INCLUDING day one.
 *
 * Charging from day one matters more than it looks. The month-1 verdict lands
 * at the end of day 20, so if the first rent were not due until day 21 a
 * player could trade nothing at all for a month, still hold exactly $500 and
 * pass the aunt's test - reintroducing the reward-for-inaction the net-worth
 * rule exists to remove. It is also the truer lesson: the fixed cost starts
 * the moment you take the keys.
 */
export function isRentDay(day: number): boolean {
  return day >= 1 && (day - 1) % DAYS_PER_MONTH === 0
}

export function monthOf(day: number): number {
  return Math.floor((day - 1) / DAYS_PER_MONTH) + 1
}

/**
 * Working on after dark.
 *
 * The shop shuts, the customers go home, and the player may sit up making
 * things for tomorrow. It is slower by candlelight and it costs a few cents of
 * lamp oil, so it is a real choice rather than free extra hours -- but it is
 * the honest way to have stock on the shelf in the morning, now that a
 * customer standing at the counter no longer waits an hour for a shirt.
 */
/**
 * Working on after dark.
 *
 * The shop shuts, the customers go home, and the player may sit up making
 * things for tomorrow. The evening is simply a few more hours: work goes at
 * the same rate as daylight.
 *
 * It used to be slower by candlelight, which is truer to life and was not
 * worth what it cost. It is one more rule to hold, and it made the hours a
 * recipe quoted in the back room disagree with the hours it actually took --
 * the sort of small lie that teaches a child not to trust the numbers.
 */
export const LAMP_OIL_COST: Minor = 3
