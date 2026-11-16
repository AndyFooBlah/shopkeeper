/**
 * A mid-game save, for screenshots and for looking at a shop that has been
 * running a while.
 *
 * Playing nine days by hand to take a picture of the demand board is a poor
 * use of an afternoon, and a shop on day one has nothing to show: no prices
 * chalked, no stock, an empty board and a flat chart. This drives the
 * `sensible` scripted player a chosen number of days and writes out the save
 * file, which the title screen will then offer to carry on from.
 *
 *   npx tsx harness/demo-save.ts            # seed 34, nine days, to ./demo-save.json
 *   DEMO_SEED=7 DEMO_DAYS=15 npx tsx harness/demo-save.ts
 *
 * Then, with `npm run dev` running, in the browser console:
 *
 *   localStorage.setItem('shopkeeper.save.v1', <the file's contents>)
 *
 * Seeds differ a great deal in how photogenic they are -- a shop that landed
 * in a one-trade town has a short sign board. 34 was picked for having eleven
 * goods priced and ten rows on the demand board.
 */
import { writeFileSync } from 'node:fs'
import { STRATEGIES, runGame } from './strategies'

const SEED = Number(process.env.DEMO_SEED ?? 34)
const DAYS = Number(process.env.DEMO_DAYS ?? 9)
const OUT = process.env.DEMO_OUT ?? 'demo-save.json'

const sensible = STRATEGIES.find((s) => s.name === 'sensible')
if (!sensible) throw new Error('no `sensible` strategy to drive')

runGame(SEED, 'easy', sensible, DAYS, (engine) => {
  writeFileSync(OUT, JSON.stringify(engine.save()))
  const st = engine.state
  console.log(
    `seed ${SEED}, day ${st.day}: ${Object.keys(st.signBoard).length} goods priced, ` +
      `${engine.demandSeen(7).length} rows on the demand board -> ${OUT}`,
  )
})
