import { systemPrompt, userPrompt } from './prompts'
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
        qty: { type: 'number' },
        unitPrice: { type: 'number' },
        dueInDays: { type: 'number' },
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
        maxOutputTokens: 300,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
      safetySettings: [
        'HARM_CATEGORY_HARASSMENT',
        'HARM_CATEGORY_HATE_SPEECH',
        'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        'HARM_CATEGORY_DANGEROUS_CONTENT',
      ].map((category) => ({ category, threshold: 'BLOCK_MEDIUM_AND_ABOVE' })),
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

  if (p && typeof p.intent === 'string') {
    if (p.intent === 'agree_sale') {
      const qty = num(p.qty)
      const unitPrice = num(p.unitPrice)
      if (qty !== null && unitPrice !== null && qty > 0 && unitPrice >= 0) {
        proposal = { intent: 'agree_sale', qty, unitPrice }
      }
    } else if (p.intent === 'place_order') {
      const qty = num(p.qty)
      const unitPrice = num(p.unitPrice)
      const dueInDays = num(p.dueInDays)
      if (qty !== null && unitPrice !== null && dueInDays !== null && qty > 0 && dueInDays > 0) {
        proposal = {
          intent: 'place_order',
          qty,
          unitPrice,
          dueInDays: Math.min(14, dueInDays),
        }
      }
    } else if (p.intent === 'decline') {
      proposal = { intent: 'decline' }
    }
  }

  return { say, proposal, politeness, source: 'model' }
}
