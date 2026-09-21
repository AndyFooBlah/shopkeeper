import type {
  BookId,
  CustomerId,
  Difficulty,
  ItemId,
  Order,
  OrderId,
  PriceVerdictName,
  RecipeId,
  SupplierId,
} from './types'
import type { Minor } from './money'
import type { Arrival, TownProfile, Townsperson } from './demand'

/**
 * The event log.
 *
 * Every event is RESOLVED: any randomness (which customer arrived, what they
 * want) is decided when the event is created and then recorded. Replay is
 * therefore pure application with no dice and, crucially, no model calls —
 * scrubbing back through days must never re-run the LLM (design.md 14.1).
 */
export type GameEvent =
  | {
      t: 'game_started'
      seed: number
      difficulty: Difficulty
      playerName: string
      shopName: string
      town: string
      startCash: Minor
      knownRecipes: RecipeId[]
      profile: TownProfile
      townsfolk: Townsperson[]
    }
  | { t: 'day_started'; day: number; arrivals: Arrival[] }
  | { t: 'hours_spent'; hours: number; reason: string }
  | {
      t: 'supplies_bought'
      supplier: SupplierId
      lines: { item: ItemId; qty: number; unitPrice: Minor }[]
      total: Minor
    }
  | { t: 'equipment_bought'; item: ItemId; price: Minor }
  | {
      t: 'produced'
      recipe: RecipeId
      batches: number
      item: ItemId
      qty: number
      unitCost: Minor
    }
  | { t: 'price_posted'; item: ItemId; price: Minor; verdict: PriceVerdictName }
  | { t: 'price_removed'; item: ItemId }
  | { t: 'book_read'; book: BookId; recipes: RecipeId[]; fee: Minor }
  | {
      t: 'customer_arrived'
      customer: CustomerId
      name: string
      wants: ItemId
      qty: number
      /** Hour of the shop day the bell rang, so a replay moves the clock too. */
      atHour: number
      /** True when nobody was minding the shop. */
      unattended: boolean
    }
  | {
      t: 'customer_left'
      customer: CustomerId
      /**
       * Why they went without buying.
       *
       * Kept apart because they are different mistakes and only some of them
       * are mistakes at all. "You have six but no price on them" read as "we
       * have none", which made the shop look broken to a player staring at a
       * full shelf.
       */
      reason: 'not_priced' | 'all_spoken_for' | 'not_stocked' | 'sent_away' | 'changed_mind'
    }
  | {
      t: 'sale_made'
      customer: CustomerId
      item: ItemId
      qty: number
      unitPrice: Minor
      cogs: Minor
    }
  | {
      t: 'sale_refused'
      customer: CustomerId
      item: ItemId
      quotedPrice: Minor
      reason: 'too_dear' | 'no_stock' | 'cannot_afford'
    }
  | { t: 'order_placed'; order: Order }
  | { t: 'order_fulfilled'; orderId: OrderId; cogs: Minor }
  | { t: 'stock_set_aside'; orderId: OrderId; item: ItemId; qty: number }
  | { t: 'stock_released'; orderId: OrderId; item: ItemId; qty: number }
  | { t: 'order_missed'; orderId: OrderId }
  | {
      t: 'equipment_sold'
      item: ItemId
      price: Minor
      forced: boolean
    }
  | { t: 'rent_paid'; amount: Minor; day: number }
  | {
      t: 'living_bought'
      tier: string
      lines: { what: string; cost: Minor }[]
      total: Minor
      note: string
    }
  | { t: 'spoiled'; lines: { item: ItemId; qty: number; cost: Minor }[] }
  | { t: 'profile_drifted'; item: ItemId; weight: number }
  | { t: 'politeness_judged'; customer: CustomerId; score: number; note?: string }
  | { t: 'diary_written'; day: number; text: string }
  | {
      t: 'shop_closed'
      day: number
      /** Dusk: whatever was left of the working day goes with the light. */
      atHour: number
    }
  | { t: 'worked_late'; day: number; oil: Minor }
  | {
      t: 'day_ended'
      day: number
      /** What the shop was worth at close, so progress can be charted later. */
      netWorth: Minor
      cash: Minor
    }
  | { t: 'month1_verdict'; passed: boolean; netWorth: Minor }
  | { t: 'game_lost'; reason: string }

export type GameEventType = GameEvent['t']

/** A log entry keeps the day so rewind can find its boundaries cheaply. */
export interface LoggedEvent {
  seq: number
  day: number
  event: GameEvent
}
