import type { Engine } from '../sim/engine'
import { format } from '../sim/money'
import { describeQty } from '../sim/naming'
import { netWorth } from '../sim/score'
import { expectedNetWorth } from '../sim/living'

/**
 * The day's diary entry.
 *
 * The fourth journal, and the only one the player may write in. The model
 * drafts it from what actually happened; the player may keep it, change it or
 * rewrite it entirely.
 *
 * It is not scored and drives nothing. It exists because a child who narrates
 * their own week of trading is consolidating the lesson, and because the
 * accumulated diary is the thing worth keeping at the end. It is also the
 * safest possible place for generated prose, since it only reports events the
 * engine already recorded (design.md 10).
 */

export interface DayFacts {
  day: number
  sales: number
  revenue: number
  cogs: number
  spent: number
  made: { item: string; qty: number }[]
  bought: string[]
  missed: number
  turnedAway: number
  ordersTaken: number
  ordersMissed: number
  learned: string[]
  boughtEquipment: string[]
  spoiled: string[]
  rentPaid: number
  keep: string | null
  cash: number
  worth: number
  pace: number
}

/** Everything that happened today, pulled straight from the log. */
export function gatherDay(engine: Engine, day: number): DayFacts {
  const w = engine.world
  const f: DayFacts = {
    day, sales: 0, revenue: 0, cogs: 0, spent: 0, made: [], bought: [],
    missed: 0, turnedAway: 0, ordersTaken: 0, ordersMissed: 0, learned: [],
    boughtEquipment: [], spoiled: [], rentPaid: 0, keep: null,
    cash: engine.state.cash,
    worth: netWorth(engine.state, w).total,
    pace: expectedNetWorth(day),
  }

  for (const { day: d, event: ev } of engine.events) {
    if (d !== day) continue
    switch (ev.t) {
      case 'sale_made':
        f.sales += 1
        f.revenue += ev.unitPrice * ev.qty
        f.cogs += ev.cogs
        break
      case 'produced': {
        const item = w.items[ev.item]
        f.made.push({ item: item?.name ?? ev.item, qty: ev.qty })
        break
      }
      case 'supplies_bought':
        f.spent += ev.total
        f.bought.push(w.suppliers[ev.supplier]?.name ?? ev.supplier)
        break
      case 'equipment_bought':
        f.spent += ev.price
        f.boughtEquipment.push(w.items[ev.item]?.name ?? ev.item)
        break
      case 'customer_arrived':
        if (ev.unattended) f.missed += 1
        break
      case 'customer_left':
        f.turnedAway += 1
        break
      case 'order_placed':
        f.ordersTaken += 1
        break
      case 'order_missed':
        f.ordersMissed += 1
        break
      case 'book_read':
        f.learned.push(w.books[ev.book]?.title ?? ev.book)
        break
      case 'spoiled':
        for (const l of ev.lines) {
          const item = w.items[l.item]
          f.spoiled.push(item ? describeQty(item, l.qty) : `${l.qty} ${l.item}`)
        }
        break
      case 'rent_paid':
        f.rentPaid = ev.amount
        break
      case 'living_bought':
        f.keep = ev.note
        break
    }
  }
  return f
}

/**
 * A plain account of the day, used as the model's brief and as the entry
 * itself when the model is unavailable. Never invents anything.
 */
export function factsToProse(f: DayFacts, shopName: string): string {
  const bits: string[] = []
  if (f.rentPaid > 0) bits.push(`Paid the rent, ${format(f.rentPaid)}.`)
  if (f.sales > 0) {
    bits.push(
      `${f.sales} sale${f.sales === 1 ? '' : 's'}, ${format(f.revenue)} in the drawer, of which ${format(f.revenue - f.cogs)} was mine to keep.`,
    )
  } else {
    bits.push('Not a single sale.')
  }
  if (f.made.length > 0) {
    bits.push(`Made ${f.made.map((m) => `${m.qty} ${m.item}`).join(', ')}.`)
  }
  if (f.bought.length > 0) bits.push(`Walked out to ${[...new Set(f.bought)].join(' and ')}.`)
  if (f.boughtEquipment.length > 0) bits.push(`Bought ${f.boughtEquipment.join(' and ')}.`)
  if (f.learned.length > 0) bits.push(`Read ${f.learned.join(' and ')} at the library.`)
  if (f.missed > 0) {
    // True whether they rang while the shopkeeper was out on a trip or
    // arrived after the shop had shut for the evening; the log does not
    // distinguish the two and "while I was out" was wrong for the second.
    bits.push(`${f.missed} came to the bell and found nobody at the counter.`)
  }
  if (f.turnedAway > 0) bits.push(`Turned ${f.turnedAway} away with nothing.`)
  if (f.ordersTaken > 0) bits.push(`Took ${f.ordersTaken} order${f.ordersTaken === 1 ? '' : 's'}.`)
  if (f.ordersMissed > 0) bits.push(`Let ${f.ordersMissed} order${f.ordersMissed === 1 ? '' : 's'} go unfilled, which I am not proud of.`)
  if (f.spoiled.length > 0) bits.push(`Threw out ${f.spoiled.join(', ')}.`)
  if (f.keep) bits.push(f.keep)
  bits.push(
    f.worth >= f.pace
      ? `${shopName} is worth ${format(f.worth)}, which is ahead of where it needs to be.`
      : `${shopName} is worth ${format(f.worth)}, and it needs to be ${format(f.pace)}.`,
  )
  return bits.join(' ')
}

/**
 * Ask the model for a diary entry in the player's voice.
 *
 * Falls back to the plain account, which is a perfectly good diary entry and
 * is always truthful. The diary must never block the end of a day.
 */
export async function draftDiary(
  engine: Engine,
  day: number,
  opts: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<{ text: string; source: 'model' | 'facts' }> {
  const facts = gatherDay(engine, day)
  const plain = factsToProse(facts, engine.state.shopName)

  try {
    const doFetch = opts.fetchImpl ?? fetch
    const res = await doFetch('/api/diary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        playerName: engine.state.playerName,
        shopName: engine.state.shopName,
        town: engine.state.town,
        day,
        facts: plain,
      }),
      signal: opts.signal ?? null,
    })
    if (res.ok) {
      const body = (await res.json()) as { text?: string }
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (text.length > 10) return { text: text.slice(0, 700), source: 'model' }
    }
  } catch {
    /* the plain account will do */
  }
  return { text: plain, source: 'facts' }
}
