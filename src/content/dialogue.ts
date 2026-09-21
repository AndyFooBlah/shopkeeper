import { Rng } from '../sim/rng'
import { format, formatColloquial, type Minor } from '../sim/money'
import type { ItemDef } from '../sim/types'
import { bareNoun, describeQty } from '../sim/naming'

export { bareNoun, describeQty }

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

const NO_PRICE = [
  'There\u2019s no price on these. I\u2019ll come back when you\u2019ve settled on one.',
  'What are you asking? Nothing chalked up. I\u2019ll leave it.',
  'No price on the board? Then I don\u2019t know what I\u2019m paying.',
]

const ALL_PROMISED = [
  'All spoken for? Ah well. Another time.',
  'Put by for somebody else, are they? Fair enough.',
  'Somebody got in ahead of me, then.',
]

export function passiveMiss(
  seed: number,
  item: ItemDef,
  reason: 'not_stocked' | 'not_priced' | 'all_spoken_for' | 'too_dear' | 'cannot_afford',
  unitPrice?: Minor,
): ExchangeLine[] {
  const rng = new Rng(seed)

  if (reason === 'not_priced') {
    // The goods are RIGHT THERE. Saying "not today" here is a lie that makes
    // the shop look broken to a player staring at a full shelf.
    return [
      { who: 'customer', text: `How much are the ${bareNoun(item)}?` },
      { who: 'shopkeeper', text: '\u2026' },
      { who: 'customer', text: rng.pick(NO_PRICE) },
    ]
  }

  if (reason === 'all_spoken_for') {
    return [
      { who: 'customer', text: `Have you any ${bareNoun(item)}?` },
      { who: 'shopkeeper', text: 'Only what\u2019s promised to somebody else, I\u2019m afraid.' },
      { who: 'customer', text: rng.pick(ALL_PROMISED) },
    ]
  }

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
