import { useMemo, useState } from 'react'
import type { Difficulty } from '../../sim/types'
import { useGame } from '../useGame'
import { generateLetter, type Letter } from '../../content/letter'
import { format } from '../../sim/money'
import { DAYS_PER_MONTH, GAME_LENGTH_DAYS, monthOf } from '../../sim/config'
import { buildFeed } from '../feed'
import { Clock } from '../components/Clock'
import { SignBoard } from '../components/SignBoard'
import { Counter } from '../components/Counter'
import { BackRoom } from '../components/BackRoom'
import { Town } from '../components/Town'
import { Journals } from '../components/Journals'

type View = 'shop' | 'back' | 'town' | 'journals'

interface Props {
  playerName: string
  difficulty: Difficulty
  showLetter: boolean
  onLetterRead: () => void
  LetterComponent: (p: { letter: Letter; onRead: () => void }) => React.ReactElement
}

export function GameScreen({
  playerName,
  difficulty,
  showLetter,
  onLetterRead,
  LetterComponent,
}: Props) {
  const game = useGame(playerName, difficulty)
  const [view, setView] = useState<View>('shop')
  const { engine, run, tick } = game
  const st = engine.state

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
  const dayLabel = st.day === 0 ? 'Not opened yet' : `Day ${st.day} of ${GAME_LENGTH_DAYS}`

  return (
    <div className="screen screen-game">
      <header className="topbar">
        <div className="topbar-shop">
          <h1>{game.shopName}</h1>
          <p className="topbar-date">
            {dayLabel} &middot; month {monthOf(Math.max(st.day, 1))} &middot;{' '}
            {st.dayOpen ? `${engine.hoursLeft.toFixed(1)} hours left` : 'shut'}
          </p>
        </div>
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

      {lost && (
        <div className="banner banner-lost">
          <strong>The shop is lost.</strong> {st.lostReason}
        </div>
      )}
      {st.status === 'month1_passed' && st.day === DAYS_PER_MONTH && (
        <div className="banner banner-won">
          <strong>The shop is yours.</strong> You finished the month worth more than
          was left to you. Keep trading if you like.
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
        {engine.currentCustomer && view !== 'shop' && (
          <button className="btn bell-alert" onClick={() => setView('shop')}>
            {engine.currentCustomer.name} is waiting
          </button>
        )}
        {!st.dayOpen && !lost && (
          <button className="btn btn-primary" onClick={() => run(() => engine.startDay())}>
            {st.day === 0 ? 'Open the shop' : 'Open up for day ' + (st.day + 1)}
          </button>
        )}
        {st.dayOpen && (
          <button className="btn" onClick={() => run(() => engine.endDay())}>
            Hang the closed sign
          </button>
        )}
      </nav>

      <main className="workspace">
        {view === 'shop' && (
          <div className="shopfloor">
            <div className="shopfloor-left">
              <Counter engine={engine} onChange={() => run(() => undefined)} />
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
        {view === 'back' && <BackRoom engine={engine} onChange={() => run(() => undefined)} />}
        {view === 'town' && (
          <Town
            engine={engine}
            onChange={() => run(() => undefined)}
            onGoToCounter={() => setView('shop')}
          />
        )}
        {view === 'journals' && <Journals engine={engine} />}
      </main>
    </div>
  )
}
