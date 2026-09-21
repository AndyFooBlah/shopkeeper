import { useCallback, useMemo, useState } from 'react'
import type { Difficulty } from '../../sim/types'
import type { SaveFile } from '../../sim/save'
import { useGame } from '../useGame'
import { generateLetter, type Letter } from '../../content/letter'
import { format } from '../../sim/money'
import { DAYS_PER_MONTH } from '../../sim/config'
import { buildFeed } from '../feed'
import { Clock } from '../components/Clock'
import { SignBoard } from '../components/SignBoard'
import { Counter } from '../components/Counter'
import { BackRoom } from '../components/BackRoom'
import { Town } from '../components/Town'
import { Journals } from '../components/Journals'
import { OrdersDue } from '../components/Orders'
import { Epilogue } from './Epilogue'
import { Calendar } from '../components/Calendar'
import { formatDate } from '../../sim/calendar'
import { isMuted, play, playTimePassing, setMuted } from '../sound'
import { useDiary } from '../useDiary'

type View = 'shop' | 'back' | 'town' | 'journals'

interface Props {
  playerName: string
  difficulty: Difficulty
  restore?: SaveFile
  showLetter: boolean
  onLetterRead: () => void
  onNewShop: () => void
  LetterComponent: (p: { letter: Letter; onRead: () => void }) => React.ReactElement
}

export function GameScreen({
  playerName,
  difficulty,
  restore,
  showLetter,
  onLetterRead,
  onNewShop,
  LetterComponent,
}: Props) {
  const game = useGame(restore ? { playerName, difficulty, restore } : { playerName, difficulty })
  const [view, setView] = useState<View>('shop')
  const [verdictSeen, setVerdictSeen] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  /** A shopping list handed from the back room to a shop counter. */
  const [basket, setBasket] = useState<{ supplier: string; lines: { item: string; qty: number }[] } | null>(null)
  const [quiet, setQuiet] = useState(isMuted())

  /**
   * Any command may move the clock, so the clock is watched here rather than
   * at a dozen call sites. A trip out or an afternoon's baking gets a few
   * ticks and the hour striking if it turned.
   */
  const act = <T,>(command: () => T): T => {
    const before = engine.state.hour
    const result = run(command)
    playTimePassing(before, engine.state.hour)
    return result
  }
  const { engine, run, tick } = game
  const st = engine.state

  // The day writes itself up at close, wherever the player is standing.
  useDiary(engine, useCallback(() => run(() => undefined), [run]))

  const letter = useMemo(
    () => generateLetter(st.seed, playerName, game.town, game.shopName),
    [st.seed, playerName, game.town, game.shopName],
  )

  const feed = useMemo(
    () => buildFeed(engine.events, engine.world, st.day),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick, st.day],
  )

  if (showLetter) return <LetterComponent letter={letter} onRead={onLetterRead} />

  const lost = st.status === 'lost'
  const left = engine.whatIsLeftToday()

  // The month is up, or the shop is gone. Either way it is read once.
  const verdictDue = !verdictSeen && (lost || (st.day >= DAYS_PER_MONTH && !st.dayOpen))
  if (verdictDue) {
    return (
      <Epilogue
        engine={engine}
        onContinue={() => setVerdictSeen(true)}
        onNewShop={onNewShop}
      />
    )
  }


  return (
    <div className="screen screen-game">
      <header className="topbar">
        <div className="topbar-shop">
          <h1>{game.shopName}</h1>
          <button
            className="topbar-date"
            onClick={() => setShowCalendar((v) => !v)}
            title="Show the calendar"
          >
            {st.day === 0 ? 'Not opened yet' : formatDate(st.day)} &middot;{' '}
            {st.dayOpen
              ? `${engine.hoursLeft.toFixed(1)} hours left`
              : st.evening
                ? `${engine.hoursLeft.toFixed(1)} hours of candle`
                : 'shut'}
          </button>
        </div>
        <button
          className="btn btn-small quiet-toggle"
          onClick={() => {
            const next = !quiet
            setMuted(next)
            setQuiet(next)
            if (!next) play('bell')
          }}
          aria-pressed={quiet}
          title={quiet ? 'Turn the sound on' : 'Turn the sound off'}
        >
          {quiet ? 'sound off' : 'sound on'}
        </button>
        <div className="topbar-cash">
          <span className="cash-label">In the drawer</span>
          <span className="cash-value">{format(st.cash)}</span>
        </div>
        <Clock
          hour={st.hour}
          workingHours={engine.cfg.time.workingHours}
          size={58}
        />
      </header>

      {st.status === 'month1_passed' && (
        <div className="banner banner-won">
          <strong>The shop is yours.</strong> Trading on past the first month.
        </div>
      )}

      {showCalendar && (
        <div className="calendar-drop">
          <Calendar day={Math.max(1, st.day)} />
        </div>
      )}

      <nav className="mainnav">
        {(
          [
            ['shop', 'Front of shop'],
            ['back', 'Back room'],
            ['town', 'The town'],
            ['journals', 'Journals'],
          ] as [View, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            className={`navbtn ${view === id ? 'on' : ''}`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
        <span className="nav-spacer" />
        {engine.ordersDue().length > 0 && view !== 'shop' && (
          <button className="btn bell-alert" onClick={() => setView('shop')}>
            {engine.ordersDue().length} order{engine.ordersDue().length === 1 ? '' : 's'} owed
          </button>
        )}
        {left.atCounter && view !== 'shop' && (
          <button className="btn bell-alert" onClick={() => setView('shop')}>
            {left.atCounter} is waiting
          </button>
        )}
        {!st.dayOpen && !st.evening && !lost && (
          <button
            className="btn btn-primary"
            onClick={() => {
              play('door')
              run(() => engine.startDay())
            }}
          >
            {st.day === 0 ? 'Open the shop' : 'Open up for day ' + (st.day + 1)}
          </button>
        )}
        {st.dayOpen && (
          <button
            className={`btn ${left.anything ? '' : 'btn-primary'}`}
            onClick={() => {
              play('sign')
              run(() => engine.closeShop())
            }}
          >
            Hang the closed sign
          </button>
        )}
        {!st.dayOpen && st.evening && (
          <button className="btn" onClick={() => run(() => engine.endDay())}>
            Go up to bed
          </button>
        )}
      </nav>

      <main className="workspace">
        {view === 'shop' && (
          <div className="shopfloor">
            <div className="shopfloor-left">
              {!st.dayOpen && st.day > 0 && !lost && (
                <section className="panel evening">
                  <h2>{st.evening ? 'By candlelight' : 'The shop is shut'}</h2>
                  {st.evening ? (
                    <p>
                      {engine.hoursLeft.toFixed(1)} hours of candle left. Nobody will
                      come now, and the other shops are shut — but you can make things
                      up for tomorrow.
                    </p>
                  ) : (
                    <p>
                      You could sit up and work on. It goes slower by candlelight and
                      the oil costs a few cents, but goods made tonight are on the
                      shelf when the bell goes in the morning.
                    </p>
                  )}
                  <div className="counter-actions">
                    {!st.evening && (
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          const res = run(() => engine.workLate())
                          play(res.ok ? 'chalk' : 'thud')
                          if (res.ok) setView('back')
                        }}
                      >
                        Light a candle and work on
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() => {
                        play('door')
                        run(() => engine.endDay())
                      }}
                    >
                      Go up to bed
                    </button>
                  </div>
                </section>
              )}
              {st.dayOpen && !left.anything && (
                <section className="panel day-done">
                  <h2>The day is done</h2>
                  <p>
                    Nobody left to serve, nothing you can make with what is on the
                    shelves, and not enough of the day to walk anywhere. Time to
                    hang the sign and go up.
                  </p>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      play('sign')
                      run(() => engine.endDay())
                    }}
                  >
                    Hang the closed sign and go up
                  </button>
                </section>
              )}
              <OrdersDue engine={engine} onChange={() => act(() => undefined)} />
              <Counter engine={engine} onChange={() => act(() => undefined)} />
              <SignBoard engine={engine} onChange={() => run(() => undefined)} />
            </div>
            <section className="panel feed">
              <h2>Today</h2>
              {feed.length === 0 && (
                <p className="empty">
                  {st.dayOpen ? 'Quiet so far.' : 'The shop has not opened today.'}
                </p>
              )}
              <ul>
                {feed.map((f) => (
                  <li key={f.seq} className={`feed-${f.kind}`}>
                    {f.lines ? (
                      <div className="exchange">
                        {f.lines.map((l, i) => (
                          <p key={i} className={`line-${l.who}`}>
                            {l.text}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p>{f.text}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
        {view === 'back' && (
          <BackRoom
            engine={engine}
            onChange={() => act(() => undefined)}
            onGoToCounter={() => setView('shop')}
            onTakeToShop={(supplier, lines) => {
              setBasket({ supplier, lines })
              setView('town')
            }}
          />
        )}
        {view === 'town' && (
          <Town
            engine={engine}
            onChange={() => act(() => undefined)}
            onGoToCounter={() => setView('shop')}
            handedList={basket}
            onListTaken={() => setBasket(null)}
          />
        )}
        {view === 'journals' && (
          <Journals engine={engine} onChange={() => run(() => undefined)} />
        )}
      </main>
    </div>
  )
}
