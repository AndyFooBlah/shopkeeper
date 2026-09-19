import { Rng } from '../sim/rng'
import { format, formatColloquial, type Minor } from '../sim/money'
import type { ItemDef } from '../sim/types'

/**
 * Scripted lines for over-the-counter trade.
 *
 * These are templates, never model output. Most customers are served without
 * the player saying anything, but the exchange should still be visible and
 * have a voice — the shop should feel busy rather than silently ticking a
 * ledger. Deterministic from a seed so replays read identically.
 */

const GREETINGS = [
  'Good day.',
  'Mornin’.',
  'Afternoon.',
  'Good day to you.',
  'Howdy.',
  'Evenin’.',
]

const ASKS = [
  '{qty} {item}, please.',
  'I’ll take {qty} {item}.',
  'Give me {qty} {item}, would you?',
  '{qty} {item} for me today.',
  'Have you {qty} {item}?',
]

const THANKS = [
  'Much obliged.',
  'Thank you kindly.',
  'That’ll do nicely.',
  'Thank you.',
  'Good day to you.',
]

const NOT_STOCKED = [
  'No {item}? Ah well. Another time.',
  'None today? Never mind.',
  'I’ll try again Thursday, then.',
  'Pity. Good day.',
]

const TOO_DEAR = [
  'At that price? I’ll leave it, thank you.',
  'That’s dear. I’ll manage without.',
  'Hm. Not at that price.',
  'I’ll take my custom elsewhere, I think.',
]

const PART_BASKET = [
  'I’ll take {qty} {item}, then, at that price.',
  'Just {qty} {item} today.',
  'Only {qty} {item}, I think.',
]

export interface ExchangeLine {
  who: 'customer' | 'shopkeeper'
  text: string
}

/** Units that read the same in the plural. */
const INVARIANT_UNITS = new Set(['lb', 'oz', 'dozen', 'sq ft', 'each'])

function unitPlural(unit: string, qty: number): string {
  if (qty === 1 || INVARIANT_UNITS.has(unit)) return unit
  return `${unit}s`
}

/**
 * How a customer asks for a quantity of something.
 *
 * Goods sold by the piece pluralise ("two apple pies"); goods sold by weight
 * or length do not, and take their unit instead ("two pounds of coffee").
 * Without this, mass nouns come out as "dried beanss" and "milled flours".
 */
export function describeQty(item: ItemDef, qty: number): string {
  if (item.unit === 'each') {
    const noun = qty === 1 ? item.name : (item.plural ?? `${item.name}s`)
    return `${qty} ${noun}`
  }
  return `${qty} ${unitPlural(item.unit, qty)} of ${item.name}`
}

/** The bare noun, for "have you any ___?". */
export function bareNoun(item: ItemDef): string {
  if (item.unit !== 'each') return item.name
  return item.plural ?? `${item.name}s`
}

function fill(template: string, qty: number, item: ItemDef): string {
  return template
    .replace('{qty} {item}', describeQty(item, qty))
    .replace('{qty}', String(qty))
    .replace('{item}', bareNoun(item))
}

/**
 * The little exchange that accompanies a wordless sale.
 *
 * "Good day. Two apple pies, please." / "That's fifty cents, thank you."
 */
export function passiveSale(
  seed: number,
  customerName: string,
  item: ItemDef,
  askedFor: number,
  sold: number,
  unitPrice: Minor,
): ExchangeLine[] {
  const rng = new Rng(seed)
  const total = unitPrice * sold
  const lines: ExchangeLine[] = [
    { who: 'customer', text: `${rng.pick(GREETINGS)} ${fill(rng.pick(ASKS), askedFor, item)}` },
  ]
  if (sold < askedFor) {
    lines.push({ who: 'shopkeeper', text: `I’ve only ${describeQty(item, sold)} left, I’m afraid.` })
    lines.push({ who: 'customer', text: fill(rng.pick(PART_BASKET), sold, item) })
  }
  lines.push({
    who: 'shopkeeper',
    text: `That’s ${formatColloquial(total)}, please.`,
  })
  lines.push({ who: 'customer', text: rng.pick(THANKS) })
  return lines.map((l) => ({ ...l, text: l.text.replace('{name}', customerName) }))
}

export function passiveMiss(
  seed: number,
  item: ItemDef,
  reason: 'not_stocked' | 'too_dear' | 'cannot_afford',
  unitPrice?: Minor,
): ExchangeLine[] {
  const rng = new Rng(seed)
  if (reason === 'not_stocked') {
    return [
      { who: 'customer', text: `Have you any ${bareNoun(item)}?` },
      { who: 'shopkeeper', text: 'Not today, I’m afraid.' },
      { who: 'customer', text: fill(rng.pick(NOT_STOCKED), 1, item) },
    ]
  }
  if (reason === 'cannot_afford') {
    return [
      { who: 'customer', text: `How much for the ${item.name}?` },
      { who: 'shopkeeper', text: `${unitPrice === undefined ? '' : format(unitPrice) + ' '}each.` },
      { who: 'customer', text: 'That’s beyond me this week. Good day.' },
    ]
  }
  return [
    { who: 'customer', text: `What are you asking for the ${bareNoun(item)}?` },
    { who: 'shopkeeper', text: `${unitPrice === undefined ? '' : format(unitPrice) + ' '}each.` },
    { who: 'customer', text: rng.pick(TOO_DEAR) },
  ]
}
