import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { generateVerdict, outcomeOf } from '../../content/letter'
import { monthSummaries, netWorth, townOpinion } from '../../sim/score'
import { DAYS_PER_MONTH, STARTING_CASH } from '../../sim/config'

/**
 * The end of the month.
 *
 * The aunt's verdict is the emotional core of the game and deserves more than
 * a coloured banner: a letter back, the figures laid out, and the town's
 * opinion of the shopkeeper said plainly for the first and only time.
 */
export function Epilogue({
  engine,
  onContinue,
  onNewShop,
}: {
  engine: Engine
  onContinue: () => void
  onNewShop: () => void
}) {
  const st = engine.state
  const nw = netWorth(st, engine.world)
  const lost = st.status === 'lost'
  const outcome = outcomeOf(nw.total, STARTING_CASH, lost)
  const verdict = generateVerdict({
    seed: st.seed,
    playerName: st.playerName,
    shopName: st.shopName,
    outcome,
    opinion: townOpinion(st),
    netWorth: nw.total,
    startedWith: STARTING_CASH,
    rewinds: engine.rewindCount,
    ...(st.lostReason ? { lostReason: st.lostReason } : {}),
  })

  const month = monthSummaries(st, DAYS_PER_MONTH)[0]
  const sales = st.ledger.filter((l) => l.kind === 'sale').length
  const regulars = Object.values(st.customers).filter((c) => c.purchases > 0).length

  return (
    <div className="screen screen-letter">
      <article className="letter epilogue">
        <h1 className={`epilogue-heading ${lost || outcome === 'short' ? 'bad' : 'good'}`}>
          {verdict.heading}
        </h1>

        {verdict.body.map((para, i) => (
          <p key={i} className={i === 0 ? 'letter-salutation' : undefined}>
            {para}
          </p>
        ))}
        <p className="letter-signoff">{verdict.signoff}</p>

        <div className="epilogue-figures">
          <h2>The month, in figures</h2>
          <table className="ledger">
            <tbody>
              <tr>
                <td>Left to you</td>
                <td className="num">{format(STARTING_CASH)}</td>
              </tr>
              <tr>
                <td>Took over the counter</td>
                <td className="num">{format(month?.revenue ?? 0)}</td>
              </tr>
              <tr>
                <td>Cost of the goods sold</td>
                <td className="num cost">{format(month?.cogs ?? 0)}</td>
              </tr>
              <tr>
                <td>Rent</td>
                <td className="num spent">{format(month?.rent ?? 0)}</td>
              </tr>
              <tr>
                <td>Everything else you spent</td>
                <td className="num spent">{format(month?.expenses ?? 0)}</td>
              </tr>
              <tr className="epilogue-total">
                <td>The shop, all told</td>
                <td className="num">{format(nw.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="hint">
            {sales} sale{sales === 1 ? '' : 's'} over {st.day} trading day
            {st.day === 1 ? '' : 's'} · {regulars} of the town bought something from you
            {engine.rewindCount > 0 && ` · you went back ${engine.rewindCount} time${engine.rewindCount === 1 ? '' : 's'}`}
          </p>
        </div>

        <div className="resume-actions">
          {!lost && (
            <button className="btn btn-primary" onClick={onContinue}>
              Keep the shop open
            </button>
          )}
          <button className="btn" onClick={onNewShop}>
            {lost ? 'Take another shop' : 'Start a new shop'}
          </button>
        </div>
      </article>
    </div>
  )
}
