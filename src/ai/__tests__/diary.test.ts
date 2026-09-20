import { describe, expect, it } from 'vitest'
import { Engine } from '../../sim/engine'
import { generateGame } from '../../content/worldgen'
import { draftDiary, factsToProse, gatherDay } from '../diary'
import { addLot } from '../../sim/inventory'
import type { GameState } from '../../sim/types'

function played(seed = 31) {
  const gen = generateGame(seed, 'easy', 'Jane')
  const engine = Engine.newGame({
    seed, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
    town: gen.town, world: gen.world, profile: gen.profile,
    townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
  })
  engine.startDay()
  const st = engine.state as GameState
  const first = st.todaysArrivals[0]
  if (first) {
    addLot(st, first.wants, { qty: 40, unitCost: 5, acquiredDay: 1 })
    engine.postPrice(first.wants, 8)
  }
  let c = engine.nextCustomer()
  let g = 60
  while (c && g-- > 0) {
    if (engine.stockOf(c.wants) > 0) engine.quote(8)
    else engine.turnAway()
    c = engine.nextCustomer()
  }
  engine.endDay()
  return engine
}

describe('the day, gathered from the log', () => {
  it('counts what actually happened', () => {
    const engine = played()
    const f = gatherDay(engine, 1)
    expect(f.day).toBe(1)
    expect(f.rentPaid).toBeGreaterThan(0)
    expect(f.sales + f.turnedAway).toBeGreaterThan(0)
    expect(f.worth).toBeGreaterThan(0)
  })

  it('writes a truthful plain account with no invention', () => {
    const engine = played()
    const prose = factsToProse(gatherDay(engine, 1), engine.state.shopName)
    expect(prose).toContain('Paid the rent')
    expect(prose).toContain(engine.state.shopName)
    expect(prose).not.toContain('undefined')
    expect(prose).not.toContain('NaN')
  })

  it('says so plainly when nothing sold', () => {
    const gen = generateGame(2, 'easy', 'Jane')
    const engine = Engine.newGame({
      seed: 2, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
      town: gen.town, world: gen.world, profile: gen.profile,
      townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
    })
    engine.startDay()
    engine.endDay()
    expect(factsToProse(gatherDay(engine, 1), 'The Shop')).toContain('Not a single sale')
  })
})

describe('drafting the entry', () => {
  it('uses the model when it answers', async () => {
    const engine = played()
    const fetchImpl = (async () => ({
      ok: true,
      json: async () => ({ text: 'A long day. Sold a little, and my feet ache.' }),
    })) as unknown as typeof fetch
    const { text, source } = await draftDiary(engine, 1, { fetchImpl })
    expect(source).toBe('model')
    expect(text).toContain('my feet ache')
  })

  it('falls back to the plain account rather than leaving the page blank', async () => {
    const engine = played()
    const dead = (async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    const { text, source } = await draftDiary(engine, 1, { fetchImpl: dead })
    expect(source).toBe('facts')
    expect(text.length).toBeGreaterThan(20)
    expect(text).toContain('Paid the rent')
  })

  it('rejects an empty or trivial model reply and keeps the facts', async () => {
    const engine = played()
    const thin = (async () => ({ ok: true, json: async () => ({ text: 'ok' }) })) as unknown as typeof fetch
    const { source } = await draftDiary(engine, 1, { fetchImpl: thin })
    expect(source).toBe('facts')
  })

  it('is the only journal the player can edit', () => {
    const engine = played()
    engine.writeDiary(1, 'I would rather remember it my way.')
    expect(engine.state.diary[1]).toBe('I would rather remember it my way.')
    // And it survives a save.
    const restored = Engine.restore(engine.save(), engine.world)
    expect(restored.state.diary[1]).toBe('I would rather remember it my way.')
  })
})
