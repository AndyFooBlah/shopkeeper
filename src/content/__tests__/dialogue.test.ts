import { describe, expect, it } from 'vitest'
import { bareNoun, describeQty, passiveMiss, passiveSale } from '../dialogue'
import type { ItemDef } from '../../sim/types'

const pie: ItemDef = { id: 'p', name: 'apple pie', plural: 'apple pies', kind: 'finished', unit: 'each', tags: [] }
const beans: ItemDef = { id: 'b', name: 'dried beans', kind: 'raw', unit: 'lb', tags: [] }
const flour: ItemDef = { id: 'f', name: 'milled flour', kind: 'finished', unit: 'lb', tags: [] }
const calico: ItemDef = { id: 'c', name: 'calico', kind: 'raw', unit: 'yard', tags: [] }
const bucket: ItemDef = { id: 'k', name: 'wooden bucket', kind: 'finished', unit: 'each', tags: [] }

describe('quantities read like English', () => {
  it('pluralises things sold by the piece', () => {
    expect(describeQty(pie, 1)).toBe('1 apple pie')
    expect(describeQty(pie, 2)).toBe('2 apple pies')
    expect(describeQty(bucket, 3)).toBe('3 wooden buckets')
  })

  it('does not pluralise mass nouns', () => {
    // These produced "dried beanss" and "milled flours" on screen before.
    expect(describeQty(beans, 4)).toBe('4 lb of dried beans')
    expect(describeQty(flour, 2)).toBe('2 lb of milled flour')
    expect(bareNoun(beans)).toBe('dried beans')
    expect(bareNoun(flour)).toBe('milled flour')
  })

  it('pluralises the unit where the unit takes one', () => {
    expect(describeQty(calico, 1)).toBe('1 yard of calico')
    expect(describeQty(calico, 6)).toBe('6 yards of calico')
  })
})

describe('scripted exchanges', () => {
  it('reads as a complete little transaction', () => {
    const lines = passiveSale(1, 'Mrs Pascoe', pie, 2, 2, 25)
    expect(lines[0]!.who).toBe('customer')
    expect(lines.some((l) => l.text.includes('2 apple pies'))).toBe(true)
    expect(lines.some((l) => l.who === 'shopkeeper' && /50c|four bits/.test(l.text))).toBe(true)
  })

  it('says so when the shelf is short', () => {
    const lines = passiveSale(2, 'Mr Boone', pie, 5, 2, 25)
    expect(lines.some((l) => l.who === 'shopkeeper' && l.text.includes('only 2 apple pies'))).toBe(true)
  })

  it('never produces a double plural or an unfilled slot', () => {
    for (let seed = 0; seed < 25; seed++) {
      for (const item of [beans, flour, pie, calico, bucket]) {
        const all = [
          ...passiveSale(seed, 'A', item, 5, 2, 30),
          ...passiveMiss(seed, item, 'not_stocked'),
          ...passiveMiss(seed, item, 'too_dear', 30),
          ...passiveMiss(seed, item, 'cannot_afford', 30),
        ]
        for (const line of all) {
          expect(line.text, line.text).not.toMatch(/ss\b/)
          expect(line.text).not.toContain('{')
        }
      }
    }
  })

  it('is deterministic for a seed', () => {
    expect(passiveSale(7, 'A', pie, 2, 2, 25)).toEqual(passiveSale(7, 'A', pie, 2, 2, 25))
  })
})

describe('the ledger names goods the same way the customers do', () => {
  it('does not double-pluralise a mass noun in an accounts line', async () => {
    const { emptyState, applyEvent } = await import('../../sim/reduce')
    const world = {
      items: {
        beans: { id: 'beans', name: 'dried beans', kind: 'raw', unit: 'lb', tags: [] },
        pie: { id: 'pie', name: 'apple pie', plural: 'apple pies', kind: 'finished', unit: 'each', tags: [] },
      },
      recipes: {}, books: {}, suppliers: {},
    } as unknown as import('../../sim/types').World

    const s = emptyState(1, 'easy')
    s.day = 1
    const { addLot } = await import('../../sim/inventory')
    addLot(s, 'beans', { qty: 20, unitCost: 5, acquiredDay: 1 })
    addLot(s, 'pie', { qty: 5, unitCost: 10, acquiredDay: 1 })

    applyEvent(s, world, { t: 'sale_made', customer: 'c1', item: 'beans', qty: 11, unitPrice: 7, cogs: 55 })
    applyEvent(s, world, { t: 'sale_made', customer: 'c1', item: 'pie', qty: 2, unitPrice: 30, cogs: 20 })

    const lines = s.ledger.map((l) => l.description)
    // "Sold 11 dried beanss" shipped to screen before this test existed.
    expect(lines[0]).toBe('Sold 11 lb of dried beans')
    expect(lines[1]).toBe('Sold 2 apple pies')
    for (const line of lines) expect(line).not.toMatch(/ss\b/)
  })
})
