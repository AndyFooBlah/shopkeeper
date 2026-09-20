import { describe, expect, it } from 'vitest'
import { generateVerdict, outcomeOf } from '../letter'
import { STARTING_CASH } from '../../sim/config'
import type { TownOpinion } from '../../sim/score'

const base = {
  seed: 7,
  playerName: 'Jane',
  shopName: "Jane's General Store",
  startedWith: STARTING_CASH,
  rewinds: 0,
}

describe('reading the outcome', () => {
  it('separates a handsome month from a narrow one', () => {
    expect(outcomeOf(STARTING_CASH * 1.2, STARTING_CASH, false)).toBe('handsome')
    expect(outcomeOf(STARTING_CASH + 100, STARTING_CASH, false)).toBe('narrow')
    expect(outcomeOf(STARTING_CASH, STARTING_CASH, false)).toBe('narrow')
    expect(outcomeOf(STARTING_CASH - 1, STARTING_CASH, false)).toBe('short')
  })

  it('a lost shop is lost however the figures read', () => {
    expect(outcomeOf(STARTING_CASH * 2, STARTING_CASH, true)).toBe('lost')
  })
})

describe('the verdict letter', () => {
  it('says the numbers plainly', () => {
    const v = generateVerdict({ ...base, outcome: 'handsome', opinion: 'fair', netWorth: 56000 })
    const text = v.body.join(' ')
    expect(text).toContain('$500.00')
    expect(text).toContain('$560.00')
    expect(text).toContain('$60.00 to the good')
    expect(v.heading).toBe('The shop is yours')
  })

  it('says how much short, when short', () => {
    const v = generateVerdict({ ...base, outcome: 'short', opinion: 'fool', netWorth: 47000 })
    expect(v.body.join(' ')).toContain('$30.00 short')
    expect(v.heading).toBe('The month is up')
  })

  it('reveals the town’s opinion, which is never shown during play', () => {
    const opinions: TownOpinion[] = ['swindler', 'sharp', 'fair', 'generous', 'fool', 'unknown']
    for (const opinion of opinions) {
      const v = generateVerdict({ ...base, outcome: 'narrow', opinion, netWorth: 50100 })
      expect(v.townLine.length).toBeGreaterThan(10)
      expect(v.body).toContain(v.townLine)
    }
    expect(
      generateVerdict({ ...base, outcome: 'narrow', opinion: 'swindler', netWorth: 50100 }).townLine,
    ).toMatch(/swindler/i)
  })

  it('notices rewinds without scolding', () => {
    const once = generateVerdict({ ...base, rewinds: 1, outcome: 'narrow', opinion: 'fair', netWorth: 50100 })
    const many = generateVerdict({ ...base, rewinds: 4, outcome: 'narrow', opinion: 'fair', netWorth: 50100 })
    expect(once.body.join(' ')).toMatch(/over again/i)
    expect(many.body.join(' ')).toContain('4 times')
    const none = generateVerdict({ ...base, outcome: 'narrow', opinion: 'fair', netWorth: 50100 })
    expect(none.body.join(' ')).not.toMatch(/went back/i)
  })

  it('carries the reason when the shop was lost', () => {
    const v = generateVerdict({
      ...base, outcome: 'lost', opinion: 'fair', netWorth: 0,
      lostReason: 'The rent could not be paid and the shop was lost.',
    })
    expect(v.heading).toBe('The shop is lost')
    expect(v.body.join(' ')).toContain('rent could not be paid')
    // No arithmetic gloating over a shop that is gone.
    expect(v.body.join(' ')).not.toContain('to the good')
  })

  it('never leaves a template slot or a stray character', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const outcome of ['handsome', 'narrow', 'short', 'lost'] as const) {
        const v = generateVerdict({ ...base, seed, outcome, opinion: 'fair', netWorth: 50000 })
        const text = [v.heading, ...v.body, v.signoff].join(' ')
        expect(text).not.toContain('{')
        expect(text).not.toMatch(/[一-鿿]/)
        expect(text).not.toContain('undefined')
      }
    }
  })
})

describe('both letters come from the same person', () => {
  it('the verdict is signed by whoever left you the shop', async () => {
    const { generateLetter } = await import('../letter')
    for (let seed = 0; seed < 40; seed++) {
      const opening = generateLetter(seed, 'Jane', 'Bodie', "Jane's Store")
      const verdict = generateVerdict({
        ...base, seed, outcome: 'narrow', opinion: 'fair', netWorth: 50100,
      })
      // An aunt does not become an uncle between the first letter and the last.
      expect(verdict.signoff, `seed ${seed}`).toBe(opening.signoff)
    }
  })

  it('the voice still varies between seeds', () => {
    const signoffs = new Set(
      Array.from({ length: 30 }, (_, seed) =>
        generateVerdict({ ...base, seed, outcome: 'narrow', opinion: 'fair', netWorth: 50100 })
          .signoff,
      ),
    )
    expect(signoffs.size).toBeGreaterThan(5)
  })
})
