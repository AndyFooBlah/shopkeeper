import { useState } from 'react'
import type { Engine } from '../../sim/engine'
import { format, type Minor } from '../../sim/money'
import { expectedNetWorth } from '../../sim/living'
import { formatDate, formatShortDate } from '../../sim/calendar'
import { STARTING_CASH, DAYS_PER_MONTH } from '../../sim/config'

/**
 * How the shop is going.
 *
 * Two charts, never one with two scales. The first answers the only question
 * that matters before the month is up -- are we ahead of where we need to be?
 * -- by drawing what the shop is worth against the pace it has to keep. The
 * second shows the shape of a trading day: what came in over the counter and
 * what went out.
 *
 * Series colours are validated for colour-vision deficiency against both the
 * paper and the dark surface (scripts/validate_palette.js). Green and red, the
 * obvious choice for money in and out, fail that check badly -- deuteranopia
 * renders them all but identical -- so the shop uses ink blue and burnt
 * orange, which are period-plausible anyway.
 */

interface DayPoint {
  day: number
  worth: Minor
  expected: Minor
  took: Minor
  spent: Minor
}

function collect(engine: Engine): DayPoint[] {
  const byDay = new Map<number, DayPoint>()
  for (const { event } of engine.events) {
    if (event.t === 'day_ended') {
      const p = byDay.get(event.day) ?? {
        day: event.day, worth: 0, expected: 0, took: 0, spent: 0,
      }
      p.worth = event.netWorth
      p.expected = expectedNetWorth(event.day)
      byDay.set(event.day, p)
    }
  }
  for (const e of engine.state.ledger) {
    const p = byDay.get(e.day)
    if (!p) continue
    if (e.amount > 0) p.took += e.amount
    else p.spent += -e.amount
  }
  return [...byDay.values()].sort((a, b) => a.day - b.day)
}

export function Charts({ engine }: { engine: Engine }) {
  const [asTable, setAsTable] = useState(false)
  const data = collect(engine)

  if (data.length < 2) {
    return (
      <section className="panel">
        <h2>How it is going</h2>
        <p className="empty">
          Trade for a day or two and the shop will start keeping a picture of it.
        </p>
      </section>
    )
  }

  return (
    <div className="charts">
      <div className="chart-toolbar">
        <button className="btn btn-small" onClick={() => setAsTable((t) => !t)}>
          {asTable ? 'Show the charts' : 'Show the figures'}
        </button>
      </div>

      {asTable ? (
        <FiguresTable data={data} />
      ) : (
        <>
          <WorthChart data={data} />
          <FlowChart data={data} />
        </>
      )}
    </div>
  )
}

// --- what the shop is worth, against the pace it must keep -----------------

function WorthChart({ data }: { data: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640
  const H = 220
  const pad = { l: 52, r: 16, t: 14, b: 26 }
  const plotW = W - pad.l - pad.r
  const plotH = H - pad.t - pad.b

  const values = data.flatMap((d) => [d.worth, d.expected])
  const min = Math.min(...values, STARTING_CASH) * 0.98
  const max = Math.max(...values, STARTING_CASH) * 1.02
  const x = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * plotW
  const y = (v: Minor) => pad.t + plotH - ((v - min) / Math.max(1, max - min)) * plotH

  const line = (pick: (d: DayPoint) => Minor) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(pick(d)).toFixed(1)}`).join(' ')

  const last = data[data.length - 1]!
  const ahead = last.worth >= last.expected
  const point = hover === null ? null : data[hover]

  return (
    <section className="panel chart-panel">
      <h2>What the shop is worth</h2>
      <p className="chart-legend">
        <span className="key key-worth" /> your shop
        <span className="key key-pace" /> the pace you need
      </p>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`The shop is worth ${format(last.worth)} on ${formatDate(last.day)}, against a needed pace of ${format(last.expected)}.`}
        onMouseLeave={() => setHover(null)}
      >
        {/* recessive gridlines, labelled at the ends only */}
        {[min, (min + max) / 2, max].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="grid" />
            <text x={pad.l - 8} y={y(v)} className="axis-label" textAnchor="end" dominantBaseline="central">
              {format(Math.round(v))}
            </text>
          </g>
        ))}
        {/* the threshold the whole month is judged against */}
        <line x1={pad.l} x2={W - pad.r} y1={y(STARTING_CASH)} y2={y(STARTING_CASH)} className="threshold" />
        <text x={W - pad.r} y={y(STARTING_CASH) - 5} className="axis-label" textAnchor="end">
          what you were left
        </text>

        <path d={line((d) => d.expected)} className="series-pace" />
        <path d={line((d) => d.worth)} className="series-worth" />

        {point && (
          <>
            <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={pad.t + plotH} className="crosshair" />
            <circle cx={x(hover!)} cy={y(point.worth)} r="5" className="marker-worth" />
            <circle cx={x(hover!)} cy={y(point.expected)} r="5" className="marker-pace" />
          </>
        )}

        {/* generous hit targets, one per day */}
        {data.map((d, i) => (
          <rect
            key={d.day}
            x={x(i) - plotW / data.length / 2}
            y={pad.t}
            width={plotW / data.length}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}

        <text x={pad.l} y={H - 8} className="axis-label">{formatShortDate(data[0]!.day)}</text>
        <text x={W - pad.r} y={H - 8} className="axis-label" textAnchor="end">
          {formatShortDate(last.day)}
        </text>
      </svg>

      <p className={`chart-note ${ahead ? 'good' : 'bad'}`}>
        {point
          ? `${formatDate(point.day)}: worth ${format(point.worth)}, needed ${format(point.expected)}.`
          : ahead
            ? `Ahead of the pace by ${format(last.worth - last.expected)} with ${Math.max(0, DAYS_PER_MONTH - last.day)} trading days to go.`
            : `Behind the pace by ${format(last.expected - last.worth)} with ${Math.max(0, DAYS_PER_MONTH - last.day)} trading days to go.`}
      </p>
    </section>
  )
}

// --- what came in and what went out ----------------------------------------

function FlowChart({ data }: { data: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const recent = data.slice(-14)
  const W = 640
  const H = 190
  const pad = { l: 52, r: 16, t: 14, b: 26 }
  const plotW = W - pad.l - pad.r
  const plotH = H - pad.t - pad.b
  const max = Math.max(1, ...recent.flatMap((d) => [d.took, d.spent]))

  const slot = plotW / recent.length
  const barW = Math.max(3, slot / 2 - 2) // 2px of surface between the pair
  const y = (v: Minor) => pad.t + plotH - (v / max) * plotH
  const point = hover === null ? null : recent[hover]

  return (
    <section className="panel chart-panel">
      <h2>Over the counter, and out of the drawer</h2>
      <p className="chart-legend">
        <span className="key key-took" /> took in
        <span className="key key-spent" /> spent
      </p>

      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img"
        aria-label="Money taken and money spent, by trading day."
        onMouseLeave={() => setHover(null)}>
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="grid" />
            <text x={pad.l - 8} y={y(v)} className="axis-label" textAnchor="end" dominantBaseline="central">
              {format(Math.round(v))}
            </text>
          </g>
        ))}

        {recent.map((d, i) => {
          const left = pad.l + i * slot + 1
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + i * slot} y={pad.t} width={slot} height={plotH} fill="transparent" />
              <rect x={left} y={y(d.took)} width={barW} height={Math.max(0, pad.t + plotH - y(d.took))}
                rx="2" className="series-took" />
              <rect x={left + barW + 2} y={y(d.spent)} width={barW}
                height={Math.max(0, pad.t + plotH - y(d.spent))} rx="2" className="series-spent" />
            </g>
          )
        })}

        <text x={pad.l} y={H - 8} className="axis-label">{formatShortDate(recent[0]!.day)}</text>
        <text x={W - pad.r} y={H - 8} className="axis-label" textAnchor="end">
          {formatShortDate(recent[recent.length - 1]!.day)}
        </text>
      </svg>

      <p className="chart-note">
        {point
          ? `${formatDate(point.day)}: took ${format(point.took)}, spent ${format(point.spent)}.`
          : 'The last fortnight of trading.'}
      </p>
    </section>
  )
}

function FiguresTable({ data }: { data: DayPoint[] }) {
  return (
    <section className="panel">
      <h2>The figures</h2>
      <table className="ledger">
        <thead>
          <tr>
            <th>Date</th>
            <th className="num">Worth</th>
            <th className="num">Pace</th>
            <th className="num">Took</th>
            <th className="num">Spent</th>
          </tr>
        </thead>
        <tbody>
          {[...data].reverse().map((d) => (
            <tr key={d.day}>
              <td>{formatShortDate(d.day)}</td>
              <td className="num">{format(d.worth)}</td>
              <td className="num cost">{format(d.expected)}</td>
              <td className="num">{d.took ? format(d.took) : '—'}</td>
              <td className="num spent">{d.spent ? format(d.spent) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
