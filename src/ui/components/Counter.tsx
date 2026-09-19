import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format, parsePrice } from '../../sim/money'
import { describeQty } from '../../content/dialogue'

/** The front counter: the customers who actually want a word. */
export function Counter({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const [quote, setQuote] = useState('')
  const [reply, setReply] = useState<string | null>(null)
  const c = engine.currentCustomer

  if (!engine.state.dayOpen) {
    return <section className="panel counter"><p className="empty">The shop is shut.</p></section>
  }

  if (!c) {
    return (
      <section className="panel counter">
        <h2>At the counter</h2>
        <p className="empty">Nobody waiting. Ring the bell to see who is next.</p>
        <button
          className="btn"
          onClick={() => {
            engine.nextCustomer()
            setReply(null)
            onChange()
          }}
        >
          Mind the shop
        </button>
      </section>
    )
  }

  const item = engine.world.items[c.wants]
  const have = engine.stockOf(c.wants)

  const send = () => {
    const price = parsePrice(quote)
    if (price === null) {
      setReply('Say a price, like 25c or $1.50.')
      return
    }
    const res = engine.quote(price, Math.min(c.qty, Math.max(have, 1)))
    if (!res.ok) setReply(res.reason)
    else if (res.value.sold) setReply(`Sold. ${format(res.value.total)} into the drawer.`)
    else setReply('They thought better of it and left.')
    setQuote('')
    onChange()
  }

  return (
    <section className="panel counter counter-busy">
      <h2>At the counter</h2>
      <p className="customer-line">
        <strong>{c.name}</strong>: &ldquo;Good day. Have you{' '}
        {item ? describeQty(item, c.qty) : c.wants}?&rdquo;
      </p>

      <div className="thought">
        {c.cost === null
          ? 'You have no idea what that would cost you to make.'
          : `the ${item?.name} costs you ${format(c.cost)} in materials`}
        {c.posted !== null && ` · your sign says ${format(c.posted)}`}
        {have > 0 ? ` · you have ${have}` : ' · you have none'}
      </div>

      <div className="counter-actions">
        <input
          className="quote-input"
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Name your price"
          autoFocus
        />
        <button className="btn btn-primary" onClick={send} disabled={have === 0}>
          Say it
        </button>
        <button
          className="btn"
          onClick={() => {
            engine.turnAway()
            setReply('You send them on their way.')
            onChange()
          }}
        >
          Sorry, not today
        </button>
      </div>

      {engine.cfg.interaction.quickReplies && c.posted !== null && have > 0 && (
        <div className="quick-replies">
          <button className="chip" onClick={() => setQuote(format(c.posted!))}>
            {format(c.posted!)} — the sign price
          </button>
          {c.cost !== null && (
            <button className="chip" onClick={() => setQuote(format(Math.round(c.cost! * 1.45)))}>
              {format(Math.round(c.cost * 1.45))} — a fair markup
            </button>
          )}
        </div>
      )}

      {reply && <p className="counter-reply">{reply}</p>}
    </section>
  )
}
