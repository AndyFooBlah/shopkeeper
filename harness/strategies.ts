import { Engine } from '../src/sim/engine'
import { generateGame } from '../src/content/worldgen'
import { DIFFICULTIES, GAME_LENGTH_DAYS, DAYS_PER_MONTH } from '../src/sim/config'
import { displayCost } from '../src/sim/economy'
import { netWorth } from '../src/sim/score'
import type { Difficulty, ItemId } from '../src/sim/types'
import type { Minor } from '../src/sim/money'

/**
 * Scripted players for the calibration harness.
 *
 * These exist to answer questions the design cannot answer by inspection:
 * is Easy actually easy for any reasonable approach, is Hard actually hard,
 * and is one product line always the winning answer (design.md 14.3)?
 */

export interface RunResult {
  seed: number
  difficulty: Difficulty
  strategy: string
  survivedDays: number
  passedMonth1: boolean
  lost: boolean
  lostReason?: string
  finalNetWorth: Minor
  month1NetWorth: Minor
  revenue: Minor
  sales: number
  refusals: number
  missedCustomers: number
  /** Which trade the bot settled into, for the dominance check. */
  focus?: string
  firstSaleDay?: number
}

export interface Strategy {
  name: string
  /** Multiplier on ingredient cost when posting a price. */
  markup: number
  /** Will it spend capital on equipment? */
  invests: boolean
  /** Days of listening before committing to a trade. */
  listenDays: number
  /** How many product lines it will run at once. */
  lines: number
  /**
   * Where its sense of what the town wants comes from.
   *
   * `log` is perfect knowledge: every arrival, every day, tallied. `board` is
   * the "What people ask for" panel — every arrival, but only the last week,
   * which is what the game now actually shows a player. `served` is the
   * blindfold: you remember the people you personally spoke to, and since
   * most trade is wordless that is roughly one caller in five.
   */
  reads?: 'log' | 'board' | 'served'
  /** Chance of chalking up a price for something in stock, each day. */
  pricesReliably?: number
  /** Does it sit up and work after dark? */
  worksEvenings?: boolean
  /** Days of supplies bought per trip. Fewer means more walking. */
  stockDays?: number
  /** Does it rank trades by margin per hour, or just by who asked most? */
  ranksByMargin?: boolean
}

/** The defaults are a competent player's habits. A beginner overrides them. */
const COMPETENT = {
  reads: 'log' as const,
  pricesReliably: 1,
  worksEvenings: true,
  stockDays: 3,
  ranksByMargin: true,
}

/** The window the "What people ask for" panel defaults to. */
const BOARD_DAYS = 7

export const STRATEGIES: Strategy[] = [
  /**
   * How a child actually plays, near enough, ignoring every hint the shop
   * gives them.
   *
   * Reads the demand board but nothing else: forgets to chalk up a price
   * about a third of the time, goes to bed rather than working on, walks to
   * town every single morning for one day of supplies, runs one line, and
   * picks it by who asked most rather than by what pays. If EASY is not
   * winnable like this then it is not easy, whatever the competent bots
   * manage.
   */
  {
    name: 'novice', markup: 1.45, invests: true, listenDays: 4, lines: 1,
    reads: 'board', pricesReliably: 0.65, worksEvenings: false,
    stockDays: 1, ranksByMargin: false,
  },
  /**
   * The same beginner, taking the two hints the shop now puts in front of
   * them: the sign board's warning about goods with no price chalked up, and
   * the town screen's count of who called while they were out. Still does not
   * work evenings and still cannot read a margin.
   *
   * The gap between this and `novice` is what the warnings are worth.
   */
  {
    name: 'learner', markup: 1.45, invests: true, listenDays: 4, lines: 1,
    reads: 'board', pricesReliably: 0.92, worksEvenings: false,
    stockDays: 3, ranksByMargin: false,
  },
  /**
   * A beginner before any of it existed: no demand board, no warnings.
   *
   * Kept in the sweep as a tripwire. It won 0% of months on EASY, which is
   * why the board exists; if it ever starts passing, the numbers have gone
   * soft somewhere and the rest of the curve is not to be trusted.
   */
  {
    name: 'blindfolded', markup: 1.45, invests: true, listenDays: 4, lines: 1,
    reads: 'served', pricesReliably: 0.65, worksEvenings: false,
    stockDays: 1, ranksByMargin: false,
  },
  { name: 'sensible', markup: 1.45, invests: true, listenDays: 3, lines: 2 },
  { name: 'diligent', markup: 1.45, invests: true, listenDays: 2, lines: 4 },
  { name: 'eager', markup: 1.45, invests: true, listenDays: 0, lines: 2 },
  { name: 'greedy', markup: 3.0, invests: true, listenDays: 3, lines: 2 },
  { name: 'giveaway', markup: 1.0, invests: true, listenDays: 3, lines: 2 },
  { name: 'timid', markup: 1.45, invests: false, listenDays: 3, lines: 1 },
  { name: 'idle', markup: 1.45, invests: false, listenDays: 999, lines: 0 },
]

export function runGame(
  seed: number,
  difficulty: Difficulty,
  rawStrategy: Strategy,
  days = GAME_LENGTH_DAYS,
  /**
   * Handed the finished engine, for callers that want the shop rather than
   * the scoreline -- a save file to load in the browser, say.
   *
   * A callback rather than a field on RunResult: the sweep builds tens of
   * thousands of these and must not keep an engine alive for each one.
   */
  capture?: (engine: Engine) => void,
): RunResult {
  const strategy = { ...COMPETENT, ...rawStrategy }
  // A cheap deterministic wobble, for habits a beginner keeps imperfectly.
  let rollCount = 0
  const roll = () => {
    rollCount += 1
    const x = Math.sin(seed * 7919 + rollCount * 104729) * 10000
    return x - Math.floor(x)
  }
  const gen = generateGame(seed, difficulty, 'Jane')
  const cfg = DIFFICULTIES[difficulty]
  const engine = Engine.newGame({
    seed,
    difficulty,
    playerName: 'Jane',
    shopName: gen.shopName,
    town: gen.town,
    world: gen.world,
    profile: gen.profile,
    townsfolk: gen.townsfolk,
    startingRecipes: gen.startingRecipes,
  })

  const world = gen.world
  const requests = new Map<ItemId, number>()
  let scanned = 0
  let month1NetWorth = 0
  let firstSaleDay: number | undefined
  let missed = 0

  const sellableStaples = Object.values(world.items)
    .filter((i) => i.kind === 'raw' && i.tags.includes('staple'))
    .map((i) => i.id)

  const isLost = () => engine.state.status === 'lost'
  let today = 1

  for (let d = 1; d <= days; d++) {
    today = d
    const started = engine.startDay()
    if (!started.ok || isLost()) break

    /** Deal with whoever is at the counter. */
    const serveOne = (): boolean => {
      const c = engine.nextCustomer()
      if (!c) return false
      const posted = engine.state.signBoard[c.wants]
      const have = engine.stockOf(c.wants)
      if (posted === undefined || have === 0) {
        engine.turnAway()
      } else {
        // Sell what is on the shelf rather than losing the sale over a
        // short measure.
        const res = engine.quote(posted, Math.min(c.qty, have))
        if (res.ok && res.value.sold && firstSaleDay === undefined) firstSaleDay = d
      }
      return true
    }

    // --- the day, worked and served in turn
    //
    // Work in the back room stops when somebody comes to the counter, so a
    // player cannot plan the whole morning and then serve: they bake a batch,
    // break off to sell something, and go back. The bot has to do the same or
    // it simply jams the first time the bell goes.
    if (strategy.lines > 0) {
      const shoppingDay = d % 3 === 1
      /** Clear the counter first, then get on with it. */
      const afterServing = (job: () => void) => {
        let guard = 40
        while (engine.waitingCustomer() && guard-- > 0) serveOne()
        job()
      }

      if (d > strategy.listenDays) afterServing(invest)
      if (shoppingDay) afterServing(restock)

      // Bake a batch, break off to sell something, go back to the batch.
      let guard = 160
      while (guard-- > 0) {
        if (engine.waitingCustomer()) {
          serveOne()
          continue
        }
        if (!makeOneBatch()) break
      }
      afterServing(postPrices)
    }

    // --- whoever is left before the light goes
    while (serveOne()) {
      /* keep going until the day is out */
    }

    engine.closeShop()

    /**
     * Sit up and make things for tomorrow.
     *
     * Now that a customer standing at the counter will not wait an hour for a
     * shirt, the only honest way to have stock in the morning is to have made
     * it the night before. A player who never works late simply runs out.
     */
    if (strategy.lines > 0 && strategy.worksEvenings && engine.state.evening) {
      let guard = 40
      while (guard-- > 0 && makeOneBatch()) {
        /* until the candle goes */
      }
    }

    engine.endDay()
    observeDemand()
    if (d === DAYS_PER_MONTH) month1NetWorth = netWorth(engine.state, world).total
    if (isLost()) break
  }

  /**
   * What the shopkeeper saw from behind the counter today.
   *
   * Reads arrivals out of the event log rather than only the handful who
   * came to talk: standing in your own shop, you see who walks in and what
   * they reach for, and most trade never becomes a conversation.
   */
  function observeDemand(): void {
    if (strategy.reads === 'board') {
      // Reads the panel, exactly as the player can: the last week's arrivals.
      requests.clear()
      for (const r of engine.demandSeen(BOARD_DAYS)) requests.set(r.item, r.asked)
      scanned = engine.events.length
      return
    }
    for (; scanned < engine.events.length; scanned++) {
      const ev = engine.events[scanned]!.event
      if (ev.t !== 'customer_arrived') continue
      // Remembers the people they spoke to, not the whole day.
      if (strategy.reads === 'served') {
        const who = engine.state.todaysArrivals.find((a) => a.customer === ev.customer)
        if (!who?.wantsCounter) continue
      }
      requests.set(ev.wants, (requests.get(ev.wants) ?? 0) + ev.qty)
    }
  }

  /** Observed demand per trading day for one good. */
  function perDay(item: ItemId): number {
    const over = strategy.reads === 'board' ? Math.min(today, BOARD_DAYS) : today
    return (requests.get(item) ?? 0) / Math.max(1, over)
  }

  /** What a recipe earns per hour of work, which is the scarce resource. */
  function marginPerHour(r: { hours: number; output: { item: ItemId; qty: number } }): number {
    const unit = displayCost(engine.state, world, r.output.item, 1) ?? 0
    const margin = unit * (strategy.markup - 1)
    return (r.output.qty * margin) / (r.hours * cfg.time.productionSpeedMul)
  }

  /** Recipes we know and are equipped for, best margin per hour first. */
  function readyRecipes() {
    return Object.values(world.recipes)
      .filter(
        (r) =>
          engine.state.knownRecipes.includes(r.id) &&
          r.equipment.every((e) => engine.state.equipment.some((q) => q.item === e)),
      )
      // A beginner works on whatever people keep asking for; knowing to rank
      // by what pays per hour is most of the skill in the game.
      .sort((a, b) =>
        strategy.ranksByMargin
          ? marginPerHour(b) - marginPerHour(a)
          : (requests.get(b.output.item) ?? 0) - (requests.get(a.output.item) ?? 0),
      )
      .slice(0, strategy.lines)
  }

  /**
   * Buy into the trade with the best return on a day's work, provided the
   * town wants enough of it to pay the equipment back inside the month.
   */
  function invest(): void {
    if (!strategy.invests) return
    if (readyRecipes().length >= strategy.lines) return

    const options = Object.values(world.recipes)
      .map((r) => {
        const missing = r.equipment.filter(
          (e) => !engine.state.equipment.some((q) => q.item === e),
        )
        const cost = missing.reduce(
          (n, e) => n + Math.round((world.items[e]?.listPrice ?? 0) * cfg.economy.equipmentPriceMul),
          0,
        )
        const unit = displayCost(engine.state, world, r.output.item, 1) ?? 0
        const dailyMargin = Math.min(perDay(r.output.item), r.output.qty * 4) * unit * (strategy.markup - 1)
        const payback = cost / Math.max(dailyMargin, 0.01)
        // A beginner buys the kit for whatever is asked for most, and does
        // not work out how long it takes to pay for itself.
        return { r, missing, cost, payback: strategy.ranksByMargin ? payback : -(perDay(r.output.item)) }
      })
      .filter((o) => o.cost > 0 && o.cost < engine.state.cash * 0.5 && o.payback < 15)
      .sort((a, b) => a.payback - b.payback)

    const best = options[0]
    if (!best) return
    if (!engine.state.knownRecipes.includes(best.r.id)) {
      if (!engine.readBook(best.r.book).ok) return
    }
    for (const e of best.missing) if (!engine.buyEquipment(e).ok) return
  }

  /** Buy inputs for the lines we run, and staples, in as few trips as we can. */
  function restock(): void {
    const bySupplier = new Map<string, Map<ItemId, number>>()
    const add = (item: ItemId, qty: number) => {
      const def = world.items[item]
      if (!def?.supplier || def.listPrice === undefined || qty <= 0) return
      const lines = bySupplier.get(def.supplier) ?? new Map()
      lines.set(item, (lines.get(item) ?? 0) + qty)
      bySupplier.set(def.supplier, lines)
    }

    for (const r of readyRecipes()) {
      // Three days of demand, capped by what the day's hours could make.
      const batches = Math.min(
        Math.ceil((perDay(r.output.item) * strategy.stockDays) / r.output.qty),
        Math.floor(cfg.time.workingHours / (r.hours * cfg.time.productionSpeedMul)) * 3,
      )
      for (const input of r.inputs) {
        add(input.item, input.qty * Math.max(1, batches) - engine.stockOf(input.item))
      }
    }
    for (const id of sellableStaples) {
      // Resale costs no hours at all, so carry a proper depth of it.
      add(id, Math.ceil(Math.max(perDay(id) * strategy.stockDays * 1.7, 6)) - engine.stockOf(id))
    }

    for (const [supplier, lines] of bySupplier) {
      const order = [...lines].map(([item, qty]) => ({ item, qty }))
      const cost = order.reduce((n, l) => n + (world.items[l.item]?.listPrice ?? 0) * l.qty, 0)
      if (cost > engine.state.cash * 0.5) continue
      if (!engine.buySupplies(supplier, order).ok) break
    }
  }

  /**
   * One batch of whatever is thinnest against what the town has been taking.
   *
   * A single batch at a time rather than a whole morning's work, because the
   * bell can go at any point and the back room stops when it does. Returns
   * false when there is nothing worth making, which ends the working part of
   * the day. Stopping at observed demand matters too: overproducing ties up
   * capital in goods nobody has asked for, which is its own way to lose.
   */
  function makeOneBatch(): boolean {
    const candidates = readyRecipes()
      .map((r) => ({
        r,
        target: Math.ceil(Math.max(perDay(r.output.item) * 3, r.output.qty)),
        have: engine.stockOf(r.output.item),
      }))
      .filter((x) => x.have < x.target)
      .sort((a, b) => a.have / Math.max(1, a.target) - b.have / Math.max(1, b.target))

    for (const { r } of candidates) {
      if (engine.produce(r.id, 1).ok) return true
    }
    return false
  }

  function postPrices(): void {
    for (const item of Object.keys(engine.state.inventory)) {
      if (engine.state.signBoard[item] !== undefined) continue
      // Forgetting to chalk up a price is the commonest beginner's mistake,
      // and until now the game told them the shelf was empty instead.
      if (roll() > strategy.pricesReliably) continue
      const cost = displayCost(engine.state, world, item, 1)
      if (cost === null || cost === 0) continue
      engine.postPrice(item, Math.max(1, Math.round(cost * strategy.markup)))
    }
  }

  const st = engine.state
  const sales = st.ledger.filter((e) => e.kind === 'sale').length
  const revenue = st.ledger.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0)
  const refusals = engine.events.filter((e) => e.event.t === 'sale_refused').length
  missed = engine.events.filter(
    (e) => e.event.t === 'customer_arrived' && e.event.unattended,
  ).length

  const led = readyRecipes()[0]
  const focusTrade = led ? world.books[led.book]?.tags[0] : undefined

  const result: RunResult = {
    seed,
    difficulty,
    strategy: strategy.name,
    survivedDays: st.day,
    passedMonth1: st.status === 'month1_passed' || (st.status !== 'lost' && st.day >= DAYS_PER_MONTH),
    lost: st.status === 'lost',
    finalNetWorth: netWorth(st, world).total,
    month1NetWorth,
    revenue,
    sales,
    refusals,
    missedCustomers: missed,
  }
  if (st.lostReason) result.lostReason = st.lostReason
  if (focusTrade) result.focus = focusTrade
  if (firstSaleDay !== undefined) result.firstSaleDay = firstSaleDay
  capture?.(engine)
  return result
}
