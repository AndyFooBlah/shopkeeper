/**
 * The wire contract between the browser and the conversation proxy.
 *
 * Shared by both sides so they cannot drift. Nothing here carries game state
 * the engine owns: the model is given what a shopkeeper standing at the
 * counter would know, and it returns words plus a PROPOSAL. The engine
 * decides whether the proposal happens (design.md 13.1).
 */

export interface CustomerBrief {
  name: string
  /** What they came in for. */
  wants: string
  wantsLabel: string
  qty: number
  /** How they feel about the shopkeeper, -1..1. */
  regard: number
  visits: number
  /** True if they have been let down before. */
  disappointed: boolean
}

export interface ShopBrief {
  shopName: string
  town: string
  day: number
  /** Working days remaining before the relative's verdict. */
  daysToVerdict: number
  /** Posted price in minor units, if the item is on the sign board. */
  postedPrice: number | null
  /** Units on the shelf right now. */
  inStock: number
  /** What one costs the shop in materials, for the customer's sense of fairness. */
  unitCost: number | null
  currencyHint: string
}

export type Proposal =
  | { intent: 'agree_sale'; qty: number; unitPrice: number }
  | { intent: 'place_order'; qty: number; unitPrice: number; dueInDays: number }
  | { intent: 'decline' }
  | { intent: 'none' }

export interface Utterance {
  who: 'customer' | 'shopkeeper'
  text: string
}

export interface ConverseRequest {
  customer: CustomerBrief
  shop: ShopBrief
  history: Utterance[]
  playerSaid: string
  difficulty: 'easy' | 'medium' | 'hard'
}

export interface ConverseResponse {
  /** What the customer says back. */
  say: string
  /** A structured action for the engine to validate. */
  proposal: Proposal
  /** How civilly the shopkeeper just spoke, -1 curt .. 1 warm. */
  politeness: number
  /** Where this reply came from, for diagnostics and tests. */
  source: 'model' | 'fallback'
}

export const MAX_PLAYER_CHARS = 300

/**
 * Every other string that reaches a prompt is bounded too.
 *
 * `playerSaid` was capped from the start and nothing else was, which left the
 * briefs and the remembered dialogue open: a modified client could put a
 * paragraph in `customer.name`, or twelve long turns in `history`, and
 * multiply the input tokens of one request without making more requests. The
 * rate limiter counts calls, not size, so it does not see that. These bound
 * the cost of a call the way the limiter bounds the number of them.
 */
/** One remembered line. Longer than any the model will produce at 400 tokens. */
export const MAX_UTTERANCE_CHARS = 600
/** A name, a town, a goods label. "Mrs Abernathy", "Sunday dress". */
export const MAX_NAME_CHARS = 80
/** Turns of dialogue carried into the prompt. */
export const MAX_HISTORY = 12
/** The diary's account of the day, which the engine writes, not the player. */
export const MAX_FACTS_CHARS = 2000
