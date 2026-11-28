import { MissingKeyError, converse, diary, hasKey } from './claude.ts'
import {
  MAX_FACTS_CHARS,
  MAX_HISTORY,
  MAX_NAME_CHARS,
  MAX_PLAYER_CHARS,
  MAX_UTTERANCE_CHARS,
  type ConverseRequest,
  type CustomerBrief,
  type ShopBrief,
  type Utterance,
} from '../src/ai/contract.ts'

/**
 * A framework-free request handler, so the same code can sit behind the Vite
 * dev server, a Node process, Cloud Run or a Firebase function without being
 * rewritten. Deployment target is deliberately unfixed (design.md 14.2).
 */

export interface MiniRequest {
  method: string | undefined
  url: string | undefined
  body: unknown
}

export interface MiniResponse {
  status: number
  body: unknown
}

/** Per-process rate limit, so a stuck client cannot run up a bill. */
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 120
let windowStart = Date.now()
let callsThisWindow = 0

function overRateLimit(): boolean {
  const now = Date.now()
  if (now - windowStart > WINDOW_MS) {
    windowStart = now
    callsThisWindow = 0
  }
  callsThisWindow += 1
  return callsThisWindow > MAX_PER_WINDOW
}

/**
 * Bound what one call can cost.
 *
 * The rate limiter counts calls; this bounds the size of one. Everything that
 * is interpolated into a prompt is clipped here, at the edge, rather than
 * trusted because the game's own client would never send anything long. The
 * client is in the player's browser and can be replaced.
 *
 * Clipping rather than rejecting is deliberate: an over-long field is far
 * more likely to be a bug or a curious child than an attack, and the game
 * should carry on. The bill is what is being protected, not the prose.
 */
function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

function cents(v: unknown): number | null {
  return v === null || v === undefined ? null : num(v)
}

function boundCustomer(c: Partial<CustomerBrief>): CustomerBrief {
  return {
    name: text(c.name, MAX_NAME_CHARS),
    wants: text(c.wants, MAX_NAME_CHARS),
    wantsLabel: text(c.wantsLabel, MAX_NAME_CHARS),
    qty: num(c.qty),
    regard: num(c.regard),
    visits: num(c.visits),
    disappointed: Boolean(c.disappointed),
  }
}

function boundShop(s: Partial<ShopBrief>): ShopBrief {
  return {
    shopName: text(s.shopName, MAX_NAME_CHARS),
    town: text(s.town, MAX_NAME_CHARS),
    day: num(s.day),
    daysToVerdict: num(s.daysToVerdict),
    postedPrice: cents(s.postedPrice),
    inStock: num(s.inStock),
    unitCost: cents(s.unitCost),
    currencyHint: text(s.currencyHint, MAX_NAME_CHARS),
  }
}

/** Exported so the bounds can be asserted without calling the provider. */
export function boundConverse(body: Partial<ConverseRequest>): ConverseRequest {
  return {
    customer: boundCustomer(body.customer ?? {}),
    shop: boundShop(body.shop ?? {}),
    history: boundHistory(body.history),
    playerSaid: text(body.playerSaid, MAX_PLAYER_CHARS),
    difficulty: body.difficulty as ConverseRequest['difficulty'],
  }
}

function boundHistory(h: unknown): Utterance[] {
  if (!Array.isArray(h)) return []
  return h.slice(-MAX_HISTORY).map((u: Partial<Utterance>) => ({
    who: u?.who === 'shopkeeper' ? 'shopkeeper' : 'customer',
    text: text(u?.text, MAX_UTTERANCE_CHARS),
  }))
}

export async function handle(req: MiniRequest): Promise<MiniResponse> {
  const path = (req.url ?? '').split('?')[0]

  if (path === '/api/health') {
    // Reports only WHETHER a key is configured, never any part of it.
    return { status: 200, body: { ok: true, model: hasKey() } }
  }

  if (path === '/api/diary') {
    if (req.method !== 'POST') return { status: 405, body: { error: 'use POST' } }
    if (overRateLimit()) return { status: 429, body: { error: 'too many requests' } }
    const d = req.body as Record<string, unknown> | undefined
    if (!d || typeof d.facts !== 'string' || d.facts.length > MAX_FACTS_CHARS) {
      return { status: 400, body: { error: 'malformed request' } }
    }
    try {
      const bounded = {
        playerName: text(d.playerName, MAX_NAME_CHARS),
        shopName: text(d.shopName, MAX_NAME_CHARS),
        town: text(d.town, MAX_NAME_CHARS),
        day: num(d.day),
        facts: d.facts,
      }
      return { status: 200, body: { text: await diary(bounded) } }
    } catch (err) {
      if (err instanceof MissingKeyError) return { status: 503, body: { error: 'unavailable' } }
      console.error('[diary]', err instanceof Error ? err.message : err)
      return { status: 502, body: { error: 'diary failed' } }
    }
  }

  if (path !== '/api/converse') return { status: 404, body: { error: 'not found' } }
  if (req.method !== 'POST') return { status: 405, body: { error: 'use POST' } }
  if (overRateLimit()) return { status: 429, body: { error: 'too many requests' } }

  const body = req.body as Partial<ConverseRequest> | undefined
  if (!body?.customer || !body.shop || typeof body.playerSaid !== 'string') {
    return { status: 400, body: { error: 'malformed request' } }
  }
  if (body.playerSaid.length > MAX_PLAYER_CHARS) {
    return { status: 400, body: { error: 'too long' } }
  }

  try {
    const result = await converse(boundConverse(body))
    return { status: 200, body: result }
  } catch (err) {
    if (err instanceof MissingKeyError) {
      return { status: 503, body: { error: 'conversation unavailable' } }
    }
    // Log server-side, return nothing that could carry upstream detail.
    console.error('[converse]', err instanceof Error ? err.message : err)
    return { status: 502, body: { error: 'conversation failed' } }
  }
}
