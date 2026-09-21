import type { Engine } from '../../sim/engine'
import { formatDate, weekdayOf } from '../../sim/calendar'

/**
 * Where you are in the day, and the one thing to do next.
 *
 * The shop moves through four states and the player needs to see which one
 * they are in without reading a sentence about it: shut before opening,
 * trading, working on after dark, and done. The bar shows the whole day at
 * once with the hours used shaded in, and carries the single button that
 * moves it on — so there is never a question of what the next step is.
 */
export function DayStrip({
  engine,
  onOpen,
  onClose,
  onBed,
}: {
  engine: Engine
  onOpen: () => void
  onClose: () => void
  onBed: () => void
}) {
  const st = engine.state
  const dayHours = engine.cfg.time.workingHours
  const nightHours = engine.cfg.time.eveningHours
  const total = dayHours + nightHours

  const lost = st.status === 'lost'
  const phase: 'before' | 'trading' | 'evening' | 'over' = lost
    ? 'over'
    : st.dayOpen
      ? 'trading'
      : st.evening
        ? 'evening'
        : st.day === 0
          ? 'before'
          : 'before'

  const used = Math.min(st.hour, total)
  const usedPct = (used / total) * 100
  const dayPct = (dayHours / total) * 100

  const label =
    phase === 'before'
      ? st.day === 0
        ? 'The shop has never been opened'
        : `Shut — ${formatDate(st.day + 1)} next`
      : phase === 'trading'
        ? `Open — ${engine.hoursLeft.toFixed(1)} hours of daylight left`
        : phase === 'evening'
          ? st.lampLit
            ? `After dark — ${engine.hoursLeft.toFixed(1)} hours of candle left`
            : `After dark — ${engine.hoursLeft.toFixed(1)} hours if you light the lamp`
          : 'The shop is lost'

  return (
    <div className={`daystrip daystrip-${phase}`}>
      <div className="daystrip-bar" role="img" aria-label={label}>
        <div className="daystrip-day" style={{ width: `${dayPct}%` }}>
          <span>daylight</span>
        </div>
        <div className="daystrip-night" style={{ width: `${100 - dayPct}%` }}>
          <span>candlelight</span>
        </div>
        {phase !== 'before' && (
          <>
            <div className="daystrip-used" style={{ width: `${usedPct}%` }} />
            <div className="daystrip-now" style={{ left: `${usedPct}%` }} />
          </>
        )}
      </div>

      <div className="daystrip-foot">
        <span className="daystrip-label">{label}</span>
        {!lost && phase === 'before' && (
          <button className="btn btn-primary btn-small" onClick={onOpen}>
            {st.day === 0 ? 'Open the shop' : `Open up for ${weekdayOf(st.day + 1)}`}
          </button>
        )}
        {phase === 'trading' && (
          <button className="btn btn-small" onClick={onClose}>
            Hang the closed sign
          </button>
        )}
        {phase === 'evening' && (
          <button className="btn btn-small" onClick={onBed}>
            Go up to bed
          </button>
        )}
      </div>
    </div>
  )
}
