import { describe, expect, it } from 'vitest'
import { Engine } from '../engine'
import { generateGame } from '../../content/worldgen'
import { isSaveFile, readSave, summarise, writeSave, clearSave } from '../save'
import { DAYS_PER_MONTH } from '../config'
import type { GameState } from '../types'

function play(seed = 12, days = 7) {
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
      if (engine.stockOf(c.wants) > 0) engine.quote(20)
      else engine.turnAway()
      c = engine.nextCustomer()
    }
    engine.endDay()
    if (engine.state.status === 'lost') break
  }
  return { engine, gen }
}

/** A localStorage stand-in for the node test environment. */
function fakeStorage(): Storage {
  const map = new Map<string, string>()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size
    },
  } as Storage
}

describe('a game survives being put down', () => {
  it('restores to exactly the state it was saved in', () => {
    const { engine, gen } = play()
    const before = JSON.stringify(engine.state)
    const save = engine.save()

    const restored = Engine.restore(save, gen.world)
    expect(JSON.stringify(restored.state)).toBe(before)
  })

  it('carries on identically after a restore', () => {
    const { engine, gen } = play()
    const save = engine.save()

    const playOn = (e: Engine) => {
      for (let d = 0; d < 3; d++) {
        e.startDay()
        let c = e.nextCustomer()
        while (c) {
          e.turnAway()
          c = e.nextCustomer()
        }
        e.endDay()
      }
      return JSON.stringify(e.state)
    }

    const restored = Engine.restore(save, gen.world)
    // The rng resumes where it left off, so the same days happen.
    expect(playOn(restored)).toBe(playOn(engine))
  })

  it('can be rewound immediately after restoring', () => {
    const { engine, gen } = play()
    const restored = Engine.restore(engine.save(), gen.world)
    expect(restored.rewindPoints.length).toBeGreaterThan(1)
    expect(restored.rewindTo(3).ok).toBe(true)
    expect(restored.state.day).toBe(3)
  })

  it('counts rewinds outside the rewound state, so going back is not forgotten', () => {
    const { engine } = play()
    expect(engine.rewindCount).toBe(0)
    engine.rewindTo(5)
    engine.rewindTo(3)
    expect(engine.rewindCount).toBe(2)
    // And the count survives a save/load cycle.
    expect(engine.save().rewinds).toBe(2)
  })

  it('round-trips through storage', () => {
    const storage = fakeStorage()
    const { engine, gen } = play()
    expect(writeSave(engine.save(), storage)).toBe(true)
    const loaded = readSave(storage)
    expect(loaded).not.toBeNull()
    expect(isSaveFile(loaded)).toBe(true)
    const restored = Engine.restore(loaded!, gen.world)
    expect(JSON.stringify(restored.state)).toBe(JSON.stringify(engine.state))
    clearSave(storage)
    expect(readSave(storage)).toBeNull()
  })

  it('summarises a save for the title screen', () => {
    const { engine } = play(12, 4)
    const s = summarise(engine.save())
    expect(s.playerName).toBe('Jane')
    expect(s.day).toBe(4)
    expect(s.difficulty).toBe('easy')
  })

  it('degrades to "no save" rather than throwing when storage refuses', () => {
    const hostile = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage
    const { engine } = play()
    expect(writeSave(engine.save(), hostile)).toBe(false)
    expect(readSave(hostile)).toBeNull()
    expect(() => clearSave(hostile)).not.toThrow()
  })

  it('rejects junk rather than loading it', () => {
    const storage = fakeStorage()
    storage.setItem('shopkeeper.save.v1', '{"v":99,"nope":true}')
    expect(readSave(storage)).toBeNull()
    storage.setItem('shopkeeper.save.v1', 'not json at all')
    expect(readSave(storage)).toBeNull()
  })

  it('replays a whole month without drifting', () => {
    const { engine, gen } = play(21, DAYS_PER_MONTH)
    const restored = Engine.restore(engine.save(), gen.world)
    const a = engine.state as GameState
    const b = restored.state as GameState
    expect(b.cash).toBe(a.cash)
    expect(b.ledger.length).toBe(a.ledger.length)
    expect(b.day).toBe(a.day)
    expect(b.status).toBe(a.status)
  })
})
