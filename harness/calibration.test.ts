import { describe, expect, it } from 'vitest'
import { STRATEGIES, runGame } from './strategies'
import type { Difficulty } from '../src/sim/types'

/**
 * Calibration regression.
 *
 * These are the design's claims about the difficulty curve, asserted rather
 * than hoped for. Small seed counts keep it fast enough to run with the rest
 * of the suite; `npm run calibrate` is the wider sweep.
 */
const SEEDS = 40
const byName = Object.fromEntries(STRATEGIES.map((s) => [s.name, s]))

function passRate(strategy: string, difficulty: Difficulty): number {
  const s = byName[strategy]!
  let passed = 0
  for (let seed = 1; seed <= SEEDS; seed++) {
    if (runGame(seed, difficulty, s).passedMonth1) passed++
  }
  return passed / SEEDS
}

// Each case plays up to a few hundred whole games. That takes ~1.5 s on a
// laptop but can pass 5 s (vitest's default) on a shared 4-core CI runner
// running every test file at once, which made CI red at random. The limit is
// only about time; the pass-rate assertions are unchanged.
describe('calibration', { timeout: 30_000 }, () => {
  it('easy is winnable by making things earnestly', () => {
    expect(passRate('diligent', 'easy')).toBeGreaterThanOrEqual(0.8)
    expect(passRate('sensible', 'easy')).toBeGreaterThanOrEqual(0.7)
  })

  it('easy is winnable by a beginner, which is the only test that matters', () => {
    /**
     * The competent bots passing EASY never meant a child would.
     *
     * Every one of them read the whole event log, which is perfect knowledge
     * of what the town wants, and the game gave the player no way to get it:
     * four callers in five are wordless and scroll past in the feed. A
     * beginner without it won 0% of months on EASY while the sweep printed
     * 95% and called the setting calibrated.
     *
     * So the beginner is now part of the curve. `novice` takes the demand
     * board and ignores every other hint the shop gives; `learner` also acts
     * on the two warnings it shows (unpriced goods, callers missed while out
     * at the shops).
     */
    expect(passRate('novice', 'easy')).toBeGreaterThanOrEqual(0.55)
    expect(passRate('learner', 'easy')).toBeGreaterThanOrEqual(0.75)
  })

  it('a beginner who cannot see demand cannot win, and that is the point', () => {
    // The tripwire for the above. If this ever starts passing, either the
    // numbers have gone soft or the bot has found an accident, and no other
    // figure in this file can be trusted until it is explained.
    expect(passRate('blindfolded', 'easy')).toBeLessThanOrEqual(0.05)
  })

  it('the shop tells the beginner enough to improve', () => {
    // Acting on the warnings has to be worth something measurable, or they
    // are decoration.
    expect(passRate('learner', 'easy')).toBeGreaterThan(passRate('novice', 'easy'))
  })

  it('medium takes thought but is not hopeless', () => {
    const rate = passRate('diligent', 'medium')
    expect(rate).toBeGreaterThan(0.15)
    expect(rate).toBeLessThan(0.7)
  })

  it('hard is very nearly impossible', () => {
    expect(passRate('diligent', 'hard')).toBeLessThanOrEqual(0.15)
  })

  it('gouging loses, even on easy', () => {
    // The whole reputation system exists so that this is true. If a bot
    // pricing at three times cost ever beats a fair one, the game teaches
    // the opposite of what it is for.
    expect(passRate('greedy', 'easy')).toBeLessThanOrEqual(0.05)
    expect(passRate('greedy', 'easy')).toBeLessThan(passRate('sensible', 'easy'))
  })

  it('selling at cost loses too', () => {
    expect(passRate('giveaway', 'easy')).toBeLessThanOrEqual(0.05)
  })

  it('doing nothing always loses', () => {
    for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) {
      expect(passRate('idle', d)).toBe(0)
    }
  })

  it('which trade the town wants does not decide the game on its own', () => {
    // Some branches will always be kinder than others, but a player who lands
    // in a candle town should not be playing a materially different game from
    // one who lands in a dressmaking town.
    const rates = new Map<string, { n: number; passed: number }>()
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = runGame(seed, 'easy', byName.diligent!)
      if (!r.focus) continue
      const e = rates.get(r.focus) ?? { n: 0, passed: 0 }
      e.n += 1
      if (r.passedMonth1) e.passed += 1
      rates.set(r.focus, e)
    }
    const usable = [...rates.values()].filter((v) => v.n >= 5).map((v) => v.passed / v.n)
    if (usable.length < 2) return
    const spread = Math.max(...usable) - Math.min(...usable)
    expect(spread).toBeLessThan(0.75)
  })

  it('no single trade is the automatic answer on easy', () => {
    const chosen = new Map<string, number>()
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = runGame(seed, 'easy', byName.diligent!)
      if (r.focus) chosen.set(r.focus, (chosen.get(r.focus) ?? 0) + 1)
    }
    const top = Math.max(...chosen.values())
    expect(chosen.size).toBeGreaterThan(2)
    expect(top / SEEDS).toBeLessThan(0.65)
  })
})
