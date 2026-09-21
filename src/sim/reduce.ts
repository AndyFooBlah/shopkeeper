import type { GameState, World } from './types'
import type { GameEvent } from './events'
import { addLot, makeLot, removeLots } from './inventory'
import type { LedgerKind } from './types'
import type { Minor } from './money'
import { DIFFICULTIES } from './config'
import { bareNoun, describeQty } from './naming'

/**
 * Apply one event to the state, IN PLACE.
 *
 * Mutation rather than a pure copy-on-write reducer is a deliberate
 * performance choice: the calibration harness replays thousands of games and
 * a deep clone per event would dominate its runtime. Determinism is preserved
 * instead by the Engine, which owns the only mutable state and takes explicit
 * snapshots at day boundaries for rewind.
 *
 * Never call this on a state you do not own.
 */
export function applyEvent(state: GameState, world: World, ev: GameEvent): void {
  switch (ev.t) {
    case 'game_started':
      state.seed = ev.seed
      state.difficulty = ev.difficulty
      state.playerName = ev.playerName
      state.shopName = ev.shopName
      state.town = ev.town
      state.cash = ev.startCash
      state.knownRecipes = [...ev.knownRecipes]
      state.profile = ev.profile
      state.townsfolk = ev.townsfolk
      break

    case 'day_started':
      state.day = ev.day
      state.hour = 0
      state.dayOpen = true
      state.todaysArrivals = ev.arrivals
      state.arrivalIndex = 0
      break

    case 'profile_drifted':
      state.profile.weights[ev.item] = ev.weight
      break

    case 'hours_spent':
      state.hour += ev.hours
      break

    case 'supplies_bought': {
      for (const line of ev.lines) {
        addLot(state, line.item, makeLot(world, line.item, line.qty, line.unitPrice, state.day))
      }
      const name = world.suppliers[ev.supplier]?.name ?? ev.supplier
      spend(state, 'supplies', `Supplies from ${name}`, ev.total)
      break
    }

    case 'equipment_bought': {
      state.equipment.push({
        item: ev.item,
        purchasePrice: ev.price,
        purchasedDay: state.day,
      })
      spend(state, 'equipment_bought', `Bought ${itemName(world, ev.item)}`, ev.price)
      break
    }

    case 'produced': {
      const recipe = world.recipes[ev.recipe]
      if (recipe) {
        for (const input of recipe.inputs) {
          removeLots(state, input.item, input.qty * ev.batches)
        }
      }
      addLot(state, ev.item, makeLot(world, ev.item, ev.qty, ev.unitCost, state.day))
      break
    }

    case 'price_posted':
      state.signBoard[ev.item] = ev.price
      state.priceRecord[ev.verdict] += 1
      break

    case 'price_removed':
      delete state.signBoard[ev.item]
      break

    case 'book_read': {
      const book = world.books[ev.book]
      if (!state.readBooks.includes(ev.book)) state.readBooks.push(ev.book)
      for (const r of ev.recipes) {
        if (!state.knownRecipes.includes(r)) state.knownRecipes.push(r)
      }
      if (ev.fee > 0) {
        spend(state, 'library_fee', `Read "${book?.title ?? ev.book}"`, ev.fee)
      }
      break
    }

    case 'customer_arrived': {
      const mem = (state.customers[ev.customer] ??= {
        id: ev.customer,
        name: ev.name,
        regard: 0,
        visits: 0,
        purchases: 0,
        disappointments: 0,
        interests: [],
      })
      state.arrivalIndex += 1
      // Minding the shop passes the time; being out already spent it.
      if (!ev.unattended && ev.atHour > state.hour) state.hour = ev.atHour
      mem.visits += 1
      mem.lastVisitDay = state.day
      if (!mem.interests.includes(ev.wants)) mem.interests.push(ev.wants)
      if (ev.unattended) {
        // Nobody was minding the shop. They walk on.
        mem.disappointments += 1
        mem.regard -= 0.15
      }
      break
    }

    case 'customer_left': {
      /**
       * A shop that has not got the thing today has not wronged anybody.
       *
       * Calibration found this was a death spiral: one person cannot make
       * everything a town wants, so most visits ended in "not stocked", each
       * cost regard, and footfall halved over three weeks purely for the
       * crime of being a small shop. What should cost you standing is
       * overcharging and breaking promises, not a short shelf.
       */
      const mem = state.customers[ev.customer]
      if (mem && ev.reason !== 'satisfied') mem.regard = clamp(mem.regard - 0.01, -1, 1)
      break
    }

    case 'sale_made': {
      removeLots(state, ev.item, ev.qty)
      const revenue = ev.unitPrice * ev.qty
      earn(
        state,
        'sale',
        `Sold ${itemQty(world, ev.item, ev.qty)}`,
        revenue,
        ev.cogs,
      )
      const mem = state.customers[ev.customer]
      if (mem) {
        mem.purchases += ev.qty
        mem.regard = clamp(mem.regard + 0.2, -1, 1)
      }
      break
    }

    case 'sale_refused': {
      const mem = state.customers[ev.customer]
      if (mem) {
        mem.disappointments += 1
        mem.regard = clamp(mem.regard - (ev.reason === 'too_dear' ? 0.25 : 0.1), -1, 1)
      }
      break
    }

    case 'order_placed':
      state.orders.push({ ...ev.order })
      break

    case 'stock_set_aside': {
      const order = state.orders.find((o) => o.id === ev.orderId)
      if (order) order.reserved += ev.qty
      state.reserved[ev.item] = (state.reserved[ev.item] ?? 0) + ev.qty
      break
    }

    case 'stock_released': {
      const order = state.orders.find((o) => o.id === ev.orderId)
      if (order) order.reserved = Math.max(0, order.reserved - ev.qty)
      const left = (state.reserved[ev.item] ?? 0) - ev.qty
      if (left > 0) state.reserved[ev.item] = left
      else delete state.reserved[ev.item]
      break
    }

    case 'order_fulfilled': {
      const order = state.orders.find((o) => o.id === ev.orderId)
      if (order) {
        order.status = 'fulfilled'
        // Whatever was put by for this order goes out with it.
        if (order.reserved > 0) {
          const left = (state.reserved[order.item] ?? 0) - order.reserved
          if (left > 0) state.reserved[order.item] = left
          else delete state.reserved[order.item]
          order.reserved = 0
        }
        removeLots(state, order.item, order.qty)
        earn(
          state,
          'sale',
          `Order for ${state.customers[order.customer]?.name ?? 'a customer'}`,
          order.unitPrice * order.qty,
          ev.cogs,
        )
        const mem = state.customers[order.customer]
        if (mem) {
          mem.purchases += order.qty
          mem.regard = clamp(mem.regard + 0.3, -1, 1)
        }
      }
      break
    }

    case 'order_missed': {
      const order = state.orders.find((o) => o.id === ev.orderId)
      if (order) {
        order.status = 'missed'
        // Nobody is coming for it now; back on the shelf.
        if (order.reserved > 0) {
          const left = (state.reserved[order.item] ?? 0) - order.reserved
          if (left > 0) state.reserved[order.item] = left
          else delete state.reserved[order.item]
          order.reserved = 0
        }
        const mem = state.customers[order.customer]
        if (mem) {
          mem.disappointments += 1
          mem.regard = clamp(mem.regard - 0.4, -1, 1)
        }
      }
      break
    }

    case 'equipment_sold': {
      const idx = state.equipment.findIndex((e) => e.item === ev.item)
      if (idx >= 0) state.equipment.splice(idx, 1)
      earn(
        state,
        'equipment_sold',
        `${ev.forced ? 'Repossessed' : 'Sold back'}: ${itemName(world, ev.item)}`,
        ev.price,
      )
      if (!ev.forced) state.equipmentSaleDays.push(state.day)
      break
    }

    case 'rent_paid':
      spend(state, 'rent', `Rent for the shop`, ev.amount)
      break

    case 'living_bought':
      spend(state, 'living', `Your own keep \u2014 ${ev.lines.map((l) => l.what).join(', ')}`, ev.total)
      break

    case 'spoiled': {
      let total = 0
      const parts: string[] = []
      for (const line of ev.lines) {
        total += line.cost
        removeLots(state, line.item, line.qty)
        parts.push(itemQty(world, line.item, line.qty))
      }
      if (total > 0) {
        // Spoilage is a loss of goods, not of cash; recorded at zero so the
        // balance stays truthful while the loss is still visible.
        state.ledger.push({
          day: state.day,
          kind: 'spoilage',
          description: `Spoiled: ${parts.join(', ')}`,
          amount: 0,
          cogs: total,
          balanceAfter: state.cash,
        })
      }
      break
    }

    case 'politeness_judged': {
      // Decaying running average, so one curt exchange does not define the
      // shop and one charming one does not excuse a week of rudeness.
      state.politeness = clamp(state.politeness * 0.8 + ev.score * 0.2, -1, 1)
      const mem = state.customers[ev.customer]
      if (mem) mem.regard = clamp(mem.regard + ev.score * 0.1, -1, 1)
      break
    }

    case 'diary_written':
      state.diary[ev.day] = ev.text
      break

    case 'shop_closed':
      state.dayOpen = false
      // The evening follows on by itself. Asking every single night whether
      // to light a candle is a chore, not a decision.
      state.evening = true
      if (ev.atHour > state.hour) state.hour = ev.atHour
      break

    case 'worked_late':
      // Paid for when the lamp is actually lit, not for going to bed early.
      state.lampLit = true
      spend(state, 'living', 'Lamp oil, to work on after dark', ev.oil)
      break

    case 'day_ended':
      state.dayOpen = false
      state.evening = false
      state.lampLit = false
      break

    case 'month1_verdict':
      if (ev.passed) state.status = 'month1_passed'
      break

    case 'game_lost':
      state.status = 'lost'
      state.lostReason = ev.reason
      break
  }
}

function itemName(world: World, item: string, qty = 1): string {
  const def = world.items[item]
  if (!def) return item
  return qty === 1 ? def.name : bareNoun(def)
}

/** "11 lb of dried beans", for ledger lines that carry a quantity. */
function itemQty(world: World, item: string, qty: number): string {
  const def = world.items[item]
  return def ? describeQty(def, qty) : `${qty} ${item}`
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function spend(state: GameState, kind: LedgerKind, description: string, amount: Minor): void {
  state.cash -= amount
  state.ledger.push({
    day: state.day,
    kind,
    description,
    amount: -amount,
    balanceAfter: state.cash,
  })
}

function earn(
  state: GameState,
  kind: LedgerKind,
  description: string,
  amount: Minor,
  cogs?: Minor,
): void {
  state.cash += amount
  const entry = {
    day: state.day,
    kind,
    description,
    amount,
    balanceAfter: state.cash,
  } as GameState['ledger'][number]
  if (cogs !== undefined) entry.cogs = cogs
  state.ledger.push(entry)
}

/** A blank state, before `game_started` is applied. */
export function emptyState(seed: number, difficulty: keyof typeof DIFFICULTIES): GameState {
  return {
    seed,
    difficulty,
    playerName: '',
    shopName: '',
    town: '',
    profile: { weights: {} },
    townsfolk: [],
    todaysArrivals: [],
    arrivalIndex: 0,
    day: 0,
    hour: 0,
    dayOpen: false,
    evening: false,
    lampLit: false,
    cash: 0,
    inventory: {},
    equipment: [],
    knownRecipes: [],
    readBooks: [],
    signBoard: {},
    reserved: {},
    ledger: [],
    orders: [],
    diary: {},
    customers: {},
    priceRecord: { below_cost: 0, cheap: 0, fair: 0, dear: 0, outrageous: 0 },
    politeness: 0,
    reputation: 0,
    equipmentSaleDays: [],
    status: 'playing',
    rngState: seed >>> 0,
  }
}
