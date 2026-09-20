import { describe, expect, it } from 'vitest'
import { CATEGORIES, categoryOf, shelfItems } from '../categories'
import { generateGame } from '../worldgen'
import type { ItemDef } from '../../sim/types'

const item = (over: Partial<ItemDef>): ItemDef => ({
  id: 'x', name: 'x', kind: 'raw', unit: 'lb', tags: [], ...over,
})

describe('shelving', () => {
  it('puts made goods on their own shelf', () => {
    expect(categoryOf(item({ kind: 'finished', tags: ['baking'] }))).toBe('Made and ready')
  })

  it('sorts raw goods onto sensible shelves', () => {
    expect(categoryOf(item({ tags: ['grain', 'baking'] }))).toBe('Food and baking')
    expect(categoryOf(item({ tags: ['cloth'] }))).toBe('Cloth and notions')
    expect(categoryOf(item({ tags: ['metal'] }))).toBe('Iron and hardware')
    expect(categoryOf(item({ tags: ['tallow'] }))).toBe('Tallow and soap')
    expect(categoryOf(item({ tags: ['wood'] }))).toBe('Timber')
    expect(categoryOf(item({ tags: ['nonsense'] }))).toBe('Other goods')
  })
})

describe('the back room list is stable', () => {
  it('does not move a row because a quantity changed', () => {
    const gen = generateGame(9, 'easy', 'Jane')
    const ids = Object.values(gen.world.items).filter((i) => i.kind !== 'equipment').map((i) => i.id)

    const first = shelfItems(gen.world, ids, [], [])
    // Stock arriving in a different order must not reshuffle the shelves.
    const shuffled = [...ids].reverse()
    const second = shelfItems(gen.world, shuffled, [], [])

    for (const c of CATEGORIES) {
      expect(second[c].map((i) => i.id), c).toEqual(first[c].map((i) => i.id))
    }
  })

  it('keeps listing a good that has sold out', () => {
    const gen = generateGame(9, 'easy', 'Jane')
    const recipe = Object.values(gen.world.recipes)[0]!
    // Nothing in stock at all, but the recipe is known.
    const shelves = shelfItems(gen.world, [], [], [recipe.id])
    const listed = CATEGORIES.flatMap((c) => shelves[c].map((i) => i.id))
    for (const input of recipe.inputs) expect(listed).toContain(input.item)
    expect(listed).toContain(recipe.output.item)
  })

  it('never lists equipment among the goods', () => {
    const gen = generateGame(9, 'easy', 'Jane')
    const ids = Object.keys(gen.world.items)
    const shelves = shelfItems(gen.world, ids, [], [])
    for (const c of CATEGORIES) {
      for (const i of shelves[c]) expect(i.kind).not.toBe('equipment')
    }
  })

  it('lists each good exactly once', () => {
    const gen = generateGame(9, 'easy', 'Jane')
    const ids = Object.keys(gen.world.items)
    const shelves = shelfItems(gen.world, ids, ids, Object.keys(gen.world.recipes))
    const all = CATEGORIES.flatMap((c) => shelves[c].map((i) => i.id))
    expect(new Set(all).size).toBe(all.length)
  })
})
