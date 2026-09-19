import { STRATEGIES, runGame, type RunResult } from './strategies'
import { DIFFICULTIES, STARTING_CASH, DAYS_PER_MONTH } from '../src/sim/config'
import { format } from '../src/sim/money'
import { EQUIPMENT, RAW_ITEMS } from '../src/content/pool'
import { unsourced } from '../src/content/sources'
import type { Difficulty } from '../src/sim/types'

/**
 * The calibration harness (design.md 14.3).
 *
 * Runs scripted players across many seeded subsamples of the item pool and
 * reports whether the difficulty curve is what the design claims. Run this on
 * every change to the item pool or the difficulty knobs.
 */

const SEEDS = Number(process.env.SEEDS ?? 120)
const DIFFS: Difficulty[] = ['easy', 'medium', 'hard']

function pct(n: number, d: number): string {
  return d === 0 ? '  -  ' : `${((n / d) * 100).toFixed(0).padStart(3)}%`
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2)
}

const results: RunResult[] = []
for (const difficulty of DIFFS) {
  for (const strategy of STRATEGIES) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      results.push(runGame(seed, difficulty, strategy))
    }
  }
}

console.log(`\nShopkeeper calibration - ${SEEDS} seeds x ${STRATEGIES.length} strategies x ${DIFFS.length} difficulties = ${results.length} games\n`)

// --- the headline question: does the difficulty curve hold?
console.log('MONTH-1 PASS RATE  (target: easy ~100% for any sane play, hard ~0%)')
console.log('strategy      ' + DIFFS.map((d) => d.padStart(8)).join(''))
for (const s of STRATEGIES) {
  const row = DIFFS.map((d) => {
    const rs = results.filter((r) => r.strategy === s.name && r.difficulty === d)
    return pct(rs.filter((r) => r.passedMonth1).length, rs.length).padStart(8)
  }).join('')
  console.log(s.name.padEnd(14) + row)
}

// --- how the shop ends up
console.log('\nMEDIAN NET WORTH AT DAY 20  (started at ' + format(STARTING_CASH) + ')')
console.log('strategy      ' + DIFFS.map((d) => d.padStart(10)).join(''))
for (const s of STRATEGIES) {
  const row = DIFFS.map((d) => {
    const rs = results.filter((r) => r.strategy === s.name && r.difficulty === d)
    return format(median(rs.map((r) => r.month1NetWorth))).padStart(10)
  }).join('')
  console.log(s.name.padEnd(14) + row)
}

// --- is one product line always the answer?
console.log('\nTRADE CHOSEN BY THE SENSIBLE BOT, AND HOW OFTEN IT PASSED')
const sensible = results.filter((r) => r.strategy === 'sensible' && r.focus)
const byTrade = new Map<string, RunResult[]>()
for (const r of sensible) {
  const list = byTrade.get(r.focus!) ?? []
  list.push(r)
  byTrade.set(r.focus!, list)
}
const tradeRows = [...byTrade.entries()].sort((a, b) => b[1].length - a[1].length)
for (const [trade, rs] of tradeRows) {
  const passed = rs.filter((r) => r.passedMonth1).length
  console.log(
    `  ${trade.padEnd(10)} chosen ${String(rs.length).padStart(4)} times   passed ${pct(passed, rs.length)}   median day-20 ${format(median(rs.map((r) => r.month1NetWorth))).padStart(9)}`,
  )
}

// --- is the trade you land in doing too much of the work?
{
  const easy = results.filter((r) => r.difficulty === 'easy' && r.strategy === 'diligent' && r.focus)
  const rates = new Map<string, { n: number; passed: number }>()
  for (const r of easy) {
    const e = rates.get(r.focus!) ?? { n: 0, passed: 0 }
    e.n += 1
    if (r.passedMonth1) e.passed += 1
    rates.set(r.focus!, e)
  }
  const usable = [...rates.entries()].filter(([, v]) => v.n >= 8)
  if (usable.length > 1) {
    const sorted = usable.sort((a, b) => b[1].passed / b[1].n - a[1].passed / a[1].n)
    const best = sorted[0]![1]
    const worst = sorted[sorted.length - 1]![1]
    const spread = best.passed / best.n - worst.passed / worst.n
    console.log(
      `\nTRADE LUCK ON EASY: best ${sorted[0]![0]} ${pct(best.passed, best.n)}, ` +
        `worst ${sorted[sorted.length - 1]![0]} ${pct(worst.passed, worst.n)}, ` +
        `spread ${(spread * 100).toFixed(0)} points (want under 40)`,
    )
    console.log(
      '  How much of the outcome is which trade the town happened to want, rather than how well it was run.',
    )
  }
}

// --- failure modes
console.log('\nHOW GAMES WERE LOST')
const lossReasons = new Map<string, number>()
for (const r of results.filter((r) => r.lost)) {
  const key = /rent/i.test(r.lostReason ?? '') ? 'could not pay the rent' : 'failed the month-1 verdict'
  lossReasons.set(key, (lossReasons.get(key) ?? 0) + 1)
}
for (const [reason, n] of lossReasons) {
  console.log(`  ${reason.padEnd(28)} ${String(n).padStart(5)}  (${pct(n, results.length)} of all games)`)
}

// --- operational signals
console.log('\nSHOP HEALTH (sensible bot)')
for (const d of DIFFS) {
  const rs = results.filter((r) => r.strategy === 'sensible' && r.difficulty === d)
  const firstSale = rs.map((r) => r.firstSaleDay).filter((x): x is number => x !== undefined)
  console.log(
    `  ${d.padEnd(7)} median first sale day ${String(median(firstSale)).padStart(2)}` +
      `   never sold anything ${pct(rs.length - firstSale.length, rs.length)}` +
      `   median sales ${String(median(rs.map((r) => r.sales))).padStart(3)}` +
      `   refused ${String(median(rs.map((r) => r.refusals))).padStart(3)}` +
      `   missed while out ${String(median(rs.map((r) => r.missedCustomers))).padStart(3)}`,
  )
}

// --- content debt
const missing = [...unsourced(RAW_ITEMS), ...unsourced(EQUIPMENT)]
console.log(`\nCONTENT DEBT: ${missing.length} of ${RAW_ITEMS.length + EQUIPMENT.length} prices still estimated rather than sourced`)
console.log('  ' + missing.join(', '))

// --- verdict
// "Any reasonable strategy" means playing the shop earnestly. Gouging at
// three times cost and selling below cost are not reasonable strategies;
// they are the two failure modes the game exists to teach against, and they
// are supposed to fail.
const REASONABLE = ['sensible', 'diligent', 'eager', 'timid']
const easySensible = results.filter(
  (r) => r.difficulty === 'easy' && REASONABLE.includes(r.strategy),
)
const easyPass = easySensible.filter((r) => r.passedMonth1).length / easySensible.length
const hardSensible = results.filter((r) => r.difficulty === 'hard' && r.strategy === 'sensible')
const hardPass = hardSensible.filter((r) => r.passedMonth1).length / hardSensible.length
console.log('\nVERDICT')
console.log(`  easy, played earnestly:  ${(easyPass * 100).toFixed(0)}% pass   (want >= 80%)`)
const makers = results.filter((r) => r.difficulty === 'easy' && r.strategy !== 'timid' && REASONABLE.includes(r.strategy))
console.log(`  easy, making things:     ${((makers.filter((r) => r.passedMonth1).length / makers.length) * 100).toFixed(0)}% pass   (want >= 80%)`)
const med = results.filter((r) => r.difficulty === 'medium' && REASONABLE.includes(r.strategy))
console.log(`  medium, played earnestly:${((med.filter((r) => r.passedMonth1).length / med.length) * 100).toFixed(0)}% pass   (want 25-60%: it should take thought)`)
console.log(`  hard, played sensibly:   ${(hardPass * 100).toFixed(0)}% pass   (want <= 20%)`)
const gouger = results.filter((r) => r.difficulty === 'easy' && r.strategy === 'greedy')
console.log(`  easy, gouging at 3x:     ${((gouger.filter((r) => r.passedMonth1).length / gouger.length) * 100).toFixed(0)}% pass   (want ~0%: greed must not win)`)
console.log(`  day-1 rent is ${format(STARTING_CASH)} start, ${DAYS_PER_MONTH} trading days to the verdict`)
console.log(`  customers/day by difficulty: ${DIFFS.map((d) => `${d} ${DIFFICULTIES[d].economy.customersPerDay}`).join(', ')}\n`)
