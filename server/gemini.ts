import { diarySystemPrompt, diaryUserPrompt, systemPrompt, userPrompt, type DiaryRequest } from './prompts'
import type { ConverseRequest, ConverseResponse, Proposal } from '../src/ai/contract'

/**
 * Gemini client. Runs ONLY on the server.
 *
 * The API key is read from the environment here and never leaves this process.
 * It must never be bundled, logged, or returned to the browser: a key in a
 * compiled bundle gets scraped and abused within days.
 */

/**
 * Verified against https://ai.google.dev/gemini-api/docs/models on 2026-09-19:
 * gemini-3.8-flash is the current stable Flash model. Re-verify before
 * changing this; removed models 404 with no warning.
 */
const MODEL = process.env.SHOPKEEPER_MODEL ?? 'gemini-3.8-flash'
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

/** Pinned on every call that generates prose a child will read. */
const HARM_CATEGORIES = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
] as const

export class MissingKeyError extends Error {}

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
          description: 'Price per item as a WHOLE NUMBER OF CENTS. 25 means twenty-five cents. Never dollars, never a decimal.',
        },
        dueInDays: { type: 'integer' },
      },
      required: ['intent'],
    },
  },
  required: ['say', 'proposal', 'politeness'],
}

export async function converse(
  req: ConverseRequest,
  signal?: AbortSignal,
): Promise<ConverseResponse> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new MissingKeyError('GEMINI_API_KEY is not set')

  const res = await fetch(`${ENDPOINT}/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    signal: signal ?? null,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt(req) }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt(req) }] }],
      generationConfig: {
        temperature: 0.85,
        /**
         * Thinking off.
         *
         * Measured on gemini-3.8-flash: left on, a single counter exchange
         * burned 229 thinking tokens against 52 of actual output and took
         * 1.94s; with the budget at zero the same exchange cost 89 tokens
         * total and took 1.35s. A child at a counter should not wait two
         * seconds for "I'll take two", and this is not a task that needs
         * deliberation.
         *
         * Do NOT reach for thinkingLevel: 'MINIMAL' instead. It is rejected
         * here and returns an empty candidate with no finishReason, which
         * reads like a network fault rather than a config error.
         *
         * Re-measured 2026-10-16, and the attribution above is wrong: it is
         * the responseSchema below that suppresses thinking, not this field.
         * Same prompt, budget zero either way -- with a schema, 5 of 5 calls
         * reported 0 thinking tokens; without one, 107 and 384 on two of
         * three, and the 384 left only 12 tokens of output inside a 400 cap,
         * i.e. a truncated answer. Keep the field, since it costs nothing and
         * may be honoured on another model, but do NOT add a plain-text call
         * to this file and expect it to hold. Both calls here carry a schema;
         * a third one must too, or be given room for thinking it will do
         * anyway. Thought tokens bill at the OUTPUT rate.
         */
        thinkingConfig: { thinkingBudget: 0 },
        maxOutputTokens: 400,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
      safetySettings: HARM_CATEGORIES.map((category) => ({
        category,
        threshold: 'BLOCK_MEDIUM_AND_ABOVE',
      })),
    }),
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    // Never echo the key, and never echo an unbounded upstream body.
    throw new Error(`gemini ${res.status}: ${body.slice(0, 300)}`)
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('gemini returned no content')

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
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new MissingKeyError('GEMINI_API_KEY is not set')

  const res = await fetch(`${ENDPOINT}/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    signal: signal ?? null,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: diarySystemPrompt(req) }] },
      contents: [{ role: 'user', parts: [{ text: diaryUserPrompt(req) }] }],
      generationConfig: {
        temperature: 0.9,
        thinkingConfig: { thinkingBudget: 0 },
        maxOutputTokens: 300,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: { text: { type: 'string' } },
          required: ['text'],
        },
      },
      /**
       * The same bounds the counter conversation runs under.
       *
       * Both calls put generated prose in front of a child and there is no
       * reason for them to disagree, but for a long time only converse() set
       * these and the diary ran on whatever the API defaults happened to be.
       * The diary is the safer of the two by construction -- it is handed
       * facts the engine recorded and told to invent nothing -- which is an
       * argument for the guard being cheap, not for leaving it off.
       */
      safetySettings: HARM_CATEGORIES.map((category) => ({
        category,
        threshold: 'BLOCK_MEDIUM_AND_ABOVE',
      })),
    }),
  })

  if (!res.ok) throw new Error(`gemini ${res.status}`)
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  const raw = json.candidates?.[0]?.content?.parts?.[0]?.text
  if (!raw) throw new Error('gemini returned no content')
  const parsed = JSON.parse(raw) as { text?: unknown }
  return typeof parsed.text === 'string' ? parsed.text : ''
}
