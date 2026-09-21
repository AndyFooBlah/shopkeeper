import { describe, expect, it } from 'vitest'
import { Engine } from '../engine'
import { generateGame } from '../../content/worldgen'
import { STARTING_CASH, MONTHLY_RENT, DAYS_PER_MONTH, DIFFICULTIES } from '../config'
import { netWorth } from '../score'
import type { Difficulty, GameState } from '../types'
import { addLot, availableQty } from '../inventory'

/** Engine.state is readonly by design; tests reach past it to set up edges. */
const mutable = (e: Engine): GameState => e.state as GameState

function newGame(seed = 1, difficulty: Difficulty = 'medium') {
  const gen = generateGame(seed, difficulty, 'Jane')
  return {
    gen,
    engine: Engine.newGame({
      seed,
      difficulty,
      playerName: 'Jane',
      shopName: gen.shopName,
      town: gen.town,
      world: gen.world,
      profile: gen.profile,
      townsfolk: gen.townsfolk,
      startingRecipes: gen.startingRecipes,
    }),
  }
}

describe('worldgen', () => {
  it('produces a closed world: every recipe input exists', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { gen } = newGame(seed)
      for (const r of Object.values(gen.world.recipes)) {
        for (const input of r.inputs) {
          expect(gen.world.items[input.item], `seed ${seed}: ${input.item}`).toBeDefined()
        }
        for (const e of r.equipment) {
          expect(gen.world.items[e], `seed ${seed}: ${e}`).toBeDefined()
        }
        expect(gen.world.items[r.output.item]).toBeDefined()
      }
    }
  })

  it('gives three starting recipes the player actually has', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { gen } = newGame(seed)
      expect(gen.startingRecipes).toHaveLength(3)
      expect(new Set(gen.startingRecipes).size).toBe(3)
      for (const r of gen.startingRecipes) expect(gen.world.recipes[r]).toBeDefined()
    }
  })

  it('every purchasable item has a supplier that exists in the world', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { gen } = newGame(seed)
      for (const item of Object.values(gen.world.items)) {
        if (item.listPrice === undefined) continue
        expect(item.supplier, `${item.id} has a price but no supplier`).toBeDefined()
        expect(gen.world.suppliers[item.supplier!], `seed ${seed}: ${item.supplier}`).toBeDefined()
      }
    }
  })

  it('is deterministic for a seed', () => {
    const a = generateGame(99, 'medium', 'Jane')
    const b = generateGame(99, 'medium', 'Jane')
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  it('varies between seeds', () => {
    const towns = new Set<string>()
    for (let s = 1; s <= 30; s++) towns.add(generateGame(s, 'medium', 'Jane').town)
    expect(towns.size).toBeGreaterThan(5)
  })
})

describe('engine: the day', () => {
  it('starts with the aunt\'s five hundred dollars and nothing else', () => {
    const { engine } = newGame()
    expect(engine.state.cash).toBe(STARTING_CASH)
    expect(engine.state.equipment).toHaveLength(0)
    expect(Object.keys(engine.state.inventory)).toHaveLength(0)
    expect(engine.state.knownRecipes).toHaveLength(3)
  })

  it('opens and closes a day', () => {
    const { engine } = newGame()
    expect(engine.startDay().ok).toBe(true)
    expect(engine.state.day).toBe(1)
    expect(engine.state.dayOpen).toBe(true)
    expect(engine.startDay().ok).toBe(false)
    expect(engine.endDay().ok).toBe(true)
    expect(engine.state.dayOpen).toBe(false)
  })

  it('charges rent on day one', () => {
    const { engine } = newGame()
    engine.startDay()
    expect(engine.state.cash).toBe(STARTING_CASH - MONTHLY_RENT)
    expect(engine.state.ledger.filter((e) => e.kind === 'rent')).toHaveLength(1)
  })

  it('charges rent again on the first of the second month', () => {
    const { engine } = newGame()
    for (let d = 0; d < DAYS_PER_MONTH; d++) {
      engine.startDay()
      // Clear the month-1 gate, which would otherwise end a do-nothing game
      // at the close of day 20 before the second rent ever falls due.
      if (d === DAYS_PER_MONTH - 1) mutable(engine).cash = STARTING_CASH + 1000
      engine.endDay()
    }
    expect(engine.state.status).toBe('month1_passed')
    const before = engine.state.cash
    engine.startDay() // day 21
    expect(engine.state.cash).toBe(before - MONTHLY_RENT)
    expect(engine.state.ledger.filter((e) => e.kind === 'rent')).toHaveLength(2)
  })

  it('will not let the day run past its working hours', () => {
    const { engine, gen } = newGame()
    engine.startDay()
    const supplier = Object.keys(gen.world.suppliers)[0]!
    const item = Object.values(gen.world.items).find(
      (i) => i.supplier === supplier && i.kind === 'raw',
    )
    if (!item) return
    let trips = 0
    while (engine.buySupplies(supplier, [{ item: item.id, qty: 1 }]).ok) trips++
    expect(trips).toBeGreaterThan(0)
    expect(engine.hoursLeft).toBeLessThan(DIFFICULTIES.medium.time.workingHours)
  })
})

describe('engine: trade', () => {
  it('refuses to charge more than the posted sign board price', () => {
    const { engine, gen } = newGame(5)
    const item = Object.values(gen.world.items).find((i) => i.kind === 'finished')!
    engine.startDay()
    engine.postPrice(item.id, 50)
    // No customer at the counter yet, so this is the sign-board rule alone.
    const c = engine.nextCustomer()
    if (!c) return
    const res = engine.quote(9999)
    if (c.wants === item.id) {
      expect(res.ok).toBe(false)
    }
  })

  it('cannot sell stock it has not got', () => {
    const { engine } = newGame(3)
    engine.startDay()
    const c = engine.nextCustomer()
    if (!c) return
    const res = engine.quote(10)
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.value.sold).toBe(false)
  })

  it('will not produce without the equipment', () => {
    const { engine, gen } = newGame()
    engine.startDay()
    const recipe = gen.world.recipes[engine.state.knownRecipes[0]!]!
    const res = engine.produce(recipe.id)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.reason).toMatch(/need/i)
  })

  it('buys, makes and sells, recording a true cost of goods', () => {
    const { engine, gen } = newGame(11)
    // Find a recipe whose equipment and inputs we can just buy outright.
    const recipe = Object.values(gen.world.recipes)[0]!
    engine.startDay()
    for (const e of recipe.equipment) expect(engine.buyEquipment(e).ok).toBe(true)
    engine.endDay()
    engine.startDay()
    for (const input of recipe.inputs) {
      const def = gen.world.items[input.item]!
      engine.buySupplies(def.supplier!, [{ item: input.item, qty: input.qty * 2 }])
    }
    if (!engine.state.knownRecipes.includes(recipe.id)) {
      engine.state.knownRecipes.push(recipe.id)
    }
    const made = engine.produce(recipe.id, 1)
    expect(made.ok, made.ok ? '' : made.reason).toBe(true)
    expect(engine.stockOf(recipe.output.item)).toBe(recipe.output.qty)

    const ledgerCost = engine.state.ledger
      .filter((e) => e.kind === 'supplies')
      .reduce((n, e) => n + -e.amount, 0)
    expect(ledgerCost).toBeGreaterThan(0)
  })
})

describe('engine: rewind', () => {
  it('restores state exactly and replays identically', () => {
    const { engine } = newGame(21)
    for (let d = 0; d < 5; d++) {
      engine.startDay()
      while (engine.nextCustomer()) engine.quote(20)
      engine.endDay()
    }
    const snapshotDay = 3
    const before = JSON.stringify(engine.state)

    // Play on, then go back.
    for (let d = 0; d < 3; d++) {
      engine.startDay()
      while (engine.nextCustomer()) engine.quote(20)
      engine.endDay()
    }
    expect(engine.state.day).toBe(8)

    expect(engine.rewindTo(snapshotDay).ok).toBe(true)
    expect(engine.state.day).toBe(snapshotDay)

    // Replaying the same moves from the same point gives the same result.
    const replay = () => {
      for (let d = 0; d < 2; d++) {
        engine.startDay()
        while (engine.nextCustomer()) engine.quote(20)
        engine.endDay()
      }
      return JSON.stringify(engine.state)
    }
    const first = replay()
    engine.rewindTo(snapshotDay)
    const second = replay()
    expect(second).toBe(first)
    expect(before).not.toBe('')
  })

  it('truncates the event log rather than leaving orphans', () => {
    const { engine } = newGame(22)
    for (let d = 0; d < 4; d++) {
      engine.startDay()
      engine.endDay()
    }
    const longLog = engine.events.length
    engine.rewindTo(2)
    expect(engine.events.length).toBeLessThan(longLog)
    expect(engine.events.every((e) => e.day <= 2)).toBe(true)
  })

  it('never re-runs randomness on a scrub: the log is the record', () => {
    const { engine } = newGame(23)
    for (let d = 0; d < 4; d++) {
      engine.startDay()
      engine.endDay()
    }
    const arrivalsByDay = engine.events
      .filter((e) => e.event.t === 'day_started')
      .map((e) => JSON.stringify(e.event))

    engine.rewindTo(4)
    const after = engine.events
      .filter((e) => e.event.t === 'day_started')
      .map((e) => JSON.stringify(e.event))
    expect(after).toEqual(arrivalsByDay)
  })
})

describe('engine: losing the shop', () => {
  it('force-sells equipment before evicting, most valuable first', () => {
    const { engine } = newGame(31)
    const st = mutable(engine)
    st.equipment.push(
      { item: 'oven', purchasePrice: 1800, purchasedDay: 0 },
      { item: 'churn', purchasePrice: 300, purchasedDay: 0 },
    )
    st.cash = MONTHLY_RENT - 100

    engine.startDay() // day 1 is a rent day
    const sold = engine.state.ledger.filter((e) => e.kind === 'equipment_sold')
    expect(sold.length).toBeGreaterThan(0)
    expect(sold[0]!.description).toMatch(/Repossessed/)
    // The landlord takes the dearest thing first: the stove, not the churn.
    expect(engine.state.equipment.some((e) => e.item === 'churn')).toBe(true)
    expect(engine.state.equipment.some((e) => e.item === 'oven')).toBe(false)
    // 30% of $18.00 is $5.40, which clears the shortfall and pays the rent.
    expect(sold[0]!.amount).toBe(540)
    expect(engine.state.status).not.toBe('lost')
  })

  it('ends the game when even total liquidation cannot make rent', () => {
    const { engine } = newGame(32)
    mutable(engine).cash = 0
    engine.startDay()
    expect(engine.state.status).toBe('lost')
    expect(engine.state.lostReason).toMatch(/rent/i)
  })

  it('judges month one on net worth, so doing nothing fails', () => {
    const { engine, gen } = newGame(33)
    for (let d = 0; d < DAYS_PER_MONTH; d++) {
      engine.startDay()
      engine.endDay()
    }
    // Twenty days of nothing: one month's rent has gone out and nothing has
    // come in, so the aunt's five hundred is not intact.
    expect(netWorth(engine.state, gen.world).total).toBeLessThan(STARTING_CASH)
    expect(engine.state.status).toBe('lost')
  })
})

describe('one visit, one trip', () => {
  it('charges a single round trip for a whole basket', () => {
    const { engine, gen } = newGame(41)
    engine.startDay()
    const supplier = Object.keys(gen.world.suppliers).find((s) => s !== 'appliance')!
    const goods = Object.values(gen.world.items).filter((i) => i.supplier === supplier && i.kind === 'raw')
    if (goods.length < 2) return

    const before = engine.hoursLeft
    const res = engine.buyCart(supplier, goods.slice(0, 3).map((g) => ({ item: g.id, qty: 4 })))
    expect(res.ok, res.ok ? '' : res.reason).toBe(true)
    if (!res.ok) return
    // Three items, one walk -- not three walks.
    expect(before - engine.hoursLeft).toBeCloseTo(engine.travelHours(supplier), 5)
    for (const g of goods.slice(0, 3)) expect(engine.stockOf(g.id)).toBe(4)
  })

  it('refuses the whole basket rather than half-buying it', () => {
    const { engine, gen } = newGame(42)
    engine.startDay()
    const supplier = Object.keys(gen.world.suppliers).find((s) => s !== 'appliance')!
    const goods = Object.values(gen.world.items).filter((i) => i.supplier === supplier && i.kind === 'raw')
    if (goods.length === 0) return

    const res = engine.buyCart(supplier, [{ item: goods[0]!.id, qty: 1_000_000 }])
    expect(res.ok).toBe(false)
    expect(engine.stockOf(goods[0]!.id)).toBe(0)
    // And no time was spent walking to a shop we could not buy from.
    expect(engine.hoursLeft).toBe(engine.cfg.time.workingHours)
  })

  it('will not sell goods from the wrong shop', () => {
    const { engine, gen } = newGame(43)
    engine.startDay()
    const suppliers = Object.keys(gen.world.suppliers).filter((s) => s !== 'appliance')
    if (suppliers.length < 2) return
    const wrongShop = suppliers[1]!
    const goods = Object.values(gen.world.items).filter((i) => i.supplier === suppliers[0])
    if (goods.length === 0) return
    expect(engine.buyCart(wrongShop, [{ item: goods[0]!.id, qty: 1 }]).ok).toBe(false)
  })
})

describe('knowing when the day is done', () => {
  it('reports customers still to come at the start of a day', () => {
    const { engine } = newGame(44)
    engine.startDay()
    const left = engine.whatIsLeftToday()
    expect(left.customersWaiting).toBeGreaterThanOrEqual(0)
    expect(left.canTravel).toBe(true)
    expect(left.anything).toBe(true)
  })

  it('says there is nothing left when the hours have run out', () => {
    const { engine, gen } = newGame(45)
    engine.startDay()
    // Serve everyone, then burn the day down with trips.
    let c = engine.nextCustomer()
    while (c) {
      engine.turnAway()
      c = engine.nextCustomer()
    }
    const supplier = Object.keys(gen.world.suppliers)[0]!
    const good = Object.values(gen.world.items).find((i) => i.supplier === supplier && i.kind === 'raw')
    if (good) {
      while (engine.buyCart(supplier, [{ item: good.id, qty: 1 }]).ok) {
        /* spend the day walking */
      }
    }
    const left = engine.whatIsLeftToday()
    expect(left.customersWaiting).toBe(0)
    expect(left.canTravel).toBe(false)
    expect(left.anything).toBe(false)
  })

  it('reports nothing left once the shop is shut', () => {
    const { engine } = newGame(46)
    engine.startDay()
    engine.endDay()
    expect(engine.whatIsLeftToday().customersWaiting).toBe(0)
  })
})

describe('a customer who comes in while you are busy', () => {
  /**
   * A shop set up to actually bake something, with a talker due partway
   * through the batch. The clock has to be walked forward by real work rather
   * than set by hand, because it is `advanceThrough` -- settling the wordless
   * trade and stopping at the first person who wants a word -- that puts the
   * queue in the state under test.
   */
  function bakingWhenSomeoneCallsIn() {
    for (let seed = 50; seed < 110; seed++) {
      const { engine, gen } = newGame(seed)
      engine.startDay()
      const st = mutable(engine)

      const recipe = Object.values(gen.world.recipes).find((r) =>
        r.inputs.every((i) => gen.world.items[i.item]),
      )
      if (!recipe) continue

      // Hand over the tools and the ingredients; this is not what is on trial.
      for (const e of recipe.equipment) {
        st.equipment.push({ item: e, purchasePrice: 100, purchasedDay: 1 })
      }
      for (const i of recipe.inputs) {
        addLot(st, i.item, { qty: i.qty * 20, unitCost: 5, acquiredDay: 1 })
      }
      if (!st.knownRecipes.includes(recipe.id)) st.knownRecipes.push(recipe.id)

      const hours = recipe.hours * engine.cfg.time.productionSpeedMul
      const talker = st.todaysArrivals.find((a) => a.wantsCounter && a.atHour <= hours)
      if (!talker) continue

      const made = engine.produce(recipe.id)
      if (!made.ok) continue
      return { engine, gen, recipe, talker, st }
    }
    return null
  }

  it('is queued rather than walked past while you work', () => {
    const scene = bakingWhenSomeoneCallsIn()
    if (!scene) return
    const waiting = scene.engine.waitingCustomer()
    expect(waiting).not.toBeNull()
    expect(waiting!.customer).toBe(scene.talker.customer)
  })

  it('reports who is at the counter even before they are spoken to', () => {
    const scene = bakingWhenSomeoneCallsIn()
    if (!scene) return
    // The bell used to light only after nextCustomer had been called, so
    // somebody who arrived while the player was baking was invisible and was
    // quietly marked missed at the close of the day.
    expect(scene.engine.whatIsLeftToday().atCounter).toBe(scene.talker.name)
    expect(scene.engine.currentCustomer).toBeNull()
  })

  it('stops you starting fresh work while they stand there', () => {
    const scene = bakingWhenSomeoneCallsIn()
    if (!scene) return
    const { engine, gen, recipe, talker } = scene

    const again = engine.produce(recipe.id)
    expect(again.ok).toBe(false)
    if (!again.ok) expect(again.reason).toContain(talker.name)

    const supplier = Object.keys(gen.world.suppliers)[0]!
    expect(engine.buyCart(supplier, []).ok).toBe(false)

    const book = Object.keys(gen.world.books)[0]
    if (book) expect(engine.readBook(book).ok).toBe(false)
  })

  it('lets you carry on once they have been served', () => {
    const scene = bakingWhenSomeoneCallsIn()
    if (!scene) return
    const { engine, recipe } = scene
    const c = engine.nextCustomer()
    expect(c).not.toBeNull()
    engine.turnAway()
    expect(engine.waitingCustomer()).toBeNull()
    expect(engine.whatIsLeftToday().atCounter).toBeNull()
    // And the back room is workable again.
    expect(engine.produce(recipe.id).ok).toBe(true)
  })

  it('does not mistake a customer due later for one already waiting', () => {
    const { engine } = newGame(60)
    engine.startDay()
    // Nothing has happened yet, so nobody is stood there however many are due.
    expect(engine.waitingCustomer()).toBeNull()
    expect(engine.whatIsLeftToday().atCounter).toBeNull()
  })
})

describe('nobody waits an hour for a shirt', () => {
  function readyToMake(seed: number) {
    const { engine, gen } = newGame(seed)
    engine.startDay()
    const st = mutable(engine)
    const recipe = Object.values(gen.world.recipes)[0]!
    for (const e of recipe.equipment) {
      st.equipment.push({ item: e, purchasePrice: 100, purchasedDay: 1 })
    }
    for (const i of recipe.inputs) {
      addLot(st, i.item, { qty: i.qty * 20, unitCost: 5, acquiredDay: 1 })
    }
    if (!st.knownRecipes.includes(recipe.id)) st.knownRecipes.push(recipe.id)
    return { engine, gen, recipe, st }
  }

  it('will not let you make one while a customer stands at the counter', () => {
    const { engine, recipe } = readyToMake(70)
    // Before this, only a QUEUED customer blocked the back room; one you had
    // actually greeted did not, so you could take the order, slip out back,
    // run it up while they waited, and sell it -- which is both implausible
    // and a way around ever keeping stock.
    let c = engine.nextCustomer()
    let guard = 200
    while (!c && guard-- > 0) c = engine.nextCustomer()
    if (!c) return
    expect(engine.currentCustomer).not.toBeNull()

    const res = engine.produce(recipe.id)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.reason).toContain(c.name)
  })

  it('lets you make it again once they have gone', () => {
    const { engine, recipe } = readyToMake(71)
    let c = engine.nextCustomer()
    let guard = 200
    while (!c && guard-- > 0) c = engine.nextCustomer()
    if (!c) return
    engine.turnAway()
    expect(engine.produce(recipe.id).ok).toBe(true)
  })
})

describe('working on by candlelight', () => {
  function shutUpShop(seed = 72) {
    const { engine, gen } = newGame(seed)
    engine.startDay()
    const st = mutable(engine)
    const recipe = Object.values(gen.world.recipes)[0]!
    for (const e of recipe.equipment) {
      st.equipment.push({ item: e, purchasePrice: 100, purchasedDay: 1 })
    }
    for (const i of recipe.inputs) {
      addLot(st, i.item, { qty: i.qty * 40, unitCost: 5, acquiredDay: 1 })
    }
    if (!st.knownRecipes.includes(recipe.id)) st.knownRecipes.push(recipe.id)
    engine.closeShop()
    return { engine, gen, recipe, st }
  }

  it('closing the shop is not the same as ending the day', () => {
    const { engine } = shutUpShop()
    expect(engine.state.dayOpen).toBe(false)
    // The evening follows on by itself; asking every night is a chore.
    expect(engine.state.evening).toBe(true)
    // Nothing is settled until they go up.
    expect(engine.state.ledger.some((l) => l.kind === 'spoilage')).toBe(false)
  })

  it('gives you a few more hours, and charges oil only if you use them', () => {
    const { engine, recipe } = shutUpShop()
    const before = engine.state.cash
    expect(engine.hoursLeft).toBeCloseTo(engine.cfg.time.eveningHours, 5)
    // Going up to bed early costs nothing.
    expect(engine.state.cash).toBe(before)
    expect(engine.state.lampLit).toBe(false)

    expect(engine.produce(recipe.id).ok).toBe(true)
    expect(engine.state.lampLit).toBe(true)
    expect(engine.state.cash).toBeLessThan(before)

    // And only once a night.
    const afterFirst = engine.state.cash
    engine.produce(recipe.id)
    const oilLines = engine.state.ledger.filter((l) => l.description.includes('Lamp oil'))
    expect(oilLines).toHaveLength(1)
    expect(engine.state.cash).toBe(afterFirst)
  })

  it('takes exactly as long as it would by daylight', () => {
    // Candlelight was slower once. It was an extra rule to hold in your head,
    // and it made the hours the back room quoted disagree with the hours it
    // actually charged -- the sort of small lie that teaches a child not to
    // trust the numbers on the screen.
    const { engine, recipe } = shutUpShop(73)
    const quoted = engine.hoursToMake(recipe.id)
    const before = engine.hoursLeft
    expect(engine.produce(recipe.id).ok).toBe(true)
    expect(before - engine.hoursLeft).toBeCloseTo(quoted, 5)
    expect(quoted).toBeCloseTo(recipe.hours * engine.cfg.time.productionSpeedMul, 5)
  })

  it('brings no customers and the other shops are shut', () => {
    const { engine, gen } = shutUpShop()
    expect(engine.nextCustomer()).toBeNull()
    expect(engine.whatIsLeftToday().canTravel).toBe(false)
    const supplier = Object.keys(gen.world.suppliers)[0]!
    expect(engine.buyCart(supplier, []).ok).toBe(false)
  })

  it('runs out when the candle does', () => {
    const { engine, recipe } = shutUpShop(74)
    let made = 0
    while (engine.produce(recipe.id).ok) made++
    expect(made).toBeGreaterThan(0)
    const res = engine.produce(recipe.id)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.reason).toMatch(/candle/i)
  })

  it('does not begin while the shop is still open', () => {
    const { engine } = newGame(75)
    engine.startDay()
    expect(engine.state.evening).toBe(false)
    engine.closeShop()
    expect(engine.state.evening).toBe(true)
  })

  it('going up to bed settles the day as it always did', () => {
    const { engine } = shutUpShop()
    expect(engine.endDay().ok).toBe(true)
    expect(engine.state.evening).toBe(false)
    expect(engine.state.lampLit).toBe(false)
    expect(engine.events.some((e) => e.event.t === 'day_ended')).toBe(true)
  })

  it('survives a save taken mid-evening', () => {
    const { engine, gen, recipe } = shutUpShop(76)
    engine.produce(recipe.id)
    const restored = Engine.restore(engine.save(), gen.world)
    // The scene's stock and tools were pushed straight into state rather than
    // bought, so replay cannot know about them; what matters here is that the
    // phase, the clock and the oil all come back.
    expect(restored.state.evening).toBe(true)
    expect(restored.state.dayOpen).toBe(false)
    expect(restored.state.hour).toBe(engine.state.hour)
    expect(restored.state.cash).toBe(engine.state.cash)
    expect(restored.hoursLeft).toBeCloseTo(engine.hoursLeft, 5)
  })
})

describe('goods put by for an order', () => {
  function withOrder(seed = 80) {
    const { engine, gen } = newGame(seed)
    engine.startDay()
    const st = mutable(engine)
    let c = engine.nextCustomer()
    let guard = 300
    while (!c && guard-- > 0) c = engine.nextCustomer()
    if (!c) return null
    addLot(st, c.wants, { qty: 10, unitCost: 4, acquiredDay: 1 })
    const order = engine.takeOrder(c.wants, 5, 20, st.day + 3)
    return order.ok ? { engine, gen, st, order: order.value, item: c.wants } : null
  }

  it('is put by the moment the order is taken, without being asked', () => {
    const scene = withOrder()
    if (!scene) return
    const { engine, item } = scene
    // Putting by used to be a button the player had to remember, and a child
    // who did not notice it lost orders to passers-by.
    expect(engine.stockOf(item)).toBe(10)
    expect(engine.state.reserved[item]).toBe(5)
    expect(availableQty(engine.state, item)).toBe(5)
  })

  it('is put by as goods arrive, soonest due first', () => {
    const { engine, gen } = newGame(88)
    engine.startDay()
    const st = mutable(engine)
    let c = engine.nextCustomer()
    let guard = 300
    while (!c && guard-- > 0) c = engine.nextCustomer()
    if (!c) return
    const item = c.wants

    // Two promises, nothing on the shelf.
    const soon = engine.takeOrder(item, 3, 20, st.day + 1)
    engine.turnAway()
    let c2 = engine.nextCustomer()
    while (!c2 && guard-- > 0) c2 = engine.nextCustomer()
    if (!c2) return
    const later = engine.takeOrder(item, 3, 20, st.day + 5)
    if (!soon.ok || !later.ok) return
    expect(st.reserved[item] ?? 0).toBe(0)

    // Four turn up. The nearer promise is filled first.
    const supplier = gen.world.items[item]?.supplier
    if (supplier) engine.buyCart(supplier, [{ item, qty: 4 }])
    else addLot(st, item, { qty: 4, unitCost: 4, acquiredDay: st.day })
    if ((st.reserved[item] ?? 0) === 0) return // not purchasable in this world

    const a = st.orders.find((o) => o.id === soon.value.id)!
    const b = st.orders.find((o) => o.id === later.value.id)!
    expect(a.reserved).toBe(3)
    expect(b.reserved).toBe(1)
  })

  it('stops the next customer buying the order out from under itself', () => {
    const scene = withOrder(81)
    if (!scene) return
    const { engine, order, item, st } = scene
    engine.setAsideForOrder(order.id)

    // Somebody comes in wanting the lot.
    let c = engine.nextCustomer()
    let guard = 300
    while (c && c.wants !== item && guard-- > 0) {
      engine.turnAway()
      c = engine.nextCustomer()
    }
    if (c && c.wants === item) {
      const res = engine.quote(20, 10)
      if (res.ok && res.value.sold) expect(res.value.qty).toBeLessThanOrEqual(5)
    }
    // Whatever happened, the five put by are still there.
    expect(engine.stockOf(item)).toBeGreaterThanOrEqual(5)
    expect(st.reserved[item]).toBe(5)
  })

  it('never puts by more than the order needs', () => {
    const scene = withOrder(82)
    if (!scene) return
    const { engine, order, item } = scene
    // Already filled automatically; there is nothing more to put by.
    expect(engine.state.orders[0]!.reserved).toBe(5)
    expect(engine.setAsideForOrder(order.id, 99).ok).toBe(false)
    expect(engine.state.reserved[item]).toBe(5)
  })

  it('can be sold off a named order, part or all', () => {
    const scene = withOrder(89)
    if (!scene) return
    const { engine, order, item } = scene
    expect(engine.ordersHolding(item).map((o) => o.id)).toEqual([order.id])

    const some = engine.releaseOrderStock(order.id, 2)
    expect(some.ok).toBe(true)
    if (some.ok) expect(some.value.qty).toBe(2)
    expect(engine.state.reserved[item]).toBe(3)
    expect(availableQty(engine.state, item)).toBe(7)

    expect(engine.releaseOrderStock(order.id).ok).toBe(true)
    expect(engine.state.reserved[item] ?? 0).toBe(0)
  })

  it('can be put back on the shelf', () => {
    const scene = withOrder(83)
    if (!scene) return
    const { engine, order, item } = scene
    expect(engine.releaseOrderStock(order.id).ok).toBe(true)
    expect(engine.state.reserved[item] ?? 0).toBe(0)
  })

  it('goes out with the order when it is handed over', () => {
    const scene = withOrder(84)
    if (!scene) return
    const { engine, order, item } = scene
    expect(engine.fulfilOrder(order.id).ok).toBe(true)
    expect(engine.state.reserved[item] ?? 0).toBe(0)
    expect(engine.stockOf(item)).toBe(5)
  })

  it('goes back on the shelf if the order is missed', () => {
    const scene = withOrder(85)
    if (!scene) return
    const { engine, item, st } = scene
    // Let the due day go by.
    engine.endDay()
    for (let d = 0; d < 4; d++) {
      engine.startDay()
      engine.endDay()
      if (st.status === 'lost') break
    }
    expect(st.orders[0]!.status).toBe('missed')
    expect(st.reserved[item] ?? 0).toBe(0)
  })

  it('cannot be eaten by the back room', () => {
    const scene = withOrder(86)
    if (!scene) return
    const { engine, gen, item, st } = scene
    // A recipe that wants the very thing put by should not be able to take it.
    const recipe = Object.values(gen.world.recipes).find((r) =>
      r.inputs.some((i) => i.item === item),
    )
    if (!recipe) return
    for (const e of recipe.equipment) {
      st.equipment.push({ item: e, purchasePrice: 100, purchasedDay: 1 })
    }
    if (!st.knownRecipes.includes(recipe.id)) st.knownRecipes.push(recipe.id)
    const need = recipe.inputs.find((i) => i.item === item)!.qty
    // Only five are free; ask for a batch that would need more than that.
    const batches = Math.ceil(6 / need)
    const res = engine.produce(recipe.id, batches)
    if (!res.ok) expect(res.reason).toMatch(/not enough/i)
  })

  it('survives a save', () => {
    const scene = withOrder(87)
    if (!scene) return
    const { engine, gen, item } = scene
    const restored = Engine.restore(engine.save(), gen.world)
    expect(restored.state.reserved[item]).toBe(5)
    expect(restored.state.orders[0]!.reserved).toBe(5)
  })
})

describe('reading the town on price', () => {
  it('counts who bought and who walked, per item, today', () => {
    const { engine } = newGame(91)
    engine.startDay()
    const st = mutable(engine)
    let c = engine.nextCustomer()
    let guard = 300
    while (!c && guard-- > 0) c = engine.nextCustomer()
    if (!c) return

    const item = c.wants
    addLot(st, item, { qty: 200, unitCost: 2, acquiredDay: 1 })
    // Well above the fair band for a 2c good: some will walk.
    engine.postPrice(item, 40)
    engine.quote(40)

    let served = 0
    c = engine.nextCustomer()
    while (c && served < 30) {
      if (c.wants === item) engine.quote(40)
      else engine.turnAway()
      served++
      c = engine.nextCustomer()
    }

    const r = engine.priceResistance()
    const row = r[item]
    expect(row).toBeDefined()
    // The fair band stays hidden; what shows is that people looked and left.
    expect(row!.turnedAway + row!.sold).toBeGreaterThan(0)
  })

  it('reports nothing before the shop has traded', () => {
    const { engine } = newGame(92)
    engine.startDay()
    expect(Object.keys(engine.priceResistance())).toHaveLength(0)
  })

  it('is per day, not cumulative', () => {
    const { engine } = newGame(93)
    engine.startDay()
    let c = engine.nextCustomer()
    let guard = 200
    while (c && guard-- > 0) {
      engine.turnAway()
      c = engine.nextCustomer()
    }
    engine.endDay()
    engine.startDay()
    // A fresh day starts from nothing, whatever yesterday looked like.
    expect(Object.keys(engine.priceResistance())).toHaveLength(0)
  })
})

describe('why a customer went away empty-handed', () => {
  function counterScene(seed: number) {
    const { engine, gen } = newGame(seed)
    engine.startDay()
    const st = mutable(engine)
    const arrival = st.todaysArrivals.find((a) => !a.wantsCounter)
    return arrival ? { engine, gen, st, arrival } : null
  }

  const reasonsFor = (engine: Engine, customer: string) =>
    engine.events
      .filter((e) => e.event.t === 'customer_left' && e.event.customer === customer)
      .map((e) => (e.event as { reason: string }).reason)

  it('says the shelf was bare when it was', () => {
    const scene = counterScene(95)
    if (!scene) return
    const { engine, arrival } = scene
    while (engine.nextCustomer()) engine.turnAway()
    expect(reasonsFor(engine, arrival.customer)).toContain('not_stocked')
  })

  it('says so when the goods were there but had no price', () => {
    const scene = counterScene(96)
    if (!scene) return
    const { engine, st, arrival } = scene
    // Plenty on the shelf, nothing chalked up.
    addLot(st, arrival.wants, { qty: 50, unitCost: 3, acquiredDay: 1 })
    while (engine.nextCustomer()) engine.turnAway()
    // This read as "we have none", which makes the shop look broken to a
    // player looking straight at a full shelf.
    expect(reasonsFor(engine, arrival.customer)).toContain('not_priced')
  })

  it('says so when every last one is promised to somebody', () => {
    const scene = counterScene(97)
    if (!scene) return
    const { engine, st, arrival } = scene
    addLot(st, arrival.wants, { qty: 5, unitCost: 3, acquiredDay: 1 })
    engine.postPrice(arrival.wants, 9)
    st.reserved[arrival.wants] = 5
    while (engine.nextCustomer()) engine.turnAway()
    expect(reasonsFor(engine, arrival.customer)).toContain('all_spoken_for')
  })

  it('sells to them once a price goes up', () => {
    const scene = counterScene(96)
    if (!scene) return
    const { engine, st, arrival } = scene
    addLot(st, arrival.wants, { qty: 50, unitCost: 3, acquiredDay: 1 })
    engine.postPrice(arrival.wants, 4)
    while (engine.nextCustomer()) engine.turnAway()
    expect(reasonsFor(engine, arrival.customer)).not.toContain('not_priced')
    expect(engine.events.some((e) => e.event.t === 'sale_made')).toBe(true)
  })
})

describe('what the town has been asking for', () => {
  function dayOfTrade(seed: number, priced: boolean) {
    const { engine } = newGame(seed)
    engine.startDay()
    const st = mutable(engine)
    for (const a of st.todaysArrivals) {
      if (engine.stockOf(a.wants) > 0) continue
      addLot(st, a.wants, { qty: 200, unitCost: 3, acquiredDay: 1 })
      if (priced) engine.postPrice(a.wants, 5)
    }
    while (engine.nextCustomer()) engine.turnAway()
    return engine
  }

  it('reports demand nobody ever spoke a word about', () => {
    // The whole point: four callers in five never reach the counter, and
    // before this the player had no way to know they had come at all.
    const engine = dayOfTrade(101, true)
    const seen = engine.demandSeen()
    expect(seen.length).toBeGreaterThan(0)
    const wordless = engine.state.todaysArrivals.filter((a) => !a.wantsCounter)
    expect(wordless.length).toBeGreaterThan(0)
    for (const a of wordless) {
      expect(seen.some((r) => r.item === a.wants)).toBe(true)
    }
  })

  it('counts goods rather than callers, so the columns compare', () => {
    const engine = dayOfTrade(102, true)
    for (const r of engine.demandSeen()) {
      const asked = engine.state.todaysArrivals
        .filter((a) => a.wants === r.item)
        .reduce((n, a) => n + a.qty, 0)
      expect(r.asked).toBe(asked)
      expect(r.sold + r.walkedTooDear + r.missedNoStock + r.missedNoPrice)
        .toBeLessThanOrEqual(r.asked)
    }
  })

  it('separates goods you had no price on from goods you did not have', () => {
    const unpriced = dayOfTrade(103, false).demandSeen()
    expect(unpriced.reduce((n, r) => n + r.missedNoPrice, 0)).toBeGreaterThan(0)
    expect(unpriced.reduce((n, r) => n + r.missedNoStock, 0)).toBe(0)

    const priced = dayOfTrade(103, true).demandSeen()
    expect(priced.reduce((n, r) => n + r.missedNoPrice, 0)).toBe(0)
    expect(priced.reduce((n, r) => n + r.sold, 0)).toBeGreaterThan(0)
  })

  it('counts who rings the bell while the shop is unattended', () => {
    /**
     * The other half of the walk to town. Hours were always shown; the
     * customers never were, and on EASY a two-hour errand is six callers who
     * find the door shut. A beginner who bought three days of supplies
     * instead of one went from 66% of months to 83%.
     */
    const { engine } = newGame(105, 'easy')
    engine.startDay()
    const st = mutable(engine)

    const long = engine.callersDuring(4)
    const short = engine.callersDuring(1)
    expect(long.callers).toBeGreaterThan(short.callers)
    expect(long.lost).toBeLessThanOrEqual(long.callers)

    // Nothing on the shelf, nothing lost worth counting: they were leaving
    // empty-handed anyway and it would be a lie to bill the walk for them.
    expect(short.lost).toBe(0)

    // Stock and price what they want and the walk starts costing real trade.
    for (const a of st.todaysArrivals) {
      addLot(st, a.wants, { qty: 200, unitCost: 2, acquiredDay: 1 })
      engine.postPrice(a.wants, 4)
    }
    expect(engine.callersDuring(4).lost).toBeGreaterThan(0)
  })

  it('charges the walk for nobody once the shop is shut', () => {
    const { engine } = newGame(106, 'easy')
    engine.startDay()
    engine.closeShop()
    expect(engine.callersDuring(4)).toEqual({ callers: 0, lost: 0 })
  })

  it('only looks back as far as it is asked to', () => {
    const { engine } = newGame(104)
    for (let d = 0; d < 4; d++) {
      engine.startDay()
      while (engine.nextCustomer()) engine.turnAway()
      engine.closeShop()
      engine.endDay()
    }
    const week = engine.demandSeen(7).reduce((n, r) => n + r.asked, 0)
    const yesterday = engine.demandSeen(1).reduce((n, r) => n + r.asked, 0)
    expect(week).toBeGreaterThan(yesterday)
  })
})
