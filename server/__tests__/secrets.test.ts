import { describe, expect, it, beforeAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { handle } from '../handler'
import { normalise } from '../claude'

/**
 * The API key must never reach anything that ships to a browser.
 *
 * A key embedded in a compiled bundle gets scraped and abused within days, so
 * this builds the real thing with a canary value in the environment and reads
 * every emitted file back. It is slower than a unit test and worth it.
 */

const CANARY = 'CANARY_SECRET_a1b2c3d4e5f6_DO_NOT_SHIP'
const root = join(import.meta.dirname, '..', '..')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

describe('the key never ships', () => {
  let files: string[] = []

  beforeAll(() => {
    execFileSync('npx', ['vite', 'build'], {
      cwd: root,
      env: { ...process.env, ANTHROPIC_API_KEY: CANARY },
      stdio: 'pipe',
    })
    files = walk(join(root, 'dist'))
  }, 120_000)

  it('emits a bundle', () => {
    expect(files.length).toBeGreaterThan(0)
    expect(files.some((f) => f.endsWith('.js'))).toBe(true)
  })

  it('contains no trace of the key', () => {
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      expect(text.includes(CANARY), `${file} contains the key`).toBe(false)
    }
  })

  it('does not even name the environment variable', () => {
    for (const file of files) {
      if (file.endsWith('.map')) continue
      const text = readFileSync(file, 'utf8')
      expect(text.includes('ANTHROPIC_API_KEY'), `${file} names the key variable`).toBe(false)
    }
  })

  it('never calls the provider directly from the browser', () => {
    // The client talks to our own /api/converse and nothing else.
    for (const file of files) {
      if (file.endsWith('.map')) continue
      const text = readFileSync(file, 'utf8')
      expect(text.includes('api.anthropic.com'), file).toBe(false)
      expect(text.includes('x-api-key'), file).toBe(false)
      // The provider changed in Nov 2026; the old one must not come back either.
      expect(text.includes('generativelanguage.googleapis.com'), file).toBe(false)
      expect(text.includes('x-goog-api-key'), file).toBe(false)
    }
  })
})

describe('the proxy is not a hole', () => {
  it('reports only whether a key exists, never the key', async () => {
    const res = await handle({ method: 'GET', url: '/api/health', body: undefined })
    expect(res.status).toBe(200)
    expect(JSON.stringify(res.body)).not.toContain(process.env.ANTHROPIC_API_KEY ?? CANARY)
  })

  it('refuses anything but POST on the conversation route', async () => {
    const res = await handle({ method: 'GET', url: '/api/converse', body: undefined })
    expect(res.status).toBe(405)
  })

  it('refuses a malformed body rather than forwarding it', async () => {
    const res = await handle({ method: 'POST', url: '/api/converse', body: { nope: true } })
    expect(res.status).toBe(400)
  })

  it('caps how much text a player can push through it', async () => {
    const res = await handle({
      method: 'POST',
      url: '/api/converse',
      body: {
        customer: {}, shop: {}, history: [],
        playerSaid: 'x'.repeat(5000),
      },
    })
    expect(res.status).toBe(400)
  })

  it('serves nothing on an unknown route', async () => {
    const res = await handle({ method: 'POST', url: '/api/anything-else', body: {} })
    expect(res.status).toBe(404)
  })
})

describe('model output is data, not truth', () => {
  it('collapses anything malformed to "nothing agreed"', () => {
    for (const junk of [null, {}, { say: 5 }, { proposal: 'sell everything' }, []]) {
      const r = normalise(junk)
      expect(r.proposal.intent).toBe('none')
      expect(typeof r.say).toBe('string')
      expect(r.politeness).toBe(0)
    }
  })

  it('reads a price given in dollars as cents', () => {
    // The live model, asked about "two bits", answered unitPrice 0.25. Rounding
    // that would silently give zero and the sale would never happen.
    const r = normalise({
      say: 'Two bits is fair.', politeness: 0,
      proposal: { intent: 'agree_sale', qty: 2, unitPrice: 0.25 },
    })
    expect(r.proposal).toEqual({ intent: 'agree_sale', qty: 2, unitPrice: 25 })

    const dollar = normalise({
      say: 'x', politeness: 0,
      proposal: { intent: 'agree_sale', qty: 1, unitPrice: 1.5 },
    })
    expect(dollar.proposal).toEqual({ intent: 'agree_sale', qty: 1, unitPrice: 150 })

    // A whole number is already cents and must be left alone.
    const plain = normalise({
      say: 'x', politeness: 0,
      proposal: { intent: 'agree_sale', qty: 1, unitPrice: 25 },
    })
    expect(plain.proposal).toEqual({ intent: 'agree_sale', qty: 1, unitPrice: 25 })
  })

  it('rejects negative and non-numeric quantities', () => {
    expect(
      normalise({ say: 'hi', politeness: 0, proposal: { intent: 'agree_sale', qty: -5, unitPrice: 10 } })
        .proposal.intent,
    ).toBe('none')
    expect(
      normalise({ say: 'hi', politeness: 0, proposal: { intent: 'agree_sale', qty: 'lots', unitPrice: 10 } })
        .proposal.intent,
    ).toBe('none')
  })

  it('clamps politeness and an order’s due date', () => {
    expect(normalise({ say: 'x', politeness: 99, proposal: {} }).politeness).toBe(1)
    expect(normalise({ say: 'x', politeness: -99, proposal: {} }).politeness).toBe(-1)
    const order = normalise({
      say: 'x', politeness: 0,
      proposal: { intent: 'place_order', qty: 2, unitPrice: 30, dueInDays: 900 },
    }).proposal
    expect(order.intent === 'place_order' && order.dueInDays).toBe(14)
  })
})
