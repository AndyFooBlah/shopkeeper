import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { CHILD_SAFETY, systemPrompt, diarySystemPrompt } from '../prompts'
import type { ConverseRequest } from '../../src/ai/contract'

/**
 * The provider moved from Gemini to Claude in November 2026, because this is
 * a game for children and Google's terms forbid their generative AI in a
 * service directed at under-18s. These are the properties that had to survive
 * the move, plus the child-safety requirements the move brought with it.
 */

const req: ConverseRequest = {
  customer: { name: 'Silas Ehrman', wants: 'apron', wantsLabel: 'aprons', qty: 3,
    regard: 0.4, visits: 2, disappointed: false },
  shop: { shopName: 'The Blue Kettle', town: 'Cow Creek', day: 7, daysToVerdict: 13,
    postedPrice: 25, inStock: 4, unitCost: 17, currencyHint: 'cents' },
  history: [{ who: 'customer', text: 'Have you three aprons?' }],
  playerSaid: 'Two bits each.',
  difficulty: 'easy',
}

const diaryReq = { playerName: 'Jane', shopName: 'The Blue Kettle', town: 'Cow Creek',
  day: 7, date: 'Tuesday 11 September 1883', facts: 'Sold 4 aprons at 25c.' }

describe('the child-safety prompt', () => {
  it('goes on BOTH calls that put prose in front of a child', () => {
    // These drifted apart once before: converse() pinned the harm categories
    // for two months while diary() ran on whatever the defaults were.
    expect(systemPrompt(req)).toContain(CHILD_SAFETY)
    expect(diarySystemPrompt(diaryReq)).toContain(CHILD_SAFETY)
  })

  it('forbids the things the guidelines name', () => {
    const p = CHILD_SAFETY.toLowerCase()
    for (const rule of ['sexual', 'violence', 'self-harm', 'frightening', 'cruel']) {
      expect(p, `nothing bars ${rule}`).toContain(rule)
    }
  })

  it('forbids collecting anything about the child', () => {
    expect(CHILD_SAFETY).toMatch(/never ask the child for their name/i)
    expect(CHILD_SAFETY).toMatch(/never suggest meeting/i)
  })

  it('forbids claiming to be a person', () => {
    expect(CHILD_SAFETY).toMatch(/never claim to be/i)
  })

  it('names the setting\'s one real minefield so the model does not wander into it', () => {
    expect(CHILD_SAFETY).toContain('Chinese Exclusion Act')
  })
})

describe('without a key', () => {
  const saved = process.env.ANTHROPIC_API_KEY
  beforeEach(() => { delete process.env.ANTHROPIC_API_KEY })
  afterEach(() => { if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved })

  it('fails in a way the handler turns into a scripted customer', async () => {
    const { converse, diary, MissingKeyError } = await import('../claude')
    await expect(converse(req)).rejects.toBeInstanceOf(MissingKeyError)
    await expect(diary(diaryReq)).rejects.toBeInstanceOf(MissingKeyError)

    const { handle } = await import('../handler')
    const res = await handle({
      url: '/api/converse', method: 'POST',
      headers: {}, body: req as unknown as Record<string, unknown>,
    } as never)
    // 503, not 500: the game is complete without a model and the client knows
    // to fall back rather than show the child an error.
    expect(res.status).toBe(503)
  })
})

describe('when the model declines', () => {
  afterEach(() => { vi.resetModules(); vi.doUnmock('@anthropic-ai/sdk') })

  it('the customer leaves politely instead of the game breaking', async () => {
    // Reset BEFORE the mock and the import: an earlier test in this file has
    // already pulled ../claude in, so without this the mock is ignored and
    // the test calls the real API.
    vi.resetModules()
    vi.doMock('@anthropic-ai/sdk', () => ({
      default: class {
        messages = {
          create: async () => ({ stop_reason: 'refusal', content: [], model: 'claude-haiku-5-5',
            usage: { input_tokens: 900, output_tokens: 0 },
            stop_details: { type: 'refusal', category: null } }),
        }
      },
    }))
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-a-real-key-' + 'x'.repeat(60)
    const { converse } = await import('../claude')
    const out = await converse(req)
    expect(out.proposal.intent).toBe('decline')
    expect(out.source).toBe('fallback')
    expect(out.say.length).toBeGreaterThan(0)
  })
})

describe('a placeholder is not a key', () => {
  const saved = process.env.ANTHROPIC_API_KEY
  afterEach(() => {
    if (saved === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = saved
  })

  it('reads as no key at all, rather than 401ing on every exchange', async () => {
    // This happened: `sk-ant-REPLACE-ME` went into Secret Manager verbatim
    // from a copied command. Nothing could tell it from a key, so the shop
    // would have made a doomed round trip per customer while /api/health
    // reported a model was configured.
    vi.resetModules()
    process.env.ANTHROPIC_API_KEY = 'sk-ant-REPLACE-ME'
    const { converse, hasKey, MissingKeyError } = await import('../claude')
    expect(hasKey()).toBe(false)
    await expect(converse(req)).rejects.toBeInstanceOf(MissingKeyError)
  })

  it('still accepts something key-shaped', async () => {
    vi.resetModules()
    process.env.ANTHROPIC_API_KEY = 'sk-ant-' + 'x'.repeat(95)
    const { hasKey } = await import('../claude')
    expect(hasKey()).toBe(true)
  })
})
