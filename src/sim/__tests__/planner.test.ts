import { describe, expect, it } from 'vitest'
import { planToMake, planTotals } from '../planner'
import { emptyState } from '../reduce'
import { addLot } from '../inventory'
import { DIFFICULTIES } from '../config'
import type { GameState, World } from '../types'

const cfg = { ...DIFFICULTIES.medium, time: { ...DIFFICULTIES.medium.time, productionSpeedMul: 1 } }

const world: World = {
  items: {
    apple: { id: 'apple', name: 'apple', kind: 'raw', unit: 'each', listPrice: 2, supplier: 'farm', tags: [] },
    flour: { id: 'flour', name: 'flour', kind: 'raw', unit: 'lb', listPrice: 3, supplier: 'grocer', tags: [] },
    sugar: { id: 'sugar', name: 'sugar', kind: 'raw', unit: 'lb', listPrice: 8, supplier: 'grocer', tags: [] },
    wheat: { id: 'wheat', name: 'wheat', kind: 'raw', unit: 'lb', listPrice: 2, supplier: 'grocer', tags: [] },
    meal: { id: 'meal', name: 'milled meal', kind: 'finished', unit: 'lb', tags: [] },
    cake: { id: 'cake', name: 'seed cake', kind: 'finished', unit: 'each', tags: [] },
    pie: { id: 'pie', name: 'apple pie', plural: 'apple pies', kind: 'finished', unit: 'each', tags: [] },
    oven: { id: 'oven', name: 'cook stove', kind: 'equipment', unit: 'each', listPrice: 1800, supplier: 'appliance', tags: [] },
    mill: { id: 'mill', name: 'hand mill', kind: 'equipment', unit: 'each', listPrice: 500, supplier: 'appliance', tags: [] },
  },
  recipes: {
    r_pie: {
      id: 'r_pie', name: 'apple pie', book: 'baking', hours: 2, equipment: ['oven'],
      inputs: [{ item: 'apple', qty: 4 }, { item: 'flour', qty: 1 }, { item: 'sugar', qty: 1 }],
      output: { item: 'pie', qty: 2 },
    },
    r_meal: {
      id: 'r_meal', name: 'milled meal', book: 'milling', hours: 2, equipment: ['mill'],
      inputs: [{ item: 'wheat', qty: 6 }],
      output: { item: 'meal', qty: 5 },
    },
    r_cake: {
      id: 'r_cake', name: 'seed cake', book: 'baking', hours: 3, equipment: ['oven'],
      inputs: [{ item: 'meal', qty: 2 }, { item: 'sugar', qty: 1 }],
      output: { item: 'cake', qty: 1 },
    },
  },
  books: {}, suppliers: {},
}

function shop(stock: Record<string, number> = {}, reserved: Record<string, number> = {}): GameState {
  const s = emptyState(1, 'medium')
  s.day = 1
  for (const [item, qty] of Object.entries(stock)) {
    addLot(s, item, { qty, unitCost: 1, acquiredDay: 1 })
  }
  s.reserved = { ...reserved }
  return s
}

describe('what you would need', () => {
  it('works out the batches and what they yield', () => {
    const plan = planToMake(shop(), world, cfg, 'r_pie', 5)!
    // Pies come two to a batch, so five means three batches and six pies.
    expect(plan.batches).toBe(3)
    expect(plan.yield).toBe(6)
    expect(plan.hours).toBe(6)
  })

  it('subtracts what is already on the shelf', () => {
    const plan = planToMake(shop({ apple: 5, flour: 10 }), world, cfg, 'r_pie', 2)!
    const apples = plan.requirements.find((r) => r.item === 'apple')!
    expect(apples.need).toBe(4)
    expect(apples.have).toBe(4)
    expect(apples.short).toBe(0)

    const flour = plan.requirements.find((r) => r.item === 'flour')!
    expect(flour.short).toBe(0)

    const sugar = plan.requirements.find((r) => r.item === 'sugar')!
    expect(sugar.short).toBe(1)
    expect(sugar.cost).toBe(8)
  })

  it('does not spend goods that are put by for an order', () => {
    // Ten apples on the shelf, eight of them promised to somebody.
    const plan = planToMake(shop({ apple: 10 }, { apple: 8 }), world, cfg, 'r_pie', 2)!
    const apples = plan.requirements.find((r) => r.item === 'apple')!
    expect(apples.have).toBe(2)
    expect(apples.short).toBe(2)
  })

  it('groups the shortfall the way you would buy it', () => {
    const plan = planToMake(shop(), world, cfg, 'r_pie', 2)!
    const farm = plan.bySupplier.find((s) => s.supplier === 'farm')!
    const grocer = plan.bySupplier.find((s) => s.supplier === 'grocer')!
    expect(farm.lines).toEqual([{ item: 'apple', qty: 4 }])
    expect(grocer.lines).toHaveLength(2) // flour and sugar, one trip
    expect(plan.totalCost).toBe(4 * 2 + 3 + 8)
  })

  it('names equipment you have not got', () => {
    const plan = planToMake(shop(), world, cfg, 'r_pie', 2)!
    expect(plan.missingEquipment).toEqual(['oven'])
  })

  it('costs nothing when the shelf already covers it', () => {
    const plan = planToMake(shop({ apple: 40, flour: 40, sugar: 40 }), world, cfg, 'r_pie', 4)!
    expect(plan.totalCost).toBe(0)
    expect(plan.bySupplier).toHaveLength(0)
  })
})

describe('inputs that must be made first', () => {
  it('follows the chain down to what can actually be bought', () => {
    // Cakes need meal, and meal cannot be bought — only milled from wheat.
    const plan = planToMake(shop(), world, cfg, 'r_cake', 2)!
    const meal = plan.requirements.find((r) => r.item === 'meal')!
    expect(meal.mustBeMade).toBe(true)
    expect(plan.alsoMake).toHaveLength(1)
    expect(plan.alsoMake[0]!.recipe).toBe('r_meal')

    const totals = planTotals(plan)
    const grocer = totals.bySupplier.find((s) => s.supplier === 'grocer')!
    // Two cakes need four meal, which is one milling batch of six wheat,
    // plus two sugar for the cakes themselves.
    expect(grocer.lines.find((l) => l.item === 'wheat')!.qty).toBe(6)
    expect(grocer.lines.find((l) => l.item === 'sugar')!.qty).toBe(2)
    expect(totals.missingEquipment.sort()).toEqual(['mill', 'oven'])
    expect(totals.hours).toBe(plan.hours + plan.alsoMake[0]!.hours)
  })

  it('counts the shelf once, not once per level', () => {
    // Enough meal already: no milling, no wheat.
    const plan = planToMake(shop({ meal: 10, sugar: 10 }), world, cfg, 'r_cake', 2)!
    expect(plan.alsoMake).toHaveLength(0)
    expect(planTotals(plan).cost).toBe(0)
  })

  it('cannot be sent round in a circle', () => {
    const loopy: World = {
      ...world,
      recipes: {
        a: { id: 'a', name: 'a', book: 'b', hours: 1, equipment: [], inputs: [{ item: 'cake', qty: 1 }], output: { item: 'pie', qty: 1 } },
        b: { id: 'b', name: 'b', book: 'b', hours: 1, equipment: [], inputs: [{ item: 'pie', qty: 1 }], output: { item: 'cake', qty: 1 } },
      },
    }
    const plan = planToMake(shop(), loopy, cfg, 'a', 1)
    expect(plan).not.toBeNull()
    expect(() => planTotals(plan!)).not.toThrow()
  })
})

describe('the hours are the hours', () => {
  it('does not change after dark', () => {
    // Candlelight used to be slower. It was one more rule to hold, and it
    // made the figure the back room quoted disagree with the figure charged.
    const plan = planToMake(shop(), world, cfg, 'r_pie', 2)!
    expect(plan.hours).toBe(2 * 1)
  })
})
