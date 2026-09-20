import { describe, expect, it } from 'vitest'
import { Engine } from '../../sim/engine'
import { generateGame } from '../../content/worldgen'
import { draftDiary } from '../../ai/diary'

/**
 * The diary writes itself whether or not anybody opens it.
 *
 * The drafting used to live inside the diary panel, so an entry only appeared
 * if the player happened to click that tab. A child who never did finished the
 * month with an empty journal — and the journal is the thing worth keeping.
 * These test the rule the hook enforces, without a DOM.
 */
function playedDays(days: number, seed = 88) {
  const gen = generateGame(seed, 'easy', 'Jane')
  const engine = Engine.newGame({
    seed, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
    town: gen.town, world: gen.world, profile: gen.profile,
    townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
  })
  for (let d = 0; d < days; d++) {
    engine.startDay()
    let c = engine.nextCustomer()
    while (c) {
      engine.turnAway()
      c = engine.nextCustomer()
    }
    engine.endDay()
    if (engine.state.status === 'lost') break
  }
  return engine
}

const offline = (() => {
  throw new Error('no network')
}) as unknown as typeof fetch

describe('writing up the day', () => {
  it('produces an entry for a closed day without anyone asking', async () => {
    const engine = playedDays(1)
    expect(engine.state.diary[1]).toBeUndefined()

    const { text } = await draftDiary(engine, 1, { fetchImpl: offline })
    engine.writeDiary(1, text)

    expect(engine.state.diary[1]).toBeDefined()
    expect(engine.state.diary[1]!.length).toBeGreaterThan(20)
  })

  it('writes something truthful even with no model reachable', async () => {
    const engine = playedDays(1)
    const { text, source } = await draftDiary(engine, 1, { fetchImpl: offline })
    expect(source).toBe('facts')
    expect(text).toContain('Paid the rent')
  })

  it('survives being saved and reloaded', async () => {
    const engine = playedDays(3)
    for (const day of [1, 2, 3]) {
      const { text } = await draftDiary(engine, day, { fetchImpl: offline })
      engine.writeDiary(day, text)
    }
    const restored = Engine.restore(engine.save(), engine.world)
    expect(Object.keys(restored.state.diary)).toHaveLength(3)
    expect(restored.state.diary[2]).toBe(engine.state.diary[2])
  })

  it('drops entries written after the point rewound to, and keeps the rest', async () => {
    // Written as they are in play: each evening, as that day closes.
    const gen = generateGame(88, 'easy', 'Jane')
    const engine = Engine.newGame({
      seed: 88, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
      town: gen.town, world: gen.world, profile: gen.profile,
      townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
    })
    for (let d = 0; d < 5; d++) {
      engine.startDay()
      let c = engine.nextCustomer()
      while (c) {
        engine.turnAway()
        c = engine.nextCustomer()
      }
      engine.endDay()
      const { text } = await draftDiary(engine, engine.state.day, { fetchImpl: offline })
      engine.writeDiary(engine.state.day, text)
    }
    expect(Object.keys(engine.state.diary)).toHaveLength(5)

    engine.rewindTo(2)
    // The snapshot is taken as a day closes, which is BEFORE that evening's
    // entry is written -- so day 2's own entry goes with the rewind and the
    // hook writes it again. Earlier evenings survive.
    expect(engine.state.diary[5]).toBeUndefined()
    expect(engine.state.diary[3]).toBeUndefined()
    expect(engine.state.diary[2]).toBeUndefined()
    expect(engine.state.diary[1]).toBeDefined()
  })

  it('each entry is about its own day', async () => {
    const engine = playedDays(2)
    const one = await draftDiary(engine, 1, { fetchImpl: offline })
    const two = await draftDiary(engine, 2, { fetchImpl: offline })
    // Rent falls on day one and not on day two, so the two differ.
    expect(one.text).toContain('Paid the rent')
    expect(two.text).not.toContain('Paid the rent')
  })
})
