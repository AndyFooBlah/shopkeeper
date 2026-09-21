import type { Engine } from '../../sim/engine'

/**
 * The window over the counter.
 *
 * The one thing a shopkeeper actually looks at to know the time: the light
 * outside. The sun crosses the panes through the trading day, dusk comes down
 * as the shop shuts, and after dark the room is lit by the candle on the sill.
 *
 * It is the same fiction as the wall clock, which runs on local solar time
 * because that is how 1883 worked -- the clock and the window agree because
 * before the railways they had to.
 */
export function ShopWindow({ engine }: { engine: Engine }) {
  const st = engine.state
  const dayLength = engine.cfg.time.workingHours
  const trading = st.dayOpen
  const evening = st.evening

  // 0 at opening, 1 at dusk.
  const through = Math.max(0, Math.min(1, st.hour / dayLength))
  const nightThrough = evening
    ? Math.max(0, Math.min(1, (st.hour - dayLength) / Math.max(0.1, engine.cfg.time.eveningHours)))
    : 0

  const sky = evening
    ? nightThrough < 0.35
      ? ['#4b3a52', '#8a5a3c'] // last of the dusk
      : ['#141d33', '#25203a'] // proper dark
    : trading
      ? through < 0.25
        ? ['#a8c6de', '#dbe6ec'] // early, thin light
        : through < 0.7
          ? ['#8fb6d8', '#cfe0ea'] // the middle of the day
          : ['#c9a16a', '#e8cfa8'] // afternoon going gold
      : ['#3c3350', '#6b4a3e']

  const sunX = 18 + through * 64
  const sunY = 58 - Math.sin(through * Math.PI) * 34

  return (
    <svg viewBox="0 0 120 108" className="shop-window" role="img" aria-label={skyLabel(engine)}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky[0]} />
          <stop offset="100%" stopColor={sky[1]} />
        </linearGradient>
        <radialGradient id="candleglow">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ffb03a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="6" y="6" width="108" height="78" fill="url(#sky)" />

      {!evening && (
        <>
          <circle cx={sunX} cy={sunY} r="7" className="sun" />
          <circle cx={26} cy={30} r="6" className="cloud" />
          <circle cx={34} cy={28} r="8" className="cloud" />
          <circle cx={43} cy={31} r="6" className="cloud" />
        </>
      )}

      {evening && (
        <>
          {[18, 37, 58, 79, 99, 29, 68, 88].map((x, i) => (
            <circle key={x} cx={x} cy={14 + ((i * 13) % 34)} r={i % 3 === 0 ? 1.2 : 0.8} className="star" />
          ))}
          <circle cx="86" cy="26" r="8" className="moon" />
          <circle cx="82" cy="24" r="8" fill="url(#sky)" />
        </>
      )}

      {/* the roofline opposite */}
      <path d="M6 72 L30 60 L54 72 L78 58 L102 72 L114 66 L114 84 L6 84 Z" className="rooftops" />

      {/* frame and glazing bars */}
      <rect x="6" y="6" width="108" height="78" className="win-frame" />
      <line x1="60" y1="6" x2="60" y2="84" className="win-bar" />
      <line x1="6" y1="45" x2="114" y2="45" className="win-bar" />

      {/* sill, and the candle after dark */}
      <rect x="2" y="84" width="116" height="7" className="win-sill" />
      {evening && (
        <>
          <circle cx="98" cy="74" r="22" fill="url(#candleglow)" />
          <rect x="95" y="70" width="6" height="14" className="candle-wax" />
          <rect x="93" y="83" width="10" height="3" className="candle-dish" />
          <ellipse cx="98" cy="66" rx="2.6" ry="5" className="candle-flame" />
          <ellipse cx="98" cy="67.5" rx="1.1" ry="2.4" className="candle-core" />
        </>
      )}

      {!trading && !evening && st.day > 0 && (
        <g className="closed-sign">
          <rect x="34" y="30" width="52" height="22" rx="1" />
          <text x="60" y="44" textAnchor="middle">CLOSED</text>
        </g>
      )}
    </svg>
  )
}

function skyLabel(engine: Engine): string {
  const st = engine.state
  if (st.evening) return 'Dark outside; the candle is lit on the sill.'
  if (!st.dayOpen) return 'The shop is shut and the blind is down.'
  const through = st.hour / engine.cfg.time.workingHours
  if (through < 0.25) return 'Early morning light through the window.'
  if (through < 0.7) return 'Full daylight through the window.'
  return 'Afternoon light going gold through the window.'
}
