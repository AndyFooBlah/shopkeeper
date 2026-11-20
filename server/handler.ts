import { MissingKeyError, converse, diary } from './claude'
import { MAX_PLAYER_CHARS, type ConverseRequest } from '../src/ai/contract'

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

export async function handle(req: MiniRequest): Promise<MiniResponse> {
  const path = (req.url ?? '').split('?')[0]

  if (path === '/api/health') {
    // Reports only WHETHER a key is configured, never any part of it.
    return { status: 200, body: { ok: true, model: Boolean(process.env.ANTHROPIC_API_KEY?.trim()) } }
  }

  if (path === '/api/diary') {
    if (req.method !== 'POST') return { status: 405, body: { error: 'use POST' } }
    if (overRateLimit()) return { status: 429, body: { error: 'too many requests' } }
    const d = req.body as { facts?: unknown } | undefined
    if (!d || typeof d.facts !== 'string' || d.facts.length > 2000) {
      return { status: 400, body: { error: 'malformed request' } }
    }
    try {
      return { status: 200, body: { text: await diary(req.body as Parameters<typeof diary>[0]) } }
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
    const result = await converse({
      ...body,
      history: (body.history ?? []).slice(-12),
      playerSaid: body.playerSaid,
    } as ConverseRequest)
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
