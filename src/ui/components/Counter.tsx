import { useEffect, useRef, useState } from "react";
import type { Engine } from "../../sim/engine";
import { format } from "../../sim/money";
import { describeQty } from "../../content/dialogue";
import { takeTurn } from "../../ai/conversation";
import type { Utterance } from "../../ai/contract";
import { play } from "../sound";

/** The front counter: the customers who actually want a word. */
export function Counter({
  engine,
  onChange,
}: {
  engine: Engine;
  onChange: () => void;
}) {
  const [said, setSaid] = useState("");
  const [history, setHistory] = useState<Utterance[]>([]);
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /**
   * The exchange stays on screen after the customer has gone.
   *
   * Without this the panel snapped straight back to "nobody waiting" the
   * instant a sale went through, so the player never got to read the
   * conversation they had just had -- the money moved and the words vanished.
   */
  const [closed, setClosed] = useState<{
    name: string;
    lines: Utterance[];
    note: string | null;
  } | null>(null);
  const c = engine.currentCustomer;
  const customerId = c?.customer ?? null;
  const lastCustomer = useRef<string | null>(null);

  // A new person at the counter is a new conversation.
  useEffect(() => {
    if (customerId !== lastCustomer.current) {
      lastCustomer.current = customerId;
      setHistory([]);
      setNote(null);
      setSaid("");
    }
  }, [customerId]);

  if (!engine.state.dayOpen) {
    return (
      <section className="panel counter">
        <p className="empty">The shop is shut.</p>
      </section>
    );
  }

  const ringForNext = () => {
    setClosed(null);
    setHistory([]);
    setNote(null);
    const got = engine.nextCustomer();
    if (got) play("bell");
    onChange();
  };

  if (!c) {
    return (
      <section className="panel counter">
        <h2>At the counter</h2>
        {closed ? (
          <>
            <div className="transcript transcript-closed">
              {closed.lines.map((u, i) => (
                <p key={i} className={`line-${u.who}`}>
                  {u.who === "customer" && <strong>{closed.name}: </strong>}
                  {u.text}
                </p>
              ))}
            </div>
            {closed.note && <p className="counter-reply">{closed.note}</p>}
          </>
        ) : (
          <p className="empty">
            Nobody waiting. Ring the bell to see who is next.
          </p>
        )}
        <button className="btn" onClick={ringForNext}>
          {closed ? "Next customer" : "Mind the shop"}
        </button>
      </section>
    );
  }

  const item = engine.world.items[c.wants];
  const have = engine.stockOf(c.wants);
  const opening = `Good day. Have you ${item ? describeQty(item, c.qty) : c.wants}?`;

  const speak = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    // The player's own words go up immediately. Nobody waits to see what they
    // just said, and there is never a spinner where the conversation was.
    setHistory((h) => [...h, { who: "shopkeeper", text: trimmed }]);
    setSaid("");
    setThinking(true);
    try {
      const turn = await takeTurn(engine, trimmed, history);
      // takeTurn echoes the player's line; we have already shown it.
      const fresh = turn.lines.filter(
        (l, i) => !(i === 0 && l.who === "shopkeeper"),
      );
      const lines = [
        ...history,
        { who: "shopkeeper" as const, text: trimmed },
        ...fresh,
      ];
      setHistory(lines);

      if (turn.sold) play("coins");
      else if (turn.ordered) play("chalk");
      const outcome = turn.sold
        ? `${format(turn.sold.total)} into the drawer.`
        : turn.ordered
          ? "Written into the order book."
          : turn.ended
            ? "They went on their way."
            : null;
      setNote(outcome);
      // Hold the finished exchange so it survives the customer leaving.
      if (turn.ended) setClosed({ name: c.name, lines, note: outcome });
    } finally {
      setThinking(false);
      onChange();
    }
  };

  return (
    <section className="panel counter counter-busy">
      <h2>At the counter</h2>

      <div className="transcript">
        <p className="line-customer">
          <strong>{c.name}:</strong> {opening}
        </p>
        {history.map((u, i) => (
          <p key={i} className={`line-${u.who}`}>
            {u.who === "customer" && <strong>{c.name}: </strong>}
            {u.text}
          </p>
        ))}
        {thinking && <p className="line-thinking">{c.name} considers…</p>}
      </div>

      <div className="thought">
        {c.cost === null
          ? "You have no idea what that would cost you to make."
          : `the ${item?.name} costs you ${format(c.cost)} in materials`}
        {c.posted !== null && ` · your sign says ${format(c.posted)}`}
        {have > 0 ? ` · you have ${have}` : " · you have none"}
      </div>

      <div className="counter-actions">
        <input
          className="quote-input"
          value={said}
          onChange={(e) => setSaid(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && speak(said)}
          placeholder={
            have === 0
              ? "Tell them you have none"
              : "Say something, or name a price"
          }
          maxLength={300}
          autoFocus
        />
        <button
          className="btn btn-primary"
          onClick={() => speak(said)}
          disabled={!said.trim()}
        >
          Say it
        </button>
        <button
          className="btn"
          onClick={() => {
            const note = "You send them on their way.";
            engine.turnAway();
            setClosed({
              name: c.name,
              lines: [...history, { who: "customer", text: opening }],
              note,
            });
            setNote(note);
            onChange();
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
            <button
              className="chip"
              onClick={() => speak(format(Math.round(c.cost! * 1.45)))}
            >
              {format(Math.round(c.cost * 1.45))} — a fair markup
            </button>
          )}
          <button
            className="chip"
            onClick={() => speak("Good day to you! What can I do for you?")}
          >
            Say good day
          </button>
          {have === 0 && (
            <button
              className="chip"
              onClick={() => speak("I've none today, I'm afraid.")}
            >
              None today, sorry
            </button>
          )}
        </div>
      )}

      {note && <p className="counter-reply">{note}</p>}
    </section>
  );
}
