import type { LoggedEvent } from '../sim/events'
import type { World } from '../sim/types'
import { bareNoun, describeQty, passiveMiss, passiveSale, type ExchangeLine } from '../content/dialogue'
import { format } from '../sim/money'

export interface FeedItem {
  seq: number
  kind: 'sale' | 'miss' | 'note' | 'money'
  who?: string
  lines?: ExchangeLine[]
  text?: string
}

/**
 * Turn the day's events into something to read.
 *
 * Over-the-counter trade still gets a voice — "Good day. Two apple pies,
 * please." — so the shop feels busy rather than silently ticking a ledger,
 * but none of it asks anything of the player.
 */
export function buildFeed(events: readonly LoggedEvent[], world: World, day: number): FeedItem[] {
  const out: FeedItem[] = []
  const pending = new Map<string, { name: string; wants: string; qty: number }>()

  for (const le of events) {
    if (le.day !== day) continue
    const ev = le.event

    switch (ev.t) {
      case 'customer_arrived':
        pending.set(ev.customer, { name: ev.name, wants: ev.wants, qty: ev.qty })
        if (ev.unattended) {
          out.push({
            seq: le.seq,
            kind: 'note',
            text: `The bell rang while you were out. ${ev.name} looked in and went on.`,
          })
        }
        break

      case 'sale_made': {
        const p = pending.get(ev.customer)
        const item = world.items[ev.item]
        if (!item) break
        out.push({
          seq: le.seq,
          kind: 'sale',
          who: p?.name ?? 'A customer',
          lines: passiveSale(le.seq, p?.name ?? '', item, p?.qty ?? ev.qty, ev.qty, ev.unitPrice),
        })
        break
      }

      case 'sale_refused': {
        const p = pending.get(ev.customer)
        const item = world.items[ev.item]
        if (!item) break
        out.push({
          seq: le.seq,
          kind: 'miss',
          who: p?.name ?? 'A customer',
          lines: passiveMiss(
            le.seq,
            item,
            ev.reason === 'no_stock' ? 'not_stocked' : ev.reason,
            ev.quotedPrice,
          ),
        })
        break
      }

      case 'customer_left': {
        const p = pending.get(ev.customer)
        const item = p ? world.items[p.wants] : undefined
        if (!item) break
        if (ev.reason === 'sent_away' || ev.reason === 'changed_mind') break
        out.push({
          seq: le.seq,
          kind: ev.reason === 'not_priced' ? 'note' : 'miss',
          who: p?.name ?? 'A customer',
          lines: passiveMiss(le.seq, item, ev.reason),
          ...(ev.reason === 'not_priced'
            ? { text: `You had ${bareNoun(item)} to sell and no price chalked up.` }
            : {}),
        })
        break
      }

      case 'produced':
        out.push({
          seq: le.seq,
          kind: 'note',
          text: (() => {
            const it = world.items[ev.item]
            return `Made ${it ? describeQty(it, ev.qty) : `${ev.qty} ${ev.item}`}.`
          })(),
        })
        break

      case 'supplies_bought':
        out.push({
          seq: le.seq,
          kind: 'money',
          text: `Bought supplies from ${world.suppliers[ev.supplier]?.name ?? ev.supplier} — ${format(ev.total)}.`,
        })
        break

      case 'equipment_bought':
        out.push({
          seq: le.seq,
          kind: 'money',
          text: `Bought ${world.items[ev.item]?.name ?? ev.item} for ${format(ev.price)}.`,
        })
        break

      case 'equipment_sold':
        out.push({
          seq: le.seq,
          kind: 'money',
          text: ev.forced
            ? `The landlord took your ${world.items[ev.item]?.name ?? ev.item} and sold it for ${format(ev.price)}.`
            : `Sold back your ${world.items[ev.item]?.name ?? ev.item} for ${format(ev.price)}.`,
        })
        break

      case 'book_read':
        out.push({
          seq: le.seq,
          kind: 'note',
          text: `Read "${world.books[ev.book]?.title ?? ev.book}" at the library.`,
        })
        break

      case 'living_bought':
        out.push({
          seq: le.seq,
          kind: 'money',
          text: `Your own keep \u2014 ${format(ev.total)}. ${ev.note}`,
        })
        break

      case 'rent_paid':
        out.push({ seq: le.seq, kind: 'money', text: `Paid the rent — ${format(ev.amount)}.` })
        break

      case 'spoiled':
        out.push({
          seq: le.seq,
          kind: 'note',
          text: `Spoiled: ${ev.lines
            .map((l) => {
              const it = world.items[l.item]
              return it ? describeQty(it, l.qty) : `${l.qty} ${l.item}`
            })
            .join(', ')}.`,
        })
        break
    }
  }
  return out.reverse()
}
