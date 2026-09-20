import { describe, expect, it } from 'vitest'
import { Engine } from '../engine'
import { generateGame } from '../../content/worldgen'
import { chooseTier, expectedNetWorth, isMarketWeekDay, weeklyLiving, DAYS_PER_WEEK } from '../living'
import { emptyState } from '../reduce'
import { DAYS_PER_MONTH, MONTHLY_RENT, STARTING_CASH } from '../config'
import type { GameState, World } from '../types'

const world: World = { items: {}, recipes: {}, books: {}, suppliers: {} }

function stateWith(cash: number, day: number): GameState {
  const s = emptyState(1, 'medium')
  s.cash = cash
  s.day = day
  return s
}

describe('the week’s keep adapts on its own', () => {
  it('scrimps when the drawer is nearly empty', () => {
    expect(chooseTier(stateWith(400, 10), world)).toBe('scrimping')
  })

  it('scrimps when behind the pace, even holding money', () => {
    // Plenty of cash, but well short of where the aunt expects the shop to be.
    const behind = stateWith(expectedNetWorth(10) - 3000, 10)
    expect(chooseTier(behind, world)).toBe('scrimping')
  })

  it('eats properly when the shop is ahead', () => {
    expect(chooseTier(stateWith(Math.round(expectedNetWorth(10) * 1.2), 10), world)).toBe('well')
  })

  it('walks up the tiers as the shop improves', () => {
    const day = 10
    const tiers = [0.9, 0.97, 1.02, 1.3].map((mul) =>
      chooseTier(stateWith(Math.round(expectedNetWorth(day) * mul), day), world),
    )
    expect(tiers).toEqual(['scrimping', 'plain', 'comfortable', 'well'])
  })

  it('costs more the better it gets, and never nothing', () => {
    const day = 10
    const totals = [0.9, 0.97, 1.02, 1.3].map(
      (mul) => weeklyLiving(stateWith(Math.round(expectedNetWorth(day) * mul), day), world, 2).total,
    )
    expect(totals[0]).toBeGreaterThan(0)
    expect(totals[0]!).toBeLessThan(totals[1]!)
    expect(totals[1]!).toBeLessThan(totals[2]!)
    expect(totals[2]!).toBeLessThan(totals[3]!)
  })

  it('stays a small part of the picture', () => {
    // Across a month, the keep should not rival the rent.
    const day = 10
    const best = weeklyLiving(stateWith(Math.round(expectedNetWorth(day) * 1.5), day), world, 1)
    expect(best.total * 4).toBeLessThan(MONTHLY_RENT * 0.8)
  })

  it('buys fresh produce only when it can afford to', () => {
    const day = 10
    const poor = weeklyLiving(stateWith(400, day), world, 0)
    const rich = weeklyLiving(stateWith(Math.round(expectedNetWorth(day) * 1.3), day), world, 0)
    expect(poor.lines.some((l) => /peach|apple|squash/.test(l.what))).toBe(false)
    expect(rich.lines.some((l) => /peach|apple|squash/.test(l.what))).toBe(true)
  })

  it('is deterministic, so a rewound week buys the same groceries', () => {
    const s = stateWith(48000, 10)
    expect(weeklyLiving(s, world, 3)).toEqual(weeklyLiving(s, world, 3))
  })
})

describe('the shopping happens weekly and by itself', () => {
  it('falls on every fifth trading day', () => {
    expect(isMarketWeekDay(DAYS_PER_WEEK)).toBe(true)
    expect(isMarketWeekDay(DAYS_PER_WEEK * 2)).toBe(true)
    expect(isMarketWeekDay(1)).toBe(false)
    expect(isMarketWeekDay(0)).toBe(false)
  })

  it('appears in the ledger without the player doing anything', () => {
    const gen = generateGame(4, 'easy', 'Jane')
    const engine = Engine.newGame({
      seed: 4, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
      town: gen.town, world: gen.world, profile: gen.profile,
      townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
    })
    for (let d = 0; d < DAYS_PER_WEEK; d++) {
      engine.startDay()
      engine.endDay()
    }
    const keep = engine.state.ledger.filter((l) => l.kind === 'living')
    expect(keep).toHaveLength(1)
    expect(keep[0]!.amount).toBeLessThan(0)
    expect(keep[0]!.description).toMatch(/your own keep/i)
  })

  it('never takes more than is in the drawer, and never ends the game', () => {
    const gen = generateGame(4, 'easy', 'Jane')
    const engine = Engine.newGame({
      seed: 4, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
      town: gen.town, world: gen.world, profile: gen.profile,
      townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
    })
    engine.startDay()
    ;(engine.state as GameState).cash = 3
    engine.endDay()
    for (let d = 1; d < DAYS_PER_WEEK; d++) {
      engine.startDay()
      engine.endDay()
    }
    expect(engine.state.cash).toBeGreaterThanOrEqual(0)
    // Going hungry is not how you lose the shop; the rent is.
    expect(engine.state.lostReason ?? '').not.toMatch(/keep|food|hungry/i)
  })
})

describe('the expected pace', () => {
  it('starts a month down by the rent and climbs back to the threshold', () => {
    expect(expectedNetWorth(0)).toBe(STARTING_CASH - MONTHLY_RENT)
    expect(expectedNetWorth(DAYS_PER_MONTH)).toBe(STARTING_CASH)
    expect(expectedNetWorth(10)).toBeGreaterThan(expectedNetWorth(0))
  })
})
