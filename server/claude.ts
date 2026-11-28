import Anthropic from '@anthropic-ai/sdk'
import { diarySystemPrompt, diaryUserPrompt, systemPrompt, userPrompt, type DiaryRequest } from './prompts.ts'
import type { ConverseRequest, ConverseResponse, Proposal } from '../src/ai/contract.ts'

/**
 * Claude client. Runs ONLY on the server.
 *
 * The API key is read from the environment here and never leaves this process.
 * It must never be bundled, logged, or returned to the browser: a key in a
 * compiled bundle gets scraped and abused within days.
 *
 * WHY CLAUDE AND NOT GEMINI (2026-11-19, owner's decision)
 *
 * This is a game for children, and Google's Gemini API Additional Terms
 * ("Age Requirements") and Cloud Service Specific Terms 20(d) bar their
 * generative AI in any service "directed towards or is likely to be accessed
 * by individuals under the age of 18" -- no exception, no approval route, no
 * consent path, and 20(f) permits immediate suspension. Anthropic's Usage
 * Policy instead permits products serving minors subject to additional
 * guidelines, which docs/child-safety.md records us meeting one by one.
 */

/**
 * Checked against the Anthropic model documentation on 2026-11-19.
 *
 * Claude Haiku 5.5 rather than a larger model, deliberately, and the owner
 * delegated the choice. The counter customer speaks one or two sentences in a
 * period voice and returns a proposal the engine then refuses or accepts on
 * its own authority; there is no reasoning here for a bigger model to do. What
 * there is instead is a child standing at a counter waiting for an answer, and
 * several hundred such answers a month. At $0.10/$1M in and $0.50/$1M out this
 * is also about seven times cheaper on input than the Gemini Flash model it
 * replaces, so the move off Google costs nothing.
 *
 * SHOPKEEPER_MODEL overrides it, so trying `claude-sonnet-5-5` against a real
 * child is a config change rather than a deploy.
 */
const MODEL = process.env.SHOPKEEPER_MODEL ?? 'claude-haiku-5-5'

/**
 * Thinking off, effort low.
 *
 * Documented as accepted on Claude Haiku 5.5 at effort `high` or below.
 * UNVERIFIED AGAINST THE LIVE API: there was no Anthropic key on the machine
 * when this was written, so the first thing to check when one arrives is that
 * this combination does not 400. It fails safe if it does -- handler.ts turns
 * any error into the scripted fallback and the game carries on -- but it would
 * fail silently, which is the kind of quiet nothing this project has been
 * bitten by before.
 *
 * Note for anyone adding a third call here: unlike the Gemini client this
 * replaced, thinking is controlled by this field and not as a side effect of
 * the response schema.
 */
const THINKING = { type: 'disabled' } as const
const EFFORT = 'low' as const

export class MissingKeyError extends Error {}

/** Shorter than this and it is a placeholder, not a key. See `client()`. */
export const MIN_KEY_CHARS = 30

/** Whether a usable key is configured. The health endpoint reports this. */
export function hasKey(): boolean {
  const k = process.env.ANTHROPIC_API_KEY?.trim()
  return Boolean(k && k.length >= MIN_KEY_CHARS)
}

/** Shape only. `normalise` below is what actually enforces the contract. */
const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    say: { type: 'string' },
    politeness: { type: 'number' },
    proposal: {
      type: 'object',
      properties: {
        intent: { type: 'string', enum: ['agree_sale', 'place_order', 'decline', 'none'] },
        qty: { type: 'integer' },
        unitPrice: {
          type: 'integer',
          description:
            'Price per item as a WHOLE NUMBER OF CENTS. 25 means twenty-five cents. Never dollars, never a decimal.',
        },
        dueInDays: { type: 'integer' },
      },
      required: ['intent'],
      additionalProperties: false,
    },
  },
  required: ['say', 'proposal', 'politeness'],
  additionalProperties: false,
} as const

function client(): Anthropic {
  /**
   * Blank, or too short to be a key, counts as absent.
   *
   * A Secret Manager entry holding a placeholder, or an env var set to the
   * empty string by a deploy that meant well, used to sail past a plain
   * falsy check and produce a 401 on every call -- which the handler turns
   * into the scripted fallback, correctly, but silently, at the cost of a
   * round trip each time, and with /api/health cheerfully reporting that a
   * model is configured. "No key configured" is the truthful reading.
   *
   * The length floor is here because the blank check alone was not enough:
   * on 2026-11-20 a placeholder string went into the secret verbatim, and
   * nothing in the system could tell it from a key. Real keys are about a
   * hundred characters; nothing near MIN_KEY_CHARS can be one. This is a
   * guard against a typo, not against an attacker, and a wrong-but-plausible
   * key still fails the only way it can -- at the API.
   */
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey || apiKey.length < MIN_KEY_CHARS) {
    throw new MissingKeyError('ANTHROPIC_API_KEY is not set to a usable key')
  }
  return new Anthropic({ apiKey })
}

/**
 * Token counts, never content.
 *
 * What a child types is not logged and must not be -- docs/child-safety.md
 * says so publicly and it stays true: this records how many tokens a call
 * used and nothing about what was in them. It exists so the cost of the
 * conversation layer is a measured number rather than an estimate, and so a
 * sudden change in it is visible in the Cloud Run logs.
 */
function recordUsage(call: 'converse' | 'diary', message: Anthropic.Message): void {
  // Logging must never be able to break a sale. If the shape ever changes,
  // the count goes missing and the customer is still served.
  try {
    const u = message.usage
    console.log(
      `[usage] ${call} model=${message.model ?? '?'} in=${u?.input_tokens ?? '?'}` +
        ` out=${u?.output_tokens ?? '?'} stop=${message.stop_reason ?? '?'}`,
    )
  } catch {
    /* nothing to be done */
  }
}

/** The single text block of a response, or '' if the model returned none. */
function onlyText(message: Anthropic.Message): string {
  for (const block of message.content) if (block.type === 'text') return block.text
  return ''
}

/**
 * A safety decline is not an error, it is an answer.
 *
 * `stop_reason: 'refusal'` arrives as a normal 200 with no usable content.
 * Treating it as a crash would put a scripted line in the customer's mouth as
 * though nothing had happened; what should happen is what happens when a
 * customer does not care for how they were spoken to.
 */
function refused(message: Anthropic.Message): boolean {
  return message.stop_reason === 'refusal'
}

export async function converse(
  req: ConverseRequest,
  signal?: AbortSignal,
): Promise<ConverseResponse> {
  const message = await client().messages.create(
    {
      model: MODEL,
      max_tokens: 400,
      thinking: THINKING,
      output_config: {
        effort: EFFORT,
        format: { type: 'json_schema', schema: RESPONSE_SCHEMA },
      },
      system: systemPrompt(req),
      messages: [{ role: 'user', content: userPrompt(req) }],
    },
    { signal: signal ?? null },
  )

  recordUsage('converse', message)

  if (refused(message)) {
    return {
      say: 'I think I will leave it today. Good day to you.',
      proposal: { intent: 'decline' },
      politeness: 0,
      source: 'fallback',
    }
  }

  const text = onlyText(message)
  if (!text) throw new Error('claude returned no content')
  return normalise(JSON.parse(text) as unknown)
}

/**
 * Coerce whatever came back into the contract.
 *
 * The model is a source of words and suggestions, not of truth: anything
 * malformed collapses to "nothing was agreed", which the engine treats as an
 * ordinary continuing conversation.
 */
export function normalise(raw: unknown): ConverseResponse {
  const r = (raw ?? {}) as Record<string, unknown>
  const say = typeof r.say === 'string' ? r.say.trim().slice(0, 400) : ''
  const politeness =
    typeof r.politeness === 'number' && Number.isFinite(r.politeness)
      ? Math.max(-1, Math.min(1, r.politeness))
      : 0

  let proposal: Proposal = { intent: 'none' }
  const p = r.proposal as Record<string, unknown> | undefined
  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null

  /**
   * Prices are whole cents, but the model sometimes answers in dollars: asked
   * about "two bits" it returned unitPrice 0.25 rather than 25. A fractional
   * value can only be dollars, since there is nothing smaller than a cent, so
   * it is scaled rather than rounded away to zero. Caught by talking to the
   * real model; the mocked tests could never have found it.
   */
  const cents = (v: unknown): number | null => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return null
    return Number.isInteger(v) ? v : Math.round(v * 100)
  }

  if (p && typeof p.intent === 'string') {
    if (p.intent === 'agree_sale') {
      const qty = num(p.qty)
      const unitPrice = cents(p.unitPrice)
      if (qty !== null && unitPrice !== null && qty > 0 && unitPrice >= 0) {
        proposal = { intent: 'agree_sale', qty, unitPrice }
      }
    } else if (p.intent === 'place_order') {
      const qty = num(p.qty)
      const unitPrice = cents(p.unitPrice)
      const dueInDays = num(p.dueInDays)
      /**
       * A promise with a vague date is still a promise.
       *
       * Dropping the whole order because dueInDays was missing produced the
       * worst possible outcome in play: the conversation read as an agreement,
       * nothing went in the order book, and the customer stood at the counter
       * with nothing left to settle. Three days is the default.
       */
      if (qty !== null && unitPrice !== null && qty > 0) {
        proposal = {
          intent: 'place_order',
          qty,
          unitPrice,
          dueInDays: Math.min(14, Math.max(1, dueInDays ?? 3)),
        }
      }
    } else if (p.intent === 'decline') {
      proposal = { intent: 'decline' }
    }
  }

  return { say, proposal, politeness, source: 'model' }
}

/** One diary entry, in the shopkeeper's voice. */
export async function diary(req: DiaryRequest, signal?: AbortSignal): Promise<string> {
  const message = await client().messages.create(
    {
      model: MODEL,
      max_tokens: 400,
      thinking: THINKING,
      output_config: {
        effort: EFFORT,
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: { text: { type: 'string' } },
            required: ['text'],
            additionalProperties: false,
          },
        },
      },
      system: diarySystemPrompt(req),
      messages: [{ role: 'user', content: diaryUserPrompt(req) }],
    },
    { signal: signal ?? null },
  )

  /**
   * A refused or empty diary entry is not worth a crash.
   *
   * The caller writes the engine's own plain account of the day instead,
   * which is always truthful and is a perfectly good diary entry. The diary
   * must never hold up the close of a day.
   */
  recordUsage('diary', message)
  if (refused(message)) throw new Error('claude declined the diary entry')

  const text = onlyText(message)
  if (!text) throw new Error('claude returned no content')
  const parsed = JSON.parse(text) as { text?: unknown }
  return typeof parsed.text === 'string' ? parsed.text : ''
}
