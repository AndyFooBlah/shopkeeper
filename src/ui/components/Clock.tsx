interface ClockProps {
  /** Hours elapsed since the shop opened. */
  hour: number
  /** Length of the working day. */
  workingHours: number
  /** Hour of the day the shop opens, on the dial. */
  opensAt?: number
  size?: number
}

/**
 * An 1880s American schoolhouse regulator.
 *
 * Long-drop octagonal case, Roman numerals on a paper dial, visible pendulum,
 * no second hand — the standard fitting for a shop or office of the period
 * (Ansonia's "Office" and "Regulator A", Seth Thomas's oak equivalent, all
 * c. 1880-1915). The hands follow the sun through the window, which is not a
 * stylisation: before 18 November 1883 American towns set their clocks by the
 * local position of the sun.
 */
export function Clock({ hour, workingHours, opensAt = 7, size = 128 }: ClockProps) {
  const clockHour = opensAt + Math.min(hour, workingHours)
  const h = clockHour % 12
  const m = (clockHour % 1) * 60
  const hourAngle = (h + m / 60) * 30
  const minuteAngle = m * 6

  const r = 38
  const cx = 50
  const cy = 46

  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

  return (
    <svg
      viewBox="0 0 100 150"
      width={size}
      height={size * 1.5}
      className="clock"
      role="img"
      aria-label={`The shop clock reads ${Math.floor(clockHour)}:${String(Math.floor(m)).padStart(2, '0')}`}
    >
      {/* case: octagon over a long drop */}
      <path
        d="M20 8 L80 8 L92 20 L92 72 L80 84 L20 84 L8 72 L8 20 Z"
        className="clock-case"
      />
      <path d="M30 84 L70 84 L66 140 L34 140 Z" className="clock-case" />
      <rect x="37" y="92" width="26" height="42" rx="2" className="clock-glass" />

      {/* pendulum */}
      <line x1="50" y1="92" x2="50" y2="122" className="clock-rod" />
      <circle cx="50" cy="126" r="7" className="clock-bob" />

      {/* dial */}
      <circle cx={cx} cy={cy} r={r} className="clock-dial" />
      <circle cx={cx} cy={cy} r={r - 3} className="clock-dial-ring" />

      {numerals.map((n, i) => {
        const a = ((i * 30 - 90) * Math.PI) / 180
        return (
          <text
            key={n}
            x={cx + Math.cos(a) * (r - 9)}
            y={cy + Math.sin(a) * (r - 9)}
            className="clock-numeral"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {n}
          </text>
        )
      })}

      <line
        x1={cx}
        y1={cy}
        x2={cx + Math.sin((hourAngle * Math.PI) / 180) * (r * 0.5)}
        y2={cy - Math.cos((hourAngle * Math.PI) / 180) * (r * 0.5)}
        className="clock-hand clock-hand-hour"
      />
      <line
        x1={cx}
        y1={cy}
        x2={cx + Math.sin((minuteAngle * Math.PI) / 180) * (r * 0.74)}
        y2={cy - Math.cos((minuteAngle * Math.PI) / 180) * (r * 0.74)}
        className="clock-hand clock-hand-minute"
      />
      <circle cx={cx} cy={cy} r="2.2" className="clock-pin" />
    </svg>
  )
}
