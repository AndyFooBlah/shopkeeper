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
