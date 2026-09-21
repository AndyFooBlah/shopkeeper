import type { Minor } from './money'

export type ItemId = string
export type RecipeId = string
export type BookId = string
export type CustomerId = string
export type SupplierId = string
export type OrderId = string

export type Difficulty = 'easy' | 'medium' | 'hard'

// ---------------------------------------------------------------------------
// Content definitions (static; come from the curated pool, see design.md 6.1)
// ---------------------------------------------------------------------------

export type ItemKind = 'raw' | 'finished' | 'equipment'

/**
 * How well a piece of equipment holds its value when sold back.
 * Cast iron holds; sewing machines do not. (design.md 6.6)
 */
export type Durability = 'sturdy' | 'standard' | 'complex'

export interface ItemDef {
  id: ItemId
  name: string
  /** Plural for customer dialogue and the sign board: "3 apple pies". */
  plural?: string
  kind: ItemKind
  /** Unit of sale: 'each', 'lb', 'yard', 'dozen'. */
  unit: string
  /**
   * Supplier list price. Raw materials and equipment have one; finished goods
   * the player makes do not (their cost comes from their recipe).
   */
  listPrice?: Minor
  /** Days before a lot spoils. Absent means it keeps indefinitely. */
  shelfLifeDays?: number
  /** Equipment only. */
  durability?: Durability
  /** Which supplier stocks it. */
  supplier?: SupplierId
  /** Loose categories used for demand profiles and library books. */
  tags: string[]
  /** Short period-flavoured description for the UI. */
  blurb?: string
}

export interface RecipeDef {
  id: RecipeId
  name: string
  output: { item: ItemId; qty: number }
  inputs: { item: ItemId; qty: number }[]
  /** Equipment that must be owned and free. */
  equipment: ItemId[]
  /** Working hours consumed. Time is the production constraint (design.md 5). */
  hours: number
  /** The library book that teaches it. */
  book: BookId
}

export interface BookDef {
  id: BookId
  title: string
  /** Hours to read. */
  hours: number
  fee?: Minor
  tags: string[]
}

export interface SupplierDef {
  id: SupplierId
  name: string
  /** Hours for a round trip from the shop. */
  travelHours: number
  blurb?: string
}

/** The whole static content pool for one game, after subsampling. */
export interface World {
  items: Record<ItemId, ItemDef>
  recipes: Record<RecipeId, RecipeDef>
  books: Record<BookId, BookDef>
  suppliers: Record<SupplierId, SupplierDef>
}

// ---------------------------------------------------------------------------
// Dynamic state
// ---------------------------------------------------------------------------

/**
 * A parcel of stock bought or made at one time and at one cost.
 *
 * Lots exist so that cost of goods is honest rather than averaged: when a pie
 * is sold, the ledger can say exactly what the apples in it cost, which is
 * most of the educational payload (design.md 8.1).
 */
export interface Lot {
  qty: number
  /** Cost per unit when acquired. */
  unitCost: Minor
  acquiredDay: number
  /** Day this lot spoils, if perishable. */
  expiresDay?: number
}

export interface OwnedEquipment {
  item: ItemId
  purchasePrice: Minor
  purchasedDay: number
  /** Day-hour this becomes free again; used to model occupancy. */
  busyUntilHour?: number
}

export interface Order {
  id: OrderId
  customer: CustomerId
  item: ItemId
  qty: number
  /** Units set aside on the shelf for this order and not for sale. */
  reserved: number
  /** The price agreed when the order was taken; binding. */
  unitPrice: Minor
  placedDay: number
  dueDay: number
  status: 'open' | 'fulfilled' | 'missed'
}

export type LedgerKind =
  | 'sale'
  | 'supplies'
  | 'equipment_bought'
  | 'equipment_sold'
  | 'rent'
  | 'library_fee'
  | 'spoilage'
  | 'living'

export interface LedgerEntry {
  day: number
  kind: LedgerKind
  description: string
  /** Positive is money in, negative is money out. */
  amount: Minor
  /**
   * For sales: what the goods sold actually cost. Shown beside the sale so the
   * player sees revenue, cost and profit together.
   */
  cogs?: Minor
  balanceAfter: Minor
}

export interface CustomerMemory {
  id: CustomerId
  name: string
  /** Rises with good dealings, falls with bad. Drives return likelihood. */
  regard: number
  visits: number
  purchases: number
  /** Days on which this customer was turned away or let down. */
  disappointments: number
  lastVisitDay?: number
  /** Items this customer has asked after before. */
  interests: ItemId[]
}

export type PriceVerdictName = 'below_cost' | 'cheap' | 'fair' | 'dear' | 'outrageous'

export type GameStatus = 'playing' | 'lost' | 'month1_passed' | 'finished'

export interface GameState {
  /** The town's wants for this game; drifts in harder settings. */
  profile: import('./demand').TownProfile
  /** The named residents who may walk in. */
  townsfolk: import('./demand').Townsperson[]
  /** Today's bell-rings, in order, resolved when the day starts. */
  todaysArrivals: import('./demand').Arrival[]
  /** How many of today's arrivals have been dealt with. */
  arrivalIndex: number

  // identity
  seed: number
  difficulty: Difficulty
  playerName: string
  shopName: string
  town: string

  // clock
  day: number
  /** Hours elapsed in the current day, from opening. */
  hour: number
  dayOpen: boolean
  /** Sitting up after closing, working by candlelight. */
  evening: boolean
  /** The lamp has been lit tonight, and the oil paid for. */
  lampLit: boolean

  // money and goods
  cash: Minor
  inventory: Record<ItemId, Lot[]>
  equipment: OwnedEquipment[]
  knownRecipes: RecipeId[]
  readBooks: BookId[]
  /** Posted prices. Binding: conversation may discount but never exceed. */
  signBoard: Record<ItemId, Minor>
  /**
   * Goods put by for orders, per item.
   *
   * Stock and reservations are counted separately so the shelf can hold five
   * shirts of which three are spoken for. Without this an order could be sold
   * out from under itself by the next customer through the door.
   */
  reserved: Record<ItemId, number>

  // records
  ledger: LedgerEntry[]
  orders: Order[]
  diary: Record<number, string>
  customers: Record<CustomerId, CustomerMemory>

  // reputation and the resale ladder
  /**
   * Running tally of how the player's posted prices have judged out. Drives
   * the town's opinion, which is never shown as a number (design.md 8.3).
   */
  priceRecord: Record<PriceVerdictName, number>
  /**
   * How civilly the shop has been dealing lately, -1..1.
   *
   * Judged by the model after each counter conversation and kept as a decaying
   * running average. It shifts every customer's demand curve slightly; it is
   * never a substitute for pricing fairly.
   */
  politeness: number
  reputation: number
  /** Days on which equipment was voluntarily sold, for the trailing window. */
  equipmentSaleDays: number[]

  // progress
  status: GameStatus
  lostReason?: string
  rngState: number
}
