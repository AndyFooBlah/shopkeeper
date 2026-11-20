import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format, parsePrice } from '../../sim/money'
import { availableQty } from '../../sim/inventory'
import { describeQty } from '../../sim/naming'
import { formatDue } from '../../sim/calendar'
import { takeTurn } from '../../ai/conversation'
import type { Utterance } from '../../ai/contract'
import { play } from '../sound'
import { AiNotice } from './AiNotice'

interface Exchange {
  /** Who it was with, kept so the transcript still reads after they leave. */
  name: string
  lines: Utterance[]
  outcome: string | null
  /** True once they have gone. */
  finished: boolean
}

/**
 * The front counter.
 *
 * One piece of state holds the whole exchange, and it outlives the customer:
 * the finished transcript stays on screen until the player rings for the next
 * person. Previously the customer's opening line was rendered outside the
 * transcript and the closing view rendered the transcript alone, so the moment
 * a sale went through the first thing they had said disappeared.
 */
export function Counter({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const [said, setSaid] = useState('')
  const [thinking, setThinking] = useState(false)
  /** The order form, when the player is writing a promise down by hand. */
  const [writing, setWriting] = useState(false)
  const [orderQty, setOrderQty] = useState('')
  const [orderPrice, setOrderPrice] = useState('')
  const [orderDays, setOrderDays] = useState('3')
  const [exchange, setExchange] = useState<Exchange | null>(null)
  const scroller = useRef<HTMLDivElement | null>(null)
  const seenCustomer = useRef<string | null>(null)

  const c = engine.currentCustomer
  const customerId = c?.customer ?? null

  /**
   * Somebody already waiting is served the moment you walk through.
   *
   * Coming back from the back room to be told "nobody waiting, ring the bell"
   * about the very person who interrupted you is nonsense. Only on arriving,
   * though: after an exchange finishes, the transcript stays up until the
   * player rings for the next one, so a sale is not swept off the screen by
   * whoever is behind it in the queue.
   */
  useEffect(() => {
    if (c || exchange || !engine.state.dayOpen) return
    if (!engine.waitingCustomer()) return
    const got = engine.nextCustomer()
    if (got) {
      play('bell')
      onChange()
    }
  }, [c, exchange, engine, onChange])

  /** A new person at the counter starts a new exchange, with their words. */
  useEffect(() => {
    if (!c || customerId === seenCustomer.current) return
    seenCustomer.current = customerId
    const def = engine.world.items[c.wants]
    setExchange({
      name: c.name,
      lines: [
        {
          who: 'customer',
          text: `Good day. Have you ${def ? describeQty(def, c.qty) : c.wants}?`,
        },
      ],
      outcome: null,
      finished: false,
    })
    setSaid('')
    setWriting(false)
    setOrderQty(String(c.qty))
    setOrderPrice(c.posted === null ? '' : format(c.posted))
    setOrderDays('3')
  }, [c, customerId, engine])

  // Keep the newest line in view without disturbing the page's own scroll.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [exchange, thinking])

  if (!engine.state.dayOpen) {
    return (
      <section className="panel counter">
        <p className="empty">The shop is shut.</p>
      </section>
    )
  }

  const ringForNext = () => {
    setExchange(null)
    seenCustomer.current = null
    const got = engine.nextCustomer()
    if (got) play('bell')
    onChange()
  }

  const speak = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || thinking || !c) return

    // Their words go up at once; nobody waits to see what they just typed.
    const before = exchange?.lines ?? []
    const withPlayer = [...before, { who: 'shopkeeper' as const, text: trimmed }]
    setExchange({ name: c.name, lines: withPlayer, outcome: null, finished: false })
    setSaid('')
    setThinking(true)

    try {
      const turn = await takeTurn(engine, trimmed, before)
      // takeTurn echoes the player's line, which is already on screen.
      const fresh = turn.lines.filter((l, i) => !(i === 0 && l.who === 'shopkeeper'))

      if (turn.sold) play('coins')
      else if (turn.ordered) play('chalk')

      const outcome = turn.sold
        ? `${format(turn.sold.total)} into the drawer.`
        : turn.ordered
          ? 'Written into the order book.'
          : turn.ended
            ? 'They went on their way.'
            : null

      setExchange({
        name: c.name,
        lines: [...withPlayer, ...fresh],
        outcome,
        finished: turn.ended,
      })
    } finally {
      setThinking(false)
      onChange()
    }
  }

  // Nobody at the counter: either the last exchange to read, or an empty shop.
  if (!c) {
    return (
      <section className="panel counter">
        <h2>At the counter</h2>
        <AiNotice where="counter" />
        {exchange ? (
          <>
            <Transcript exchange={exchange} scroller={scroller} thinking={false} />
            {exchange.outcome && <p className="counter-reply">{exchange.outcome}</p>}
          </>
        ) : (
          <p className="empty">Nobody waiting. Ring the bell to see who is next.</p>
        )}
        <button className="btn" onClick={ringForNext}>
          {exchange ? 'Next customer' : 'Mind the shop'}
        </button>
      </section>
    )
  }

  const item = engine.world.items[c.wants]
  const have = availableQty(engine.state, c.wants)
  /**
   * Orders holding back stock this customer is asking for.
   *
   * Selling somebody's order out from under them is allowed, but it is a
   * decision about a particular person and a particular day, so the player has
   * to pick whose.
   */
  const spokenFor = have < c.qty ? engine.ordersHolding(c.wants) : []

  return (
    <section className="panel counter counter-busy">
      <h2>At the counter</h2>
        <AiNotice where="counter" />

      {exchange && <Transcript exchange={exchange} scroller={scroller} thinking={thinking} />}

      {spokenFor.length > 0 && (
        <div className="spoken-for">
          <p className="hint">
            {have === 0 ? 'None spare' : `Only ${have} spare`} — the rest are put by:
          </p>
          <ul>
            {spokenFor.map((o) => {
              const days = o.dueDay - engine.state.day
              return (
                <li key={o.id}>
                  <span>
                    <strong>{describeQty(item!, o.reserved)}</strong> for{' '}
                    {engine.state.customers[o.customer]?.name ?? 'a customer'},{' '}
                    <em className={days <= 1 ? 'due-soon' : undefined}>
                      due {formatDue(o.dueDay, engine.state.day)}
                    </em>
                  </span>
                  <button
                    className="btn btn-small"
                    onClick={() => {
                      engine.releaseOrderStock(o.id)
                      play('thud')
                      onChange()
                    }}
                  >
                    Sell theirs anyway
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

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
          value={said}
          onChange={(e) => setSaid(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void speak(said)}
          placeholder={have === 0 ? 'Tell them you have none' : 'Say something, or name a price'}
          maxLength={300}
          autoFocus
        />
        <button
          className="btn btn-primary"
          onClick={() => void speak(said)}
          disabled={!said.trim() || thinking}
        >
          Say it
        </button>
        <button className="btn" onClick={() => setWriting((w) => !w)}>
          Write it in the book
        </button>
        <button
          className="btn"
          onClick={() => {
            engine.turnAway()
            setExchange((x) =>
              x ? { ...x, outcome: 'You send them on their way.', finished: true } : x,
            )
            onChange()
          }}
        >
          Sorry, not today
        </button>
      </div>

      {writing && (
        /**
         * Promising something for another day, by hand.
         *
         * The model is asked to record these and usually does, but a promise
         * it fails to write down leaves the player having agreed to something
         * with nothing in the book and the customer still at the counter. The
         * player can always do it themselves, as with naming a price.
         */
        <div className="order-form">
          <p className="hint">
            Promise {c.name} {item?.name ?? c.wants} for another day. It goes in the
            order book and they will come back for it.
          </p>
          <div className="order-fields">
            <label>
              <span>How many</span>
              <input
                className="qty-field"
                inputMode="numeric"
                value={orderQty}
                onChange={(e) => setOrderQty(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
              />
            </label>
            <label>
              <span>Each</span>
              <input
                className="qty-field"
                value={orderPrice}
                placeholder={c.cost === null ? '25c' : format(Math.round(c.cost * 1.45))}
                onChange={(e) => setOrderPrice(e.target.value)}
              />
            </label>
            <label>
              <span>In how many days</span>
              <input
                className="qty-field"
                inputMode="numeric"
                value={orderDays}
                onChange={(e) => setOrderDays(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
              />
            </label>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              const qty = Number(orderQty)
              const price = parsePrice(orderPrice)
              const days = Math.min(14, Math.max(1, Number(orderDays) || 3))
              if (!qty || price === null) {
                setExchange((x) =>
                  x ? { ...x, outcome: 'Say how many, and how much each.' } : x,
                )
                play('thud')
                return
              }
              const res = engine.takeOrder(c.wants, qty, price, engine.state.day + days)
              if (!res.ok) {
                setExchange((x) => (x ? { ...x, outcome: res.reason } : x))
                play('thud')
                return
              }
              play('chalk')
              setWriting(false)
              setExchange((x) =>
                x
                  ? {
                      ...x,
                      lines: [
                        ...x.lines,
                        {
                          who: 'shopkeeper',
                          text: `Written down: ${item ? describeQty(item, qty) : qty} for ${formatDue(res.value.dueDay, engine.state.day)}, at ${format(price)} each.`,
                        },
                      ],
                      outcome: 'Written into the order book.',
                      finished: true,
                    }
                  : x,
              )
              onChange()
            }}
          >
            Write it down
          </button>
        </div>
      )}

      {engine.cfg.interaction.quickReplies && (
        <div className="quick-replies">
          {have > 0 && c.posted !== null && (
            <button className="chip" onClick={() => void speak(format(c.posted!))}>
              {format(c.posted)} — the sign price
            </button>
          )}
          {have > 0 && c.cost !== null && (
            <button className="chip" onClick={() => void speak(format(Math.round(c.cost! * 1.45)))}>
              {format(Math.round(c.cost * 1.45))} — a fair markup
            </button>
          )}
          <button className="chip" onClick={() => void speak('Good day to you! What can I do for you?')}>
            Say good day
          </button>
          {have === 0 && (
            <button className="chip" onClick={() => void speak("I've none today, I'm afraid.")}>
              None today, sorry
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function Transcript({
  exchange,
  scroller,
  thinking,
}: {
  exchange: Exchange
  scroller: React.RefObject<HTMLDivElement | null>
  thinking: boolean
}) {
  return (
    <div
      className={`transcript ${exchange.finished ? 'transcript-closed' : ''}`}
      ref={scroller}
      tabIndex={0}
      role="log"
      aria-label="What was said at the counter"
    >
      {exchange.lines.map((u, i) => (
        <p key={i} className={`line-${u.who}`}>
          {u.who === 'customer' && <strong>{exchange.name}: </strong>}
          {u.text}
        </p>
      ))}
      {thinking && <p className="line-thinking">{exchange.name} considers…</p>}
    </div>
  )
}
