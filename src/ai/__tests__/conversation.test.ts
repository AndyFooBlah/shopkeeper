import { describe, expect, it } from 'vitest'
import { Engine } from '../../sim/engine'
import { generateGame } from '../../content/worldgen'
import { takeTurn } from '../conversation'
import type { ConverseResponse } from '../contract'
import type { GameState } from '../../sim/types'
import { addLot } from '../../sim/inventory'

/** A game with a customer stood at the counter wanting something in stock. */
function counterScene(seed = 5) {
  const gen = generateGame(seed, 'easy', 'Jane')
  const engine = Engine.newGame({
    seed, difficulty: 'easy', playerName: 'Jane', shopName: gen.shopName,
    town: gen.town, world: gen.world, profile: gen.profile,
    townsfolk: gen.townsfolk, startingRecipes: gen.startingRecipes,
  })
  engine.startDay()
  const st = engine.state as GameState
  let c = engine.nextCustomer()
  // Stock whatever the first talker wants, so the scene is about the words.
  while (c) {
    addLot(st, c.wants, { qty: 50, unitCost: 10, acquiredDay: 1 })
    engine.postPrice(c.wants, 30)
    if (engine.currentCustomer) break
    c = engine.nextCustomer()
  }
  return { engine, gen }
}

function mockFetch(body: ConverseResponse | null, ok = true): typeof fetch {
  return (async () =>
    ({
      ok,
      json: async () => body,
    }) as unknown as Response) as unknown as typeof fetch
}

describe('the engine, not the model, decides what happens', () => {
  it('sells on a bare price without any network call at all', async () => {
    const { engine } = counterScene()
    const c = engine.currentCustomer!
    const before = engine.state.cash
    const failIfCalled = (() => {
      throw new Error('the fast path must not reach the network')
    }) as unknown as typeof fetch

    const turn = await takeTurn(engine, '25c', [], { fetchImpl: failIfCalled })
    expect(turn.source).toBe('local')
    expect(turn.sold).toBeDefined()
    expect(engine.state.cash).toBeGreaterThan(before)
    expect(engine.stockOf(c.wants)).toBeLessThan(50)
  })

  it('refuses a price the player never said, however confidently proposed', async () => {
    const { engine } = counterScene()
    const before = engine.state.cash
    const turn = await takeTurn(
      engine,
      'good morning to you',
      [],
      {
        fetchImpl: mockFetch({
          say: 'Then I shall take the lot at a dollar apiece!',
          proposal: { intent: 'agree_sale', qty: 5, unitPrice: 100 },
          politeness: 0,
          source: 'model',
        }),
      },
    )
    // The words still happen; the transaction does not.
    expect(turn.sold).toBeUndefined()
    expect(engine.state.cash).toBe(before)
    expect(turn.lines.some((l) => l.who === 'customer')).toBe(true)
  })

  it('ratifies a price the player did say, and allows a bounded upsell', async () => {
    const { engine } = counterScene()
    const before = engine.state.cash
    const turn = await takeTurn(
      engine,
      'I can let them go at 20c if you take three',
      [],
      {
        fetchImpl: mockFetch({
          say: 'Three at twenty cents? Done.',
          proposal: { intent: 'agree_sale', qty: 3, unitPrice: 20 },
          politeness: 0.5,
          source: 'model',
        }),
      },
    )
    expect(turn.sold).toBeDefined()
    // "if you take three" may talk them up past the two they came in for.
    expect(turn.sold!.qty).toBe(3)
    expect(engine.state.cash).toBe(before + 20 * turn.sold!.qty)
  })

  it('will not let the model talk a customer into an absurd quantity', async () => {
    const { engine } = counterScene()
    const c = engine.currentCustomer!
    const turn = await takeTurn(engine, 'they are 20c', [], {
      fetchImpl: mockFetch({
        say: 'I shall take five hundred!',
        proposal: { intent: 'agree_sale', qty: 500, unitPrice: 20 },
        politeness: 0,
        source: 'model',
      }),
    })
    // Either the purse stopped them or the ceiling did, but five hundred
    // never happens.
    expect(turn.sold?.qty ?? 0).toBeLessThanOrEqual(c.qty * 3)
    expect(turn.sold?.qty ?? 0).toBeLessThan(500)
  })

  it('will not let the model exceed the posted sign board price', async () => {
    const { engine } = counterScene()
    const before = engine.state.cash
    // The board says 30c. The player tries for 99c and the model plays along.
    const turn = await takeTurn(engine, 'they are 99c today', [], {
      fetchImpl: mockFetch({
        say: 'Ninety-nine cents it is!',
        proposal: { intent: 'agree_sale', qty: 1, unitPrice: 99 },
        politeness: 0,
        source: 'model',
      }),
    })
    expect(turn.sold).toBeUndefined()
    expect(engine.state.cash).toBe(before)
  })

  it('records the politeness judgement', async () => {
    const { engine } = counterScene()
    expect(engine.state.politeness).toBe(0)
    await takeTurn(engine, 'and a very good morning to you, madam', [], {
      fetchImpl: mockFetch({
        say: 'And to you!',
        proposal: { intent: 'none' },
        politeness: 1,
        source: 'model',
      }),
    })
    expect(engine.state.politeness).toBeGreaterThan(0)
  })

  it('writes an order into the book', async () => {
    const { engine } = counterScene()
    const turn = await takeTurn(engine, 'I could have them ready by Saturday for 30c', [], {
      fetchImpl: mockFetch({
        say: 'Saturday would suit me very well.',
        proposal: { intent: 'place_order', qty: 2, unitPrice: 30, dueInDays: 4 },
        politeness: 0,
        source: 'model',
      }),
    })
    expect(turn.ordered).toBeDefined()
    expect(engine.state.orders).toHaveLength(1)
    expect(engine.state.orders[0]!.dueDay).toBe(engine.state.day + 4)
  })

  it('keeps playing when the model is unreachable', async () => {
    const { engine } = counterScene()
    const before = engine.state.cash
    const dead = (async () => {
      throw new Error('network down')
    }) as unknown as typeof fetch

    // A price still trades, because the fallback re-reads it deterministically.
    const turn = await takeTurn(engine, 'I could do 20c for you today', [], { fetchImpl: dead })
    expect(turn.source).toBe('fallback')
    expect(engine.state.cash).toBeGreaterThan(before)
  })

  it('does not fall over when the model returns nonsense', async () => {
    const { engine } = counterScene()
    const turn = await takeTurn(engine, 'hello there', [], {
      fetchImpl: mockFetch({
        say: '',
        proposal: { intent: 'none' },
        politeness: 0,
        source: 'model',
      }),
    })
    expect(turn.ended).toBe(false)
    expect(turn.lines.length).toBeGreaterThan(0)
  })
})

describe('the words and the till agree', () => {
  it('sells the quantity the customer said they would take', async () => {
    const { engine } = counterScene(9)
    const c = engine.currentCustomer!
    const before = engine.state.cash
    // A price well above the fair band, but one the customer accepted out loud.
    const turn = await takeTurn(engine, 'two bits each today', [], {
      fetchImpl: mockFetch({
        say: 'Two bits is fair. I will take two of them, please.',
        proposal: { intent: 'agree_sale', qty: 2, unitPrice: 25 },
        politeness: 0.5,
        source: 'model',
      }),
    })
    // Before this fix the demand curve re-judged the price and sold one,
    // while the transcript still read "I will take two".
    expect(turn.sold?.qty).toBe(2)
    expect(engine.state.cash).toBe(before + 50)
    expect(c).toBeDefined()
  })

  it('still refuses an outrageous price however agreeable the customer sounds', async () => {
    const { engine } = counterScene(9)
    const before = engine.state.cash
    // The board is 30c and cost is 10c, so 30c is the ceiling anyway; remove
    // the board so only the fairness guard is left standing.
    const c = engine.currentCustomer!
    engine.removePrice(c.wants)
    const turn = await takeTurn(engine, 'they are five dollars each', [], {
      fetchImpl: mockFetch({
        say: 'Five dollars? Delighted!',
        proposal: { intent: 'agree_sale', qty: 1, unitPrice: 500 },
        politeness: 1,
        source: 'model',
      }),
    })
    expect(turn.sold).toBeUndefined()
    expect(engine.state.cash).toBe(before)
  })
})
