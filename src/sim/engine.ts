import type {
  BookId,
  CustomerId,
  Difficulty,
  GameState,
  ItemId,
  Order,
  OrderId,
  RecipeId,
  SupplierId,
  World,
} from './types'
import type { GameEvent, LoggedEvent } from './events'
import { applyEvent, emptyState } from './reduce'
import { Rng } from './rng'
import { type Minor } from './money'
import {
  DIFFICULTIES,
  type DifficultyConfig,
  DAYS_PER_MONTH,
  LAMP_OIL_COST,
  MONTHLY_RENT,
  STARTING_CASH,
  isRentDay,
} from './config'
import { availableQty, hasAvailable, hasQty, findExpiredLots, peekCost, qtyOf } from './inventory'
import { displayCost, fairBand, judgePrice, demandedQty } from './economy'
import { forcedPrice, voluntaryPrice } from './resale'
import { netWorth, passesMonth1 } from './score'
import type { SaveFile } from './save'
import { isMarketWeekDay, weekIndexOf, weeklyLiving } from './living'
import {
  type Arrival,
  type TownProfile,
  type Townsperson,
  driftProfile,
  generateArrivals,
} from './demand'

export interface NewGameOptions {
  seed: number
  difficulty: Difficulty
  playerName: string
  shopName: string
  town: string
  world: World
  profile: TownProfile
  townsfolk: Townsperson[]
  startingRecipes: RecipeId[]
}

/** Commands return this rather than throwing, so the UI can explain refusals. */
export type Ok<T> = { ok: true; value: T }
export type Err = { ok: false; reason: string }
export type Result<T = undefined> = Ok<T> | Err

const fail = (reason: string): Err => ({ ok: false, reason })
const done: Ok<undefined> = { ok: true, value: undefined }

export interface ActiveCustomer extends Arrival {
  /** Ingredient cost of what they are asking for — the thought bubble. */
  cost: Minor | null
  /** Posted price, if this item is on the sign board. */
  posted: Minor | null
}

/**
 * Owns the only mutable game state and the event log.
 *
 * Randomness is resolved here and recorded in events, so replaying the log is
 * pure reconstruction: rewinding never re-rolls dice and never re-runs the
 * model (design.md 14.1).
 */
export class Engine {
  readonly world: World
  readonly cfg: DifficultyConfig
  private st: GameState
  private rng: Rng
  private log: LoggedEvent[] = []
  /** Day-boundary snapshots: deep copies plus the log index at that moment. */
  private snapshots: { day: number; logIndex: number; state: GameState }[] = []
  private active: ActiveCustomer | null = null
  /**
   * Rewinds are counted OUTSIDE the rewound state on purpose: a counter kept
   * in GameState would itself be restored, so going back would quietly forget
   * that you had gone back. The high-score board shows this number.
   */
  private rewinds = 0
  /** Guards against settling the same day twice. */
  private lastSettledDay = 0

  private constructor(world: World, state: GameState, cfg: DifficultyConfig) {
    this.world = world
    this.st = state
    this.cfg = cfg
    this.rng = Rng.fromState(state.rngState)
  }

  static newGame(opts: NewGameOptions): Engine {
    const cfg = DIFFICULTIES[opts.difficulty]
    const state = emptyState(opts.seed, opts.difficulty)
    const engine = new Engine(opts.world, state, cfg)
    engine.emit({
      t: 'game_started',
      seed: opts.seed,
      difficulty: opts.difficulty,
      playerName: opts.playerName,
      shopName: opts.shopName,
      town: opts.town,
      startCash: STARTING_CASH,
      knownRecipes: opts.startingRecipes,
      profile: opts.profile,
      townsfolk: opts.townsfolk,
    })
    return engine
  }

  // -- reading -------------------------------------------------------------

  get state(): Readonly<GameState> {
    return this.st
  }
  get events(): readonly LoggedEvent[] {
    return this.log
  }
  get currentCustomer(): ActiveCustomer | null {
    return this.active
  }
  /**
   * Hours left to work with.
   *
   * The clock runs on past closing into the evening, so this is measured
   * against whichever stretch the player is in.
   */
  get hoursLeft(): number {
    const until = this.st.evening
      ? this.cfg.time.workingHours + this.cfg.time.eveningHours
      : this.cfg.time.workingHours
    return Math.max(0, until - this.st.hour)
  }

  /**
   * How long a batch takes.
   *
   * The one place that answers this. The back room used to work it out for
   * itself and quietly disagreed with the engine after dark; a quoted figure
   * that is not the figure charged is worse than no figure at all.
   */
  hoursToMake(recipeId: RecipeId, batches = 1): number {
    const recipe = this.world.recipes[recipeId]
    if (!recipe) return 0
    return recipe.hours * batches * this.cfg.time.productionSpeedMul
  }
  netWorth() {
    return netWorth(this.st, this.world)
  }

  /** Read through the mutable state, defeating stale narrowing after emits. */
  private statusNow(): GameState['status'] {
    return this.st.status
  }

  private emit(ev: GameEvent): void {
    this.log.push({ seq: this.log.length, day: this.st.day, event: ev })
    applyEvent(this.st, this.world, ev)
    this.st.rngState = this.rng.state
  }

  // -- the day -------------------------------------------------------------

  /** Open the shop. Rent falls due first, and can end the game here. */
  startDay(): Result {
    if (this.statusNow() === 'lost') return fail('The shop is closed for good.')
    if (this.st.dayOpen) return fail('The day is already under way.')

    const day = this.st.day + 1

    driftProfile(this.st.profile, this.rng, this.cfg)
    const arrivals = generateArrivals(
      this.st,
      this.world,
      this.st.townsfolk,
      this.st.profile,
      this.rng,
      this.cfg,
    )
    // The day opens BEFORE anything is charged to it. Settling first meant
    // nudging state.day by hand so the ledger landed on the right date, which
    // is a mutation outside the log and put a restored game a day out.
    this.emit({ t: 'day_started', day, arrivals })

    if (isRentDay(day)) {
      const settled = this.settleRent(day)
      if (!settled.ok) return settled
      if (this.statusNow() === 'lost') return done
    }
    this.settleLiving(day)
    return done
  }

  /**
   * Rent, on the first of the month.
   *
   * Short of cash, the landlord repossesses and sells at 30% falling to 20%,
   * most valuable first. Only total liquidation failing ends the game — which
   * teaches that owning valuable things is not the same as being able to pay
   * on Friday (design.md 6.6, 11.1).
   */
  private settleRent(day: number): Result {
    if (this.st.cash >= MONTHLY_RENT) {
      this.emit({ t: 'rent_paid', amount: MONTHLY_RENT, day })
      return done
    }

    let taken = 0
    while (this.st.cash < MONTHLY_RENT && this.st.equipment.length > 0) {
      const sorted = [...this.st.equipment].sort((a, b) => b.purchasePrice - a.purchasePrice)
      const worst = sorted[0]!
      this.emit({
        t: 'equipment_sold',
        item: worst.item,
        price: forcedPrice(worst.purchasePrice, taken),
        forced: true,
      })
      taken++
    }

    if (this.st.cash >= MONTHLY_RENT) {
      this.emit({ t: 'rent_paid', amount: MONTHLY_RENT, day })
      return done
    }

    this.emit({ t: 'game_lost', reason: 'The rent could not be paid and the shop was lost.' })
    return done
  }

  /**
   * The player's own keep, once a week.
   *
   * Not a decision the player makes. A young person living over the shop eats
   * beans when money is tight and a bit of meat when it is not, and the basket
   * follows the shop's fortunes on its own. If they cannot afford even the
   * cheapest week they spend what they have: going hungry is not a way to lose
   * the shop -- the rent is.
   */
  private settleLiving(day: number): void {
    if (!isMarketWeekDay(day)) return
    const week = weeklyLiving(this.st, this.world, weekIndexOf(day))
    const total = Math.min(week.total, Math.max(0, this.st.cash))
    if (total <= 0) return
    this.emit({
      t: 'living_bought',
      tier: week.tier,
      lines: week.lines,
      total,
      note: week.note,
    })
  }

  /**
   * Hang the closed sign.
   *
   * Separate from ending the day, because the player may sit up afterwards
   * and work by candlelight. Nothing is settled here: the takings, the
   * spoilage and the aunt's reckoning all wait until they go up to bed.
   */
  closeShop(): Result {
    if (!this.st.dayOpen) return fail('The shop is already closed.')

    // Customers who never got served because the day ran out.
    while (this.st.arrivalIndex < this.st.todaysArrivals.length) {
      const a = this.st.todaysArrivals[this.st.arrivalIndex]!
      this.emit({
        t: 'customer_arrived',
        customer: a.customer,
        name: a.name,
        wants: a.wants,
        qty: a.qty,
        atHour: a.atHour,
        unattended: true,
      })
    }
    this.active = null
    // The clock goes on the event, not on the state: setting it here by hand
    // is a mutation outside the log and a restored game lands an hour out.
    this.emit({
      t: 'shop_closed',
      day: this.st.day,
      atHour: this.cfg.time.workingHours,
    })
    return done
  }

  /**
   * Light the lamp, the first time work is done after dark.
   *
   * The evening itself follows on from closing the shop without being asked
   * for -- a nightly "shall I light a candle?" is a chore rather than a
   * decision -- but the oil is only paid for if the player actually sits down
   * to work. Going up to bed early costs nothing.
   */
  private lightTheLamp(): boolean {
    if (this.st.lampLit) return true
    if (this.st.cash < LAMP_OIL_COST) return false
    this.emit({ t: 'worked_late', day: this.st.day, oil: LAMP_OIL_COST })
    return true
  }

  /** Go up to bed. Handles spoilage, missed orders and the month-1 verdict. */
  endDay(): Result {
    if (this.st.dayOpen) {
      const closed = this.closeShop()
      if (!closed.ok) return closed
    } else if (!this.st.evening && this.st.day > 0 && this.lastSettledDay === this.st.day) {
      return fail('The day is already done.')
    }

    const spoiled = findExpiredLots(this.st, this.st.day)
    if (spoiled.length > 0) this.emit({ t: 'spoiled', lines: spoiled })

    for (const order of this.st.orders) {
      if (order.status === 'open' && order.dueDay <= this.st.day) {
        this.emit({ t: 'order_missed', orderId: order.id })
      }
    }

    const worth = netWorth(this.st, this.world)
    this.emit({ t: 'day_ended', day: this.st.day, netWorth: worth.total, cash: worth.cash })

    if (this.st.day === DAYS_PER_MONTH && this.statusNow() === 'playing') {
      const passed = passesMonth1(this.st, this.world)
      const nw = netWorth(this.st, this.world).total
      this.emit({ t: 'month1_verdict', passed, netWorth: nw })
      if (!passed) {
        this.emit({
          t: 'game_lost',
          // The engine does not know who wrote the letter, so it does not
          // name them. Saying "the aunt" here contradicted a game whose
          // shop had been left by an uncle.
          reason: 'At the end of the first month the shop was worth less than you were left.',
        })
      }
    }
    this.lastSettledDay = this.st.day
    this.snapshot()
    return done
  }

  /**
   * Settle trade that needs no conversation.
   *
   * Walks forward through the day's arrivals, selling to anyone who wants
   * something posted, in stock and priced within reach. Stops at a customer
   * who has come to the counter to talk, who then waits to be served.
   *
   * This split is what lets the shop do a realistic volume of business. A
   * general store in a Gold Rush town saw dozens of transactions a day;
   * asking a child to type four hundred conversations a month would be
   * absurd, but so is a shop that only ever sells eight things.
   */
  private advanceThrough(uptoHour: number, away: boolean): void {
    while (this.st.arrivalIndex < this.st.todaysArrivals.length) {
      const a = this.st.todaysArrivals[this.st.arrivalIndex]!
      if (a.atHour > uptoHour) break
      if (a.wantsCounter && !away) break // they wait at the counter

      this.emit({
        t: 'customer_arrived',
        customer: a.customer,
        name: a.name,
        wants: a.wants,
        qty: a.qty,
        atHour: a.atHour,
        unattended: away,
      })
      if (away) continue
      this.settle(a)
    }
  }

  /** Try to sell to a passive customer at the posted price. */
  private settle(a: Arrival): void {
    const posted = this.st.signBoard[a.wants]
    const onShelf = qtyOf(this.st, a.wants)
    const available = availableQty(this.st, a.wants)

    if (available === 0) {
      this.emit({
        t: 'customer_left',
        customer: a.customer,
        // Having some and having some TO SELL are different things.
        reason: onShelf > 0 ? 'all_spoken_for' : 'not_stocked',
      })
      return
    }
    if (posted === undefined) {
      // The goods are there and unpriced, so nobody can buy them. This is the
      // player's mistake and it should be reported as one, not shrugged off
      // as an empty shelf.
      this.emit({ t: 'customer_left', customer: a.customer, reason: 'not_priced' })
      return
    }
    const cost = displayCost(this.st, this.world, a.wants, 1) ?? posted
    const band = fairBand(cost, this.cfg)
    const wanted = demandedQty(posted, band, this.cfg, {
      desired: a.qty,
      regard: this.st.customers[a.customer]?.regard ?? 0,
      politeness: this.st.politeness,
      purse: a.purse,
    })

    if (wanted <= 0) {
      this.emit({
        t: 'sale_refused',
        customer: a.customer,
        item: a.wants,
        quotedPrice: posted,
        reason: posted * a.qty > a.purse ? 'cannot_afford' : 'too_dear',
      })
      return
    }

    // Take what there is rather than walking out over a short shelf.
    const qty = Math.min(wanted, available)
    this.emit({
      t: 'sale_made',
      customer: a.customer,
      item: a.wants,
      qty,
      unitPrice: posted,
      cogs: peekCost(this.st, a.wants, qty) ?? 0,
    })
  }

  /**
   * Spend working hours. `away` marks a trip out of the shop, during which
   * the bell rings to an empty counter and the customer walks on.
   */
  private spendHours(hours: number, reason: string, away: boolean): Result {
    if (hours > this.hoursLeft) return fail('There are not enough hours left in the day.')
    const to = this.st.hour + hours
    this.emit({ t: 'hours_spent', hours, reason })
    this.advanceThrough(to, away)
    if (this.st.hour < to) this.st.hour = to
    return done
  }

  // -- shopping ------------------------------------------------------------

  buySupplies(
    supplier: SupplierId,
    lines: { item: ItemId; qty: number }[],
  ): Result {
    const sup = this.world.suppliers[supplier]
    if (!sup) return fail('No such shop in town.')
    const minding = this.somebodyAtTheCounter()
    if (minding) return fail(`${minding.name} is waiting at the counter.`)

    const priced: { item: ItemId; qty: number; unitPrice: Minor }[] = []
    let total = 0
    for (const line of lines) {
      const def = this.world.items[line.item]
      if (!def || def.listPrice === undefined) return fail(`${line.item} is not for sale here.`)
      if (def.supplier !== supplier) return fail(`${def.name} is not sold at ${sup.name}.`)
      if (def.kind === 'equipment') return fail('Use buyEquipment for equipment.')
      if (line.qty <= 0) return fail('Ask for at least one.')
      priced.push({ item: line.item, qty: line.qty, unitPrice: def.listPrice })
      total += def.listPrice * line.qty
    }
    if (total > this.st.cash) return fail('There is not enough money in the drawer.')

    const trip = this.spendHours(sup.travelHours * 2, `Trip to ${sup.name}`, true)
    if (!trip.ok) return trip
    this.emit({ t: 'supplies_bought', supplier, lines: priced, total })
    for (const line of priced) this.fillOrdersFrom(line.item)
    return done
  }

  /**
   * One visit to one shop: supplies and equipment together, one trip out.
   *
   * Buying item by item charged a fresh round trip for each, which is not how
   * going to the shops works and quietly punished a player for filling a
   * basket. The whole order is priced first and refused as a whole if it
   * cannot be afforded, so nothing is half-bought.
   */
  buyCart(
    supplier: SupplierId,
    lines: { item: ItemId; qty: number }[],
    equipment: ItemId[] = [],
  ): Result<{ total: Minor; hours: number }> {
    const sup = this.world.suppliers[supplier]
    if (!sup) return fail('No such shop in town.')
    const waiting = this.somebodyAtTheCounter()
    if (waiting) return fail(`${waiting.name} is waiting at the counter.`)

    const priced: { item: ItemId; qty: number; unitPrice: Minor }[] = []
    let total = 0
    for (const line of lines) {
      if (line.qty <= 0) continue
      const def = this.world.items[line.item]
      if (!def || def.listPrice === undefined) return fail(`${line.item} is not for sale here.`)
      if (def.supplier !== supplier) return fail(`${def.name} is not sold at ${sup.name}.`)
      if (def.kind === 'equipment') return fail('Equipment goes in the equipment list.')
      priced.push({ item: line.item, qty: line.qty, unitPrice: def.listPrice })
      total += def.listPrice * line.qty
    }

    const kit: { item: ItemId; price: Minor }[] = []
    for (const item of equipment) {
      const def = this.world.items[item]
      if (!def || def.kind !== 'equipment' || def.listPrice === undefined) {
        return fail('That is not a piece of equipment.')
      }
      if (def.supplier !== supplier) return fail(`${def.name} is not sold at ${sup.name}.`)
      const price = Math.round(def.listPrice * this.cfg.economy.equipmentPriceMul)
      kit.push({ item, price })
      total += price
    }

    if (priced.length === 0 && kit.length === 0) return fail('The basket is empty.')
    if (total > this.st.cash) return fail('There is not enough money in the drawer for all that.')

    const hours = sup.travelHours * 2
    const trip = this.spendHours(hours, `Trip to ${sup.name}`, true)
    if (!trip.ok) return trip

    if (priced.length > 0) {
      this.emit({
        t: 'supplies_bought',
        supplier,
        lines: priced,
        total: priced.reduce((n, l) => n + l.unitPrice * l.qty, 0),
      })
      for (const line of priced) this.fillOrdersFrom(line.item)
    }
    for (const k of kit) this.emit({ t: 'equipment_bought', item: k.item, price: k.price })
    return { ok: true, value: { total, hours } }
  }

  /**
   * Who rings the bell while you are out.
   *
   * Leaving the shop costs hours, which the town screen has always shown, and
   * customers, which it never did. On EASY nearly forty people come through
   * the door in a thirteen-hour day, so a two-hour errand is six callers who
   * find it shut — and a beginner walking to town every single morning gives
   * away a third of the month without ever seeing a number for it. A scripted
   * beginner who bought three days of supplies at a time instead of one went
   * from winning 66% of months to 83%.
   *
   * `lost` counts only the ones who would actually have bought something:
   * in stock, priced, and affordable. The rest were leaving empty-handed
   * anyway and it would be dishonest to bill the walk for them.
   */
  callersDuring(hours: number): { callers: number; lost: number } {
    if (this.st.evening || !this.st.dayOpen) return { callers: 0, lost: 0 }
    const until = this.st.hour + hours
    let callers = 0
    let lost = 0
    for (let i = this.st.arrivalIndex; i < this.st.todaysArrivals.length; i++) {
      const a = this.st.todaysArrivals[i]!
      if (a.atHour < this.st.hour) continue
      if (a.atHour > until) break
      callers++
      const posted = this.st.signBoard[a.wants]
      if (posted === undefined) continue
      if (availableQty(this.st, a.wants) < a.qty) continue
      if (a.purse < posted * a.qty) continue
      lost++
    }
    return { callers, lost }
  }

  /** Hours a round trip to this shop would cost. */
  travelHours(supplier: SupplierId): number {
    return (this.world.suppliers[supplier]?.travelHours ?? 1) * 2
  }

  buyEquipment(item: ItemId): Result {
    const def = this.world.items[item]
    if (!def || def.kind !== 'equipment' || def.listPrice === undefined) {
      return fail('That is not a piece of equipment.')
    }
    const price = Math.round(def.listPrice * this.cfg.economy.equipmentPriceMul)
    if (price > this.st.cash) return fail('There is not enough money in the drawer.')
    const sup = def.supplier ? this.world.suppliers[def.supplier] : undefined
    const trip = this.spendHours(
      (sup?.travelHours ?? 1) * 2,
      `Trip to ${sup?.name ?? 'the appliance shop'}`,
      true,
    )
    if (!trip.ok) return trip
    this.emit({ t: 'equipment_bought', item, price })
    return done
  }

  /** Voluntary sell-back. Rate depends on durability and recent sales. */
  sellEquipment(item: ItemId): Result<Minor> {
    const owned = this.st.equipment.find((e) => e.item === item)
    if (!owned) return fail('You do not own one of those.')
    const def = this.world.items[item]
    const price = voluntaryPrice(
      this.st,
      owned.purchasePrice,
      def?.durability ?? 'standard',
      this.st.day,
      this.cfg,
    )
    this.emit({ t: 'equipment_sold', item, price, forced: false })
    return { ok: true, value: price }
  }

  readBook(book: BookId): Result<RecipeId[]> {
    const waiting = this.somebodyAtTheCounter()
    if (waiting) return fail(`${waiting.name} is waiting at the counter.`)
    const def = this.world.books[book]
    if (!def) return fail('The library has no such book.')
    if (this.st.readBooks.includes(book)) return fail('You have read that one already.')
    const fee = def.fee ?? 0
    if (fee > this.st.cash) return fail('There is not enough money for the fee.')
    const trip = this.spendHours(def.hours, `Reading "${def.title}"`, true)
    if (!trip.ok) return trip
    const taught = Object.values(this.world.recipes)
      .filter((r) => r.book === book)
      .map((r) => r.id)
    this.emit({ t: 'book_read', book, recipes: taught, fee })
    return { ok: true, value: taught }
  }

  // -- making --------------------------------------------------------------

  produce(recipeId: RecipeId, batches = 1): Result {
    // You cannot slip out back with somebody stood at the counter.
    const waiting = this.somebodyAtTheCounter()
    if (waiting) return fail(`${waiting.name} is at the counter.`)

    const recipe = this.world.recipes[recipeId]
    if (!recipe) return fail('You do not know that recipe.')
    if (!this.st.knownRecipes.includes(recipeId)) return fail('You have not learned that yet.')
    if (batches <= 0) return fail('Make at least one.')

    for (const need of recipe.equipment) {
      if (!this.st.equipment.some((e) => e.item === need)) {
        return fail(`You need ${this.world.items[need]?.name ?? need} for that.`)
      }
    }
    for (const input of recipe.inputs) {
      if (!hasAvailable(this.st, input.item, input.qty * batches)) {
        return fail(`Not enough ${this.world.items[input.item]?.name ?? input.item}.`)
      }
    }

    if (this.st.evening && !this.lightTheLamp()) {
      return fail('There is not the money for lamp oil.')
    }

    const hours = this.hoursToMake(recipeId, batches)
    if (hours > this.hoursLeft) {
      return fail(
        this.st.evening
          ? 'The candle will not last that long.'
          : 'There is not enough of the day left for that.',
      )
    }

    let cost = 0
    for (const input of recipe.inputs) {
      cost += peekCost(this.st, input.item, input.qty * batches) ?? 0
    }
    const qty = recipe.output.qty * batches

    const spent = this.spendHours(hours, `Making ${recipe.name}`, false)
    if (!spent.ok) return spent
    this.emit({
      t: 'produced',
      recipe: recipeId,
      batches,
      item: recipe.output.item,
      qty,
      unitCost: Math.round(cost / qty),
    })
    this.fillOrdersFrom(recipe.output.item)
    return done
  }

  // -- the sign board ------------------------------------------------------

  /**
   * Post a price. Free and effectively unlimited: chalking a board takes
   * moments, and the interesting decision is what to charge, not how to ration
   * sign space (design.md 8.4).
   */
  postPrice(item: ItemId, price: Minor): Result {
    if (!this.world.items[item]) return fail('No such thing.')
    if (price < 0) return fail('A price cannot be less than nothing.')
    const cost = displayCost(this.st, this.world, item, 1)
    const verdict = cost === null ? 'fair' : judgePrice(price, fairBand(cost, this.cfg))
    this.emit({ t: 'price_posted', item, price, verdict })
    return done
  }

  removePrice(item: ItemId): Result {
    if (this.st.signBoard[item] === undefined) return fail('That is not on the board.')
    this.emit({ t: 'price_removed', item })
    return done
  }

  // -- the counter ---------------------------------------------------------

  /**
   * Somebody stood at the counter, not yet spoken to.
   *
   * Work in the back room stops at a customer who wants a word rather than
   * walking past them, so they sit in the queue until the player comes
   * through. Nothing used to say so: the bell in the navigation only lit once
   * nextCustomer had been called, so a customer who arrived while you were
   * baking was queued, invisible, and eventually marked as missed at the close
   * of the day. From the player's side that is indistinguishable from losing
   * them.
   */
  /**
   * Anyone at the counter at all, spoken to or not.
   *
   * The distinction between "queued" and "being served" matters to the
   * conversation and to nothing else. Work in the back room stops for either,
   * and using the narrower check let a player take an order for a shirt, walk
   * out back, run one up while the customer stood there, and sell it — which
   * is both implausible and a way around ever keeping stock, the thing the
   * game is about.
   */
  somebodyAtTheCounter(): { name: string } | null {
    return this.active ?? this.waitingCustomer()
  }

  waitingCustomer(): Arrival | null {
    if (this.active) return null
    if (!this.st.dayOpen) return null
    const next = this.st.todaysArrivals[this.st.arrivalIndex]
    if (!next) return null
    if (!next.wantsCounter) return null
    return next.atHour <= this.st.hour ? next : null
  }

  /** Advance to the next bell. Returns null when the day has no one left. */
  nextCustomer(): ActiveCustomer | null {
    if (this.active) return this.active
    if (!this.st.dayOpen) return null

    // Settle the wordless trade that happens while you wait.
    this.advanceThrough(this.cfg.time.workingHours, false)
    if (this.st.arrivalIndex >= this.st.todaysArrivals.length) return null

    const a = this.st.todaysArrivals[this.st.arrivalIndex]!
    if (a.atHour > this.cfg.time.workingHours) return null
    this.emit({
      t: 'customer_arrived',
      customer: a.customer,
      name: a.name,
      wants: a.wants,
      qty: a.qty,
      atHour: a.atHour,
      unattended: false,
    })

    const posted = this.st.signBoard[a.wants]
    this.active = {
      ...a,
      cost: displayCost(this.st, this.world, a.wants, 1),
      posted: posted === undefined ? null : posted,
    }
    return this.active
  }

  /**
   * Quote a price to the customer at the counter.
   *
   * The sign board binds: a quote above the posted price is refused by the
   * engine, not by the customer. Below it is a discount and allowed.
   */
  quote(unitPrice: Minor, qty?: number): Result<{ sold: boolean; qty: number; total: Minor }> {
    const c = this.active
    if (!c) return fail('There is nobody at the counter.')
    const wantQty = qty ?? c.qty
    if (unitPrice < 0) return fail('A price cannot be less than nothing.')

    const posted = this.st.signBoard[c.wants]
    if (posted !== undefined && unitPrice > posted) {
      return fail('You cannot charge more than the price on your own sign board.')
    }

    if (!hasAvailable(this.st, c.wants, wantQty)) {
      this.emit({
        t: 'sale_refused',
        customer: c.customer,
        item: c.wants,
        quotedPrice: unitPrice,
        reason: 'no_stock',
      })
      this.active = null
      return { ok: true, value: { sold: false, qty: 0, total: 0 } }
    }

    /**
     * No early refusal for a basket they cannot fully afford.
     *
     * Somebody who wanted seven and can pay for five buys five. Turning the
     * whole sale away because the full order was out of reach lost trade that
     * a real shopkeeper would have taken, and it is the demand curve's job to
     * settle the number -- it already caps by the purse.
     */
    const cost = displayCost(this.st, this.world, c.wants, 1) ?? unitPrice
    const band = fairBand(cost, this.cfg)
    const takes = demandedQty(unitPrice, band, this.cfg, {
      desired: wantQty,
      regard: this.st.customers[c.customer]?.regard ?? 0,
      politeness: this.st.politeness,
      purse: c.purse,
    })

    if (takes <= 0) {
      this.emit({
        t: 'sale_refused',
        customer: c.customer,
        item: c.wants,
        quotedPrice: unitPrice,
        // One of theirs cost more than everything they have, or it is simply
        // too dear to be worth it.
        reason: unitPrice > c.purse ? 'cannot_afford' : 'too_dear',
      })
      this.active = null
      return { ok: true, value: { sold: false, qty: 0, total: 0 } }
    }

    const sellQty = Math.min(takes, wantQty)
    const cogs = peekCost(this.st, c.wants, sellQty) ?? 0
    this.emit({
      t: 'sale_made',
      customer: c.customer,
      item: c.wants,
      qty: sellQty,
      unitPrice,
      cogs,
    })
    this.active = null
    return { ok: true, value: { sold: true, qty: sellQty, total: unitPrice * sellQty } }
  }

  /**
   * Complete a sale the customer has already agreed to IN WORDS.
   *
   * The demand curve exists to decide whether someone buys at a posted price
   * they never discussed. Once a customer has said "two bits is fair, I'll
   * take two", re-rolling that curve double-counts the same judgement: the
   * conversation showed them agreeing to two and the engine then sold them
   * one, which makes the shop look broken.
   *
   * Everything else is still enforced here, because the model is not trusted
   * with state: the shelf, the purse, the sign board, and a hard refusal of a
   * price the town would call outrageous however agreeable the customer was
   * persuaded to sound.
   */
  acceptAgreedSale(unitPrice: Minor, qty: number): Result<{ sold: boolean; qty: number; total: Minor }> {
    const c = this.active
    if (!c) return fail('There is nobody at the counter.')
    if (unitPrice < 0 || qty <= 0) return fail('That is not a sale.')

    const posted = this.st.signBoard[c.wants]
    if (posted !== undefined && unitPrice > posted) {
      return fail('You cannot charge more than the price on your own sign board.')
    }

    /**
     * A backstop against absurdity, deliberately looser than the reputation
     * system's idea of a dear price.
     *
     * If this reused the "outrageous" verdict it would refuse prices the
     * customer had just agreed to in plain words, which is the same
     * words-versus-till mismatch this method exists to remove, only
     * inverted. Twice the top of the fair band is comfortably above any
     * honest haggle and well below anything a child could exploit.
     */
    const cost = displayCost(this.st, this.world, c.wants, 1)
    const absurd = cost !== null && unitPrice > fairBand(cost, this.cfg).high * 2
    if (absurd) {
      // No amount of agreeable talk makes this one stand.
      this.emit({
        t: 'sale_refused',
        customer: c.customer,
        item: c.wants,
        quotedPrice: unitPrice,
        reason: 'too_dear',
      })
      this.active = null
      return { ok: true, value: { sold: false, qty: 0, total: 0 } }
    }

    const affordable = unitPrice > 0 ? Math.floor(c.purse / unitPrice) : qty
    const sellQty = Math.min(qty, availableQty(this.st, c.wants), affordable)
    if (sellQty <= 0) {
      this.emit({
        t: 'sale_refused',
        customer: c.customer,
        item: c.wants,
        quotedPrice: unitPrice,
        reason: availableQty(this.st, c.wants) > 0 ? 'cannot_afford' : 'no_stock',
      })
      this.active = null
      return { ok: true, value: { sold: false, qty: 0, total: 0 } }
    }

    this.emit({
      t: 'sale_made',
      customer: c.customer,
      item: c.wants,
      qty: sellQty,
      unitPrice,
      cogs: peekCost(this.st, c.wants, sellQty) ?? 0,
    })
    this.active = null
    return { ok: true, value: { sold: true, qty: sellQty, total: unitPrice * sellQty } }
  }

  /** Send the customer away — you have not got it and cannot make it. */
  turnAway(reason: 'sent_away' | 'changed_mind' = 'sent_away'): Result {
    const c = this.active
    if (!c) return fail('There is nobody at the counter.')
    this.emit({ t: 'customer_left', customer: c.customer, reason })
    this.active = null
    return done
  }

  takeOrder(item: ItemId, qty: number, unitPrice: Minor, dueDay: number): Result<Order> {
    const c = this.active
    if (!c) return fail('There is nobody at the counter.')
    if (dueDay <= this.st.day) return fail('That day has already passed.')
    if (qty <= 0) return fail('Order at least one.')
    const order: Order = {
      id: `o${this.st.orders.length + 1}`,
      customer: c.customer,
      item,
      qty,
      reserved: 0,
      unitPrice,
      placedDay: this.st.day,
      dueDay,
      status: 'open',
    }
    this.emit({ t: 'order_placed', order })
    this.fillOrdersFrom(item)
    this.active = null
    return { ok: true, value: order }
  }

  /**
   * Fill the order book first.
   *
   * Whenever goods arrive on the shelf -- made or bought -- whatever is owed
   * is set aside before anything goes up for sale, soonest due first. Putting
   * by used to be a button the player had to remember, and a child who did not
   * notice it lost orders to passers-by while the goods sat in plain sight.
   * The player can still sell what is put by, but has to decide to.
   */
  private fillOrdersFrom(item: ItemId): void {
    const owing = this.st.orders
      .filter((o) => o.status === 'open' && o.item === item && o.reserved < o.qty)
      .sort((a, b) => a.dueDay - b.dueDay)

    for (const order of owing) {
      const free = availableQty(this.st, item)
      if (free <= 0) return
      const put = Math.min(order.qty - order.reserved, free)
      if (put > 0) this.emit({ t: 'stock_set_aside', orderId: order.id, item, qty: put })
    }
  }

  /** Which open orders are holding stock of this item, soonest due first. */
  ordersHolding(item: ItemId): Order[] {
    return this.st.orders
      .filter((o) => o.status === 'open' && o.item === item && o.reserved > 0)
      .sort((a, b) => a.dueDay - b.dueDay)
  }

  /**
   * How the town has taken to the prices today.
   *
   * Not the fair band -- that stays hidden -- but the evidence of it: how many
   * people looked at a price and walked. Reading that off the sign board is
   * how a shopkeeper is meant to learn they are charging too much.
   */
  priceResistance(day = this.st.day): Record<ItemId, { turnedAway: number; sold: number }> {
    const out: Record<ItemId, { turnedAway: number; sold: number }> = {}
    const row = (item: ItemId) => (out[item] ??= { turnedAway: 0, sold: 0 })
    for (const { day: d, event } of this.log) {
      if (d !== day) continue
      if (event.t === 'sale_refused' && event.reason === 'too_dear') row(event.item).turnedAway += 1
      if (event.t === 'sale_made') row(event.item).sold += 1
    }
    return out
  }

  /**
   * What the town has been asking for.
   *
   * The design has always said that listening is the rewarded skill and that
   * market research should be a real activity -- but the player had no way to
   * listen. Most trade is wordless, so four callers in five came and went as
   * a line in a feed that scrolled away. A scripted beginner who could not
   * see the day's demand won a month 0% of the time on EASY; one who could,
   * 56%. The difficulty was never in the numbers, it was in the blindfold.
   *
   * This is observation, not an oracle: it reports who came and what they
   * asked after, which is what standing behind a counter tells you. It says
   * nothing about the hidden price band -- but `walkedTooDear` is the
   * evidence of one, which is how a shopkeeper is meant to learn they are
   * charging too much.
   *
   * Everything is counted in goods rather than callers, so the columns are
   * in the same units: one person asking after five aprons is five asked
   * for and, if you had none, five missed. They do not sum to `asked` --
   * people also change their minds and get sent away -- but they are the
   * four outcomes worth acting on.
   */
  demandSeen(overDays = 7): {
    item: ItemId
    asked: number
    sold: number
    missedNoStock: number
    missedNoPrice: number
    walkedTooDear: number
    days: number
  }[] {
    const from = Math.max(1, this.st.day - overDays + 1)
    interface Row {
      asked: number
      sold: number
      missedNoStock: number
      missedNoPrice: number
      walkedTooDear: number
      days: Set<number>
    }
    const rows = new Map<ItemId, Row>()
    const row = (item: ItemId): Row => {
      let r = rows.get(item)
      if (!r) {
        r = { asked: 0, sold: 0, missedNoStock: 0, missedNoPrice: 0, walkedTooDear: 0, days: new Set() }
        rows.set(item, r)
      }
      return r
    }

    const wanted = new Map<CustomerId, { item: ItemId; qty: number }>()
    for (const { day, event } of this.log) {
      if (day < from) continue
      switch (event.t) {
        case 'customer_arrived': {
          wanted.set(event.customer, { item: event.wants, qty: event.qty })
          const r = row(event.wants)
          r.asked += event.qty
          r.days.add(day)
          break
        }
        case 'sale_made':
          row(event.item).sold += event.qty
          break
        case 'sale_refused':
          if (event.reason === 'too_dear') {
            row(event.item).walkedTooDear += wanted.get(event.customer)?.qty ?? 1
          }
          break
        case 'customer_left': {
          const w = wanted.get(event.customer)
          if (!w) break
          if (event.reason === 'not_stocked' || event.reason === 'all_spoken_for') {
            row(w.item).missedNoStock += w.qty
          } else if (event.reason === 'not_priced') {
            row(w.item).missedNoPrice += w.qty
          }
          break
        }
      }
    }

    return [...rows.entries()]
      .map(([item, r]) => ({ item, ...r, days: r.days.size }))
      .filter((r) => r.asked > 0)
      .sort((a, b) => b.asked - a.asked)
  }

  /**
   * Put goods by for an order, by hand.
   *
   * Stock and reservations are counted separately, so a shelf can hold five
   * shirts of which three are spoken for. Without it an order is sold out from
   * under itself by the next customer through the door, and the player is
   * punished for a promise they had every intention of keeping.
   */
  setAsideForOrder(orderId: OrderId, qty?: number): Result<{ qty: number }> {
    const order = this.st.orders.find((o) => o.id === orderId)
    if (!order) return fail('No such order.')
    if (order.status !== 'open') return fail('That order is already settled.')

    const wanted = qty ?? order.qty - order.reserved
    const free = availableQty(this.st, order.item)
    const put = Math.min(Math.max(0, wanted), order.qty - order.reserved, free)
    if (put <= 0) return fail('There is none spare to put by.')

    this.emit({ t: 'stock_set_aside', orderId, item: order.item, qty: put })
    return { ok: true, value: { qty: put } }
  }

  /**
   * Put reserved goods back on the shelf for anyone to buy.
   *
   * Deliberately per-order: selling somebody's order out from under them is a
   * decision about a particular person and a particular day, not a general
   * loosening of the shelf.
   */
  releaseOrderStock(orderId: OrderId, qty?: number): Result<{ qty: number }> {
    const order = this.st.orders.find((o) => o.id === orderId)
    if (!order) return fail('No such order.')
    if (order.reserved <= 0) return fail('Nothing is put by for that.')
    const give = Math.min(order.reserved, Math.max(1, qty ?? order.reserved))
    this.emit({ t: 'stock_released', orderId, item: order.item, qty: give })
    return { ok: true, value: { qty: give } }
  }

  fulfilOrder(orderId: OrderId): Result {
    const order = this.st.orders.find((o) => o.id === orderId)
    if (!order) return fail('No such order.')
    if (order.status !== 'open') return fail('That order is already settled.')
    if (!hasQty(this.st, order.item, order.qty)) return fail('You have not got them ready.')
    const cogs = peekCost(this.st, order.item, order.qty) ?? 0
    this.emit({ t: 'order_fulfilled', orderId, cogs })
    return done
  }

  /**
   * Record how civilly an exchange went. Called by the conversation layer
   * after the model has judged the player's manner; -1 is curt, +1 is warm.
   */
  judgePoliteness(customer: CustomerId, score: number, note?: string): Result {
    const clamped = Math.max(-1, Math.min(1, score))
    const ev = { t: 'politeness_judged' as const, customer, score: clamped }
    this.emit(note ? { ...ev, note } : ev)
    return done
  }

  writeDiary(day: number, text: string): Result {
    this.emit({ t: 'diary_written', day, text })
    return done
  }

  // -- rewind --------------------------------------------------------------

  private snapshot(): void {
    this.snapshots.push({
      day: this.st.day,
      logIndex: this.log.length,
      state: structuredClone(this.st),
    })
  }

  /** Days for which a rewind point exists. */
  get rewindPoints(): number[] {
    return this.snapshots.map((s) => s.day)
  }

  /**
   * Go back to the end of `day` and continue from there.
   *
   * Pure state restoration: no dice are re-rolled and no model is called,
   * because every resolved outcome already lives in the log.
   */
  rewindTo(day: number): Result {
    const snap = [...this.snapshots].reverse().find((s) => s.day <= day)
    if (!snap) return fail('There is no record of that day.')
    this.st = structuredClone(snap.state)
    this.log = this.log.slice(0, snap.logIndex)
    this.snapshots = this.snapshots.filter((s) => s.logIndex <= snap.logIndex)
    this.rng = Rng.fromState(this.st.rngState)
    this.active = null
    this.rewinds += 1
    return done
  }

  /** Convenience for tests and the harness. */
  stockOf(item: ItemId): number {
    return qtyOf(this.st, item)
  }

  /**
   * Whether there is anything left worth doing today.
   *
   * When the hours have run down there is often no legal move left but to
   * close, and a player can sit staring at a shop wondering what they have
   * missed. This lets the UI say so plainly rather than leaving them to work
   * it out from four greyed-out buttons.
   */
  whatIsLeftToday(): {
    customersWaiting: number
    /** Who is stood there now, if anyone. */
    atCounter: string | null
    canTravel: boolean
    canMake: boolean
    ordersReady: number
    anything: boolean
  } {
    const left = this.st.dayOpen
      ? this.st.todaysArrivals
          .slice(this.st.arrivalIndex)
          .filter((a) => a.atHour <= this.cfg.time.workingHours).length
      : 0

    const cheapestTrip = Math.min(
      ...Object.values(this.world.suppliers).map((s) => s.travelHours * 2),
      Number.POSITIVE_INFINITY,
    )
    // The other shops are shut after dark.
    const canTravel = !this.st.evening && this.hoursLeft >= cheapestTrip

    const canMake = this.st.knownRecipes.some((id) => {
      const r = this.world.recipes[id]
      if (!r) return false
      if (this.hoursToMake(r.id) > this.hoursLeft) return false
      if (!r.equipment.every((e) => this.st.equipment.some((q) => q.item === e))) return false
      return r.inputs.every((i) => hasAvailable(this.st, i.item, i.qty))
    })

    const ordersReady = this.ordersDue().filter((o) => hasQty(this.st, o.item, o.qty)).length

    return {
      customersWaiting: left,
      atCounter: this.somebodyAtTheCounter()?.name ?? null,
      canTravel,
      canMake,
      ordersReady,
      anything: left > 0 || canTravel || canMake || ordersReady > 0,
    }
  }

  /** Orders promised for this day or already overdue, oldest first. */
  ordersDue(day = this.st.day): Order[] {
    return this.st.orders
      .filter((o) => o.status === 'open' && o.dueDay <= day)
      .sort((a, b) => a.dueDay - b.dueDay)
  }

  /** Open orders not yet due. */
  ordersPending(day = this.st.day): Order[] {
    return this.st.orders
      .filter((o) => o.status === 'open' && o.dueDay > day)
      .sort((a, b) => a.dueDay - b.dueDay)
  }

  get rewindCount(): number {
    return this.rewinds
  }

  // -- saving ---------------------------------------------------------------

  save(): SaveFile {
    return {
      v: 1,
      seed: this.st.seed,
      difficulty: this.st.difficulty,
      playerName: this.st.playerName,
      rngState: this.st.rngState,
      rewinds: this.rewinds,
      events: this.log.map((l) => l.event),
      savedAt: new Date().toISOString(),
    }
  }

  /**
   * Rebuild a game from its log.
   *
   * Pure replay: no dice are rolled, no model is called, and the day
   * snapshots are rebuilt as the days go by so rewind works immediately on a
   * restored game.
   */
  static restore(save: SaveFile, world: World): Engine {
    const cfg = DIFFICULTIES[save.difficulty]
    const engine = new Engine(world, emptyState(save.seed, save.difficulty), cfg)
    engine.rewinds = save.rewinds ?? 0

    for (const event of save.events) {
      engine.log.push({ seq: engine.log.length, day: engine.st.day, event })
      applyEvent(engine.st, world, event)
      if (event.t === 'day_ended') engine.snapshot()
    }

    engine.st.rngState = save.rngState
    engine.rng = Rng.fromState(save.rngState)
    return engine
  }
}
