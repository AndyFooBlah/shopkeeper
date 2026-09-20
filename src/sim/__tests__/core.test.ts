import { describe, expect, it } from 'vitest'
import { Rng, seedFromString } from '../rng'
import { USD_1880, format, formatColloquial, major, parsePrice } from '../money'
import { addLot, findExpiredLots, peekCost, qtyOf, removeLots } from '../inventory'
import { fairBand, judgePrice, theoreticalUnitCost, acceptanceChance } from '../economy'
import { BASE_RATE, forcedPrice, voluntaryPrice, voluntaryRate } from '../resale'
import { DIFFICULTIES, isRentDay, DAYS_PER_MONTH } from '../config'
import { emptyState } from '../reduce'
import { netWorth, townOpinion } from '../score'
import type { GameState, World } from '../types'

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(42)
    const b = new Rng(42)
    const seqA = Array.from({ length: 50 }, () => a.next())
    const seqB = Array.from({ length: 50 }, () => b.next())
    expect(seqA).toEqual(seqB)
  })

  it('resumes exactly from a captured state', () => {
    const a = new Rng(7)
    for (let i = 0; i < 10; i++) a.next()
    const resumed = Rng.fromState(a.state)
    expect(Array.from({ length: 10 }, () => resumed.next())).toEqual(
      Array.from({ length: 10 }, () => a.next()),
    )
  })

  it('derives stable seeds from strings', () => {
    expect(seedFromString('Jane')).toBe(seedFromString('Jane'))
    expect(seedFromString('Jane')).not.toBe(seedFromString('Josiah'))
  })

  it('respects weights', () => {
    const rng = new Rng(1)
    const counts = { a: 0, b: 0 }
    for (let i = 0; i < 4000; i++) {
      counts[rng.weighted(['a', 'b'] as const, (x) => (x === 'a' ? 9 : 1))]++
    }
    expect(counts.a / 4000).toBeGreaterThan(0.85)
  })
})

describe('money', () => {
  it('formats below and above a major unit', () => {
    expect(format(11)).toBe('11c')
    expect(format(125)).toBe('$1.25')
    expect(format(100)).toBe('$1.00')
    expect(format(-50)).toBe('-50c')
  })

  it('knows period slang', () => {
    expect(formatColloquial(25)).toBe('two bits')
    expect(formatColloquial(26)).toBe('26c')
  })

  it('parses what a player might type', () => {
    expect(parsePrice('25')).toBe(25)
    expect(parsePrice('25c')).toBe(25)
    expect(parsePrice('$1.25')).toBe(125)
    expect(parsePrice('1.25')).toBe(125)
    expect(parsePrice('.50')).toBe(50)
    expect(parsePrice('  $2 ')).toBe(200)
    expect(parsePrice('tuppence')).toBeNull()
    expect(parsePrice('')).toBeNull()
  })

  it('converts major units', () => {
    expect(major(USD_1880, 500)).toBe(50000)
  })
})

function blank(): GameState {
  return emptyState(1, 'medium')
}

const testWorld: World = {
  items: {
    apple: { id: 'apple', name: 'apple', kind: 'raw', unit: 'each', listPrice: 2, tags: [], shelfLifeDays: 5 },
    flour: { id: 'flour', name: 'flour', kind: 'raw', unit: 'lb', listPrice: 3, tags: [] },
    pie: { id: 'pie', name: 'pie', kind: 'finished', unit: 'each', tags: [] },
    oven: { id: 'oven', name: 'oven', kind: 'equipment', unit: 'each', listPrice: 1800, durability: 'sturdy', tags: [] },
  },
  recipes: {
    r_pie: {
      id: 'r_pie', name: 'pie', book: 'baking', hours: 2, equipment: ['oven'],
      inputs: [{ item: 'apple', qty: 4 }, { item: 'flour', qty: 1 }],
      output: { item: 'pie', qty: 2 },
    },
  },
  books: {},
  suppliers: {},
}

describe('inventory', () => {
  it('removes FIFO and reports true cost', () => {
    const s = blank()
    addLot(s, 'apple', { qty: 10, unitCost: 2, acquiredDay: 1 })
    addLot(s, 'apple', { qty: 10, unitCost: 5, acquiredDay: 2 })
    expect(qtyOf(s, 'apple')).toBe(20)

    const { totalCost, removed } = removeLots(s, 'apple', 12)
    expect(removed).toBe(12)
    // 10 at 2c then 2 at 5c, not 12 at an averaged 3.5c
    expect(totalCost).toBe(10 * 2 + 2 * 5)
    expect(qtyOf(s, 'apple')).toBe(8)
  })

  it('peeks cost without consuming', () => {
    const s = blank()
    addLot(s, 'apple', { qty: 5, unitCost: 2, acquiredDay: 1 })
    expect(peekCost(s, 'apple', 3)).toBe(6)
    expect(qtyOf(s, 'apple')).toBe(5)
    expect(peekCost(s, 'apple', 9)).toBeNull()
  })

  it('finds expired lots without removing them', () => {
    const s = blank()
    s.day = 10
    addLot(s, 'apple', { qty: 4, unitCost: 2, acquiredDay: 1, expiresDay: 6 })
    addLot(s, 'apple', { qty: 3, unitCost: 2, acquiredDay: 9, expiresDay: 14 })
    const spoiled = findExpiredLots(s, 10)
    expect(spoiled).toEqual([{ item: 'apple', qty: 4, cost: 8 }])
    // Only the reducer removes stock, or spoilage happens twice over.
    expect(qtyOf(s, 'apple')).toBe(7)
  })
})

describe('economy', () => {
  it('costs a recipe down the tree', () => {
    // 4 apples at 2c + 1 flour at 3c = 11c for 2 pies
    expect(theoreticalUnitCost(testWorld, 'pie')).toBe(6)
    expect(theoreticalUnitCost(testWorld, 'apple')).toBe(2)
  })

  it('centres the fair band on cost plus a margin, never on break-even', () => {
    const cfg = DIFFICULTIES.medium
    const band = fairBand(100, cfg)
    expect(band.low).toBeGreaterThan(band.cost)
    expect(band.low).toBe(130)
    expect(band.high).toBe(160)
  })

  it('judges prices against the band', () => {
    const band = fairBand(100, DIFFICULTIES.medium)
    expect(judgePrice(90, band)).toBe('below_cost')
    expect(judgePrice(110, band)).toBe('cheap')
    expect(judgePrice(145, band)).toBe('fair')
    expect(judgePrice(180, band)).toBe('dear')
    expect(judgePrice(400, band)).toBe('outrageous')
  })

  it('always accepts within the band and decays above it', () => {
    const cfg = DIFFICULTIES.medium
    const band = fairBand(100, cfg)
    expect(acceptanceChance(150, band, cfg)).toBe(1)
    const dear = acceptanceChance(200, band, cfg)
    const outrageous = acceptanceChance(320, band, cfg)
    expect(dear).toBeLessThan(1)
    expect(outrageous).toBeLessThan(dear)
  })

  it('is more forgiving on easy than on hard', () => {
    const band = fairBand(100, DIFFICULTIES.easy)
    const hardBand = fairBand(100, DIFFICULTIES.hard)
    const easyChance = acceptanceChance(250, band, DIFFICULTIES.easy)
    const hardChance = acceptanceChance(250, hardBand, DIFFICULTIES.hard)
    expect(easyChance).toBeGreaterThan(hardChance)
  })
})

describe('resale', () => {
  it('pays more for sturdy things than complex ones', () => {
    expect(BASE_RATE.sturdy).toBeGreaterThan(BASE_RATE.complex)
  })

  it('steps down with each sale inside the window', () => {
    const s = blank()
    s.day = 30
    const cfg = DIFFICULTIES.medium
    expect(voluntaryRate(s, 'standard', 30, cfg)).toBeCloseTo(0.6)
    s.equipmentSaleDays.push(28)
    expect(voluntaryRate(s, 'standard', 30, cfg)).toBeCloseTo(0.5)
    s.equipmentSaleDays.push(29)
    expect(voluntaryRate(s, 'standard', 30, cfg)).toBeCloseTo(0.35)
    s.equipmentSaleDays.push(30)
    expect(voluntaryRate(s, 'standard', 30, cfg)).toBeCloseTo(0.3)
  })

  it('lets a single early correction age out of the window', () => {
    const s = blank()
    const cfg = DIFFICULTIES.medium
    s.equipmentSaleDays.push(2)
    // The day after, the shop still looks like it is liquidating...
    expect(voluntaryRate(s, 'standard', 3, cfg)).toBeCloseTo(0.5)
    // ...but a month on, swapping the wrong machine for the right one is
    // not held against the player.
    expect(voluntaryRate(s, 'standard', 40, cfg)).toBeCloseTo(0.6)
  })

  it('has no ladder on easy', () => {
    const s = blank()
    s.equipmentSaleDays.push(1, 2, 3)
    expect(voluntaryRate(s, 'standard', 4, DIFFICULTIES.easy)).toBeCloseTo(0.6)
  })

  it('pays worse when the landlord sells than when you do', () => {
    const s = blank()
    const voluntary = voluntaryPrice(s, 1000, 'sturdy', 1, DIFFICULTIES.medium)
    expect(voluntary).toBe(700)
    expect(forcedPrice(1000, 0)).toBe(300)
    expect(forcedPrice(1000, 1)).toBe(250)
    expect(forcedPrice(1000, 5)).toBe(200)
    expect(forcedPrice(1000, 0)).toBeLessThan(voluntary)
  })
})

describe('rent calendar', () => {
  it('falls due on the first of each month, day one included', () => {
    // Day one counts: otherwise a player could trade nothing for a month,
    // still hold exactly $500 at the day-20 verdict, and pass.
    expect(isRentDay(1)).toBe(true)
    expect(isRentDay(DAYS_PER_MONTH + 1)).toBe(true)
    expect(isRentDay(DAYS_PER_MONTH * 2 + 1)).toBe(true)
    expect(isRentDay(DAYS_PER_MONTH + 2)).toBe(false)
  })
})

describe('score', () => {
  it('counts stock and equipment, not just the cash drawer', () => {
    const s = blank()
    s.cash = 10000
    addLot(s, 'flour', { qty: 10, unitCost: 3, acquiredDay: 1 })
    s.equipment.push({ item: 'oven', purchasePrice: 1800, purchasedDay: 1 })
    const nw = netWorth(s, testWorld)
    expect(nw.cash).toBe(10000)
    expect(nw.stock).toBe(30)
    expect(nw.equipment).toBe(1800)
    expect(nw.total).toBe(11830)
  })

  it('makes buying equipment net-worth-neutral on the day', () => {
    const s = blank()
    s.cash = 5000
    const before = netWorth(s, testWorld).total
    s.cash -= 1800
    s.equipment.push({ item: 'oven', purchasePrice: 1800, purchasedDay: 1 })
    expect(netWorth(s, testWorld).total).toBe(before)
  })

  it('reads the town opinion from the pricing record', () => {
    const s = blank()
    expect(townOpinion(s)).toBe('unknown')
    s.priceRecord.fair = 10
    expect(townOpinion(s)).toBe('fair')
    s.priceRecord = { below_cost: 0, cheap: 0, fair: 1, dear: 2, outrageous: 7 }
    expect(townOpinion(s)).toBe('swindler')
    s.priceRecord = { below_cost: 8, cheap: 2, fair: 1, dear: 0, outrageous: 0 }
    expect(townOpinion(s)).toBe('fool')
  })
})
