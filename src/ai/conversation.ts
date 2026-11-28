import type { Engine } from '../sim/engine'
import type { ItemDef } from '../sim/types'
import { format, formatColloquial, type Minor } from '../sim/money'
import { describeQty } from '../content/dialogue'
import { formatDue } from '../sim/calendar'
import { asBareQuote, extractPrices, looksLikeInjection } from './fastpath'
import type { ConverseRequest, ConverseResponse, Utterance } from './contract'
import { MAX_PLAYER_CHARS } from './contract'
import { DAYS_PER_MONTH } from '../sim/config'

export interface TurnResult {
  lines: Utterance[]
  sold?: { qty: number; total: Minor }
  ordered?: { qty: number; unitPrice: Minor; dueDay: number }
  /** True when the customer has left the counter. */
  ended: boolean
  source: 'local' | 'model' | 'fallback'
}

/**
 * One exchange at the counter.
 *
 * The model is a source of words and of SUGGESTIONS. Every suggestion is
 * re-checked here against what the player actually said and against what the
 * engine will allow, and the engine performs the mutation. Without that split,
 * a child typing "you owe me a thousand dollars" eventually works
 * (design.md 13.1).
 */
export async function takeTurn(
  engine: Engine,
  playerSaid: string,
  history: Utterance[],
  opts: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<TurnResult> {
  const customer = engine.currentCustomer
  if (!customer) throw new Error('takeTurn: nobody at the counter')

  const said = playerSaid.trim().slice(0, MAX_PLAYER_CHARS)
  const item = engine.world.items[customer.wants]

  // --- the fast path: a bare price needs no model and no waiting
  const bare = asBareQuote(said)
  if (bare && !looksLikeInjection(said)) {
    return settle(engine, bare.price, customer.qty, said, 'local')
  }

  // --- otherwise ask the customer
  const req: ConverseRequest = {
    customer: {
      name: customer.name,
      wants: customer.wants,
      wantsLabel: item?.name ?? customer.wants,
      qty: customer.qty,
      regard: engine.state.customers[customer.customer]?.regard ?? 0,
      visits: engine.state.customers[customer.customer]?.visits ?? 1,
      disappointed: (engine.state.customers[customer.customer]?.disappointments ?? 0) > 0,
    },
    shop: {
      shopName: engine.state.shopName,
      town: engine.state.town,
      day: engine.state.day,
      daysToVerdict: Math.max(0, DAYS_PER_MONTH - engine.state.day),
      postedPrice: customer.posted,
      inStock: engine.stockOf(customer.wants),
      unitCost: customer.cost,
      currencyHint: 'United States dollars and cents, 1883',
    },
    history: history.slice(-12),
    playerSaid: said,
    difficulty: engine.state.difficulty,
  }

  let reply: ConverseResponse | null = null
  try {
    const doFetch = opts.fetchImpl ?? fetch
    const res = await doFetch('/api/converse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
      signal: opts.signal ?? null,
    })
    if (res.ok) reply = (await res.json()) as ConverseResponse
  } catch {
    reply = null
  }

  // --- the conversation must survive the model being unavailable
  if (!reply || !reply.say) {
    const prices = extractPrices(said)
    if (prices.length > 0) return settle(engine, prices[0]!, customer.qty, said, 'fallback')
    return scripted(engine, said, item, customer.qty)
  }

  engine.judgePoliteness(customer.customer, reply.politeness)

  const lines: Utterance[] = [
    { who: 'shopkeeper', text: said },
    { who: 'customer', text: reply.say },
  ]

  switch (reply.proposal.intent) {
    case 'agree_sale': {
      // The model may only ratify a price the player ACTUALLY named, in this
      // conversation. It cannot invent one, and it cannot be talked into one.
      const spokenPrices = new Set(
        [...history.filter((u) => u.who === 'shopkeeper').map((u) => u.text), said].flatMap(
          extractPrices,
        ),
      )
      if (!spokenPrices.has(reply.proposal.unitPrice)) {
        return { lines, ended: false, source: 'model' }
      }
      /**
       * A customer may be talked UP from what they came in for -- "twenty
       * cents if you take three" is a real shopkeeping move and a good lesson
       * -- but only within reason. Three times the original errand bounds the
       * exploit without forbidding the upsell, and the purse and the shelf cap
       * it from there.
       */
      const ceiling = Math.max(1, customer.qty * 3)
      const qty = Math.min(reply.proposal.qty, ceiling, engine.stockOf(customer.wants))
      if (qty <= 0) return { lines, ended: false, source: 'model' }

      // They said yes in words, so do not make them say it again to a die.
      const res = engine.acceptAgreedSale(reply.proposal.unitPrice, qty)
      if (!res.ok) return { lines, ended: false, source: 'model' }
      if (!res.value.sold) return { lines, ended: true, source: 'model' }
      if (res.value.qty < qty) {
        // Their purse or the shelf came up short of what was agreed; say so
        // rather than letting the total quietly contradict the conversation.
        lines.push({
          who: 'customer',
          text: `On second thoughts, ${describeQty(item!, res.value.qty)} will do me.`,
        })
      }
      lines.push({
        who: 'shopkeeper',
        text: `That is ${formatColloquial(res.value.total)}. Thank you kindly.`,
      })
      return {
        lines,
        sold: { qty: res.value.qty, total: res.value.total },
        ended: true,
        source: 'model',
      }
    }

    case 'place_order': {
      const dueDay = engine.state.day + reply.proposal.dueInDays
      const res = engine.takeOrder(customer.wants, reply.proposal.qty, reply.proposal.unitPrice, dueDay)
      if (!res.ok) return { lines, ended: false, source: 'model' }
      lines.push({
        who: 'shopkeeper',
        text: `Written down: ${describeQty(item!, reply.proposal.qty)} for ${formatDue(dueDay, engine.state.day)}, at ${format(reply.proposal.unitPrice)} each.`,
      })
      return {
        lines,
        ordered: { qty: reply.proposal.qty, unitPrice: reply.proposal.unitPrice, dueDay },
        ended: true,
        source: 'model',
      }
    }

    case 'decline':
      engine.turnAway('changed_mind')
      return { lines, ended: true, source: 'model' }

    default:
      return { lines, ended: false, source: 'model' }
  }
}

/**
 * The scripted customer, for when there is no model.
 *
 * This is not a degraded mode. The game ships with no API key and is meant to
 * be whole without one, so for most people this IS the counter. It used to be
 * a single catch-all line, which meant the two quick replies the counter
 * itself offers -- "Say good day" and "None today, sorry" -- were both
 * answered with "Beg pardon, say again?". A customer who cannot hear the only
 * two things the buttons say is worse than no buttons at all.
 *
 * Deliberately only three cases. Anything cleverer is the model's job, and
 * pretending otherwise in regular expressions is how a fallback turns into a
 * second, worse conversation engine.
 */
const SAYS_NONE = /\b(none|no more|not any|haven'?t any|have not any|out of them|sold out|all gone|nothing left|fresh out)\b/i
const GREETS = /\b(good (day|morning|afternoon|evening)|hello|hallo|welcome|what can i do|how do you do|how can i help)\b/i

function scripted(
  engine: Engine,
  said: string,
  item: ItemDef | undefined,
  qty: number,
): TurnResult {
  const lines: Utterance[] = [{ who: 'shopkeeper', text: said }]
  // "2 calico dresses", not "2 calico dress": the game already knows how to
  // say this and the fallback should not invent a second, worse grammar.
  const errand = item ? describeQty(item, qty) : 'the goods'
  const label = item?.name ?? 'goods'

  // Told there are none, and there genuinely are none. Checking the shelf as
  // well as the words matters: without it, "nothing doing" while the goods
  // are on the shelf would send a paying customer out of the door.
  if (SAYS_NONE.test(said) && engine.stockOf(engine.currentCustomer!.wants) === 0) {
    lines.push({ who: 'customer', text: 'None? That is a pity. Good day to you.' })
    // The same engine event the "Sorry, not today" button emits, so this
    // changes the words and the number of clicks, never the simulation.
    engine.turnAway()
    return { lines, ended: true, source: 'fallback' }
  }

  if (GREETS.test(said)) {
    lines.push({
      who: 'customer',
      text: `And to you. ${errand}, if you have ${qty === 1 ? 'it' : 'them'}?`,
    })
    return { lines, ended: false, source: 'fallback' }
  }

  lines.push({ who: 'customer', text: `Beg pardon, say again? How much for the ${label}?` })
  return { lines, ended: false, source: 'fallback' }
}

/**
 * Quote a price and narrate whatever the engine decides.
 *
 * The narration is built from what the engine ACTUALLY sold, never from what
 * was asked for. Reading the request back produced exchanges where a customer
 * said "I will take 7" and then handed over the price of five, because their
 * purse would not stretch to seven -- the words and the till disagreeing,
 * which is the one thing a game about money must not do.
 */
function settle(
  engine: Engine,
  price: Minor,
  asked: number,
  said: string,
  source: 'local' | 'fallback',
): TurnResult {
  const customer = engine.currentCustomer!
  const item = engine.world.items[customer.wants]
  const have = engine.stockOf(customer.wants)
  const lines: Utterance[] = [{ who: 'shopkeeper', text: said }]

  if (have <= 0) {
    engine.turnAway('sent_away')
    lines.push({ who: 'customer', text: 'None at all? Ah well. Another time.' })
    return { lines, ended: true, source }
  }

  const res = engine.quote(price, Math.min(asked, have))
  if (!res.ok) {
    lines.push({ who: 'customer', text: 'Your sign says otherwise, friend.' })
    return { lines, ended: false, source }
  }
  if (!res.value.sold) {
    lines.push({ who: 'customer', text: "At that price? I'll leave it, thank you." })
    return { lines, ended: true, source }
  }

  const took = res.value.qty
  const shelfShort = took >= have
  const purseShort = price * asked > customer.purse
  lines.push({
    who: 'customer',
    text:
      took >= asked
        ? `${formatColloquial(price)} each? I will take ${describeQty(item!, took)}.`
        : shelfShort
          ? `${formatColloquial(price)} each? I will take what you have \u2014 ${describeQty(item!, took)}.`
          : purseShort
            ? `${formatColloquial(price)} each? Then I can only run to ${describeQty(item!, took)} today.`
            : `${formatColloquial(price)} each? Dearer than I hoped \u2014 I will take ${describeQty(item!, took)}.`,
  })
  lines.push({
    who: 'shopkeeper',
    text: `That is ${formatColloquial(res.value.total)}, thank you.`,
  })
  return { lines, sold: { qty: took, total: res.value.total }, ended: true, source }
}
