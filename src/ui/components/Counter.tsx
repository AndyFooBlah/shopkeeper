import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format } from '../../sim/money'
import { describeQty } from '../../content/dialogue'
import { takeTurn } from '../../ai/conversation'
import type { Utterance } from '../../ai/contract'

/** The front counter: the customers who actually want a word. */
export function Counter({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const [said, setSaid] = useState('')
  const [history, setHistory] = useState<Utterance[]>([])
  const [thinking, setThinking] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const c = engine.currentCustomer
  const customerId = c?.customer ?? null
  const lastCustomer = useRef<string | null>(null)

  // A new person at the counter is a new conversation.
  useEffect(() => {
    if (customerId !== lastCustomer.current) {
      lastCustomer.current = customerId
      setHistory([])
      setNote(null)
      setSaid('')
    }
  }, [customerId])

  if (!engine.state.dayOpen) {
    return (
      <section className="panel counter">
        <p className="empty">The shop is shut.</p>
      </section>
    )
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

  const speak = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || thinking) return
    // The player's own words go up immediately. Nobody waits to see what they
    // just said, and there is never a spinner where the conversation was.
    setHistory((h) => [...h, { who: 'shopkeeper', text: trimmed }])
    setSaid('')
    setThinking(true)
    try {
      const turn = await takeTurn(engine, trimmed, history)
      setHistory((h) => [
        // takeTurn echoes the player's line; we have already shown it.
        ...h,
        ...turn.lines.filter((l, i) => !(i === 0 && l.who === 'shopkeeper')),
      ])
      if (turn.sold) setNote(`${format(turn.sold.total)} into the drawer.`)
      else if (turn.ordered) setNote('Written into the order book.')
      else if (turn.ended) setNote('They went on their way.')
      else setNote(null)
    } finally {
      setThinking(false)
      onChange()
    }
  }

  const opening = `Good day. Have you ${item ? describeQty(item, c.qty) : c.wants}?`

  return (
    <section className="panel counter counter-busy">
      <h2>At the counter</h2>

      <div className="transcript">
        <p className="line-customer">
          <strong>{c.name}:</strong> {opening}
        </p>
        {history.map((u, i) => (
          <p key={i} className={`line-${u.who}`}>
            {u.who === 'customer' && <strong>{c.name}: </strong>}
            {u.text}
          </p>
        ))}
        {thinking && <p className="line-thinking">{c.name} considers…</p>}
      </div>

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
          onKeyDown={(e) => e.key === 'Enter' && speak(said)}
          placeholder={have === 0 ? 'Tell them you have none' : 'Say something, or name a price'}
          maxLength={300}
          autoFocus
        />
        <button className="btn btn-primary" onClick={() => speak(said)} disabled={!said.trim()}>
          Say it
        </button>
        <button
          className="btn"
          onClick={() => {
            engine.turnAway()
            setNote('You send them on their way.')
            onChange()
          }}
        >
          Sorry, not today
        </button>
      </div>

      {engine.cfg.interaction.quickReplies && (
        <div className="quick-replies">
          {have > 0 && c.posted !== null && (
            <button className="chip" onClick={() => speak(format(c.posted!))}>
              {format(c.posted)} — the sign price
            </button>
          )}
          {have > 0 && c.cost !== null && (
            <button className="chip" onClick={() => speak(format(Math.round(c.cost! * 1.45)))}>
              {format(Math.round(c.cost * 1.45))} — a fair markup
            </button>
          )}
          <button className="chip" onClick={() => speak('Good day to you! What can I do for you?')}>
            Say good day
          </button>
          {have === 0 && (
            <button className="chip" onClick={() => speak("I've none today, I'm afraid.")}>
              None today, sorry
            </button>
          )}
        </div>
      )}

      {note && <p className="counter-reply">{note}</p>}
    </section>
  )
}
