import { parsePrice, type Minor } from '../sim/money'

/**
 * Deterministic understanding of the commonest thing a player types.
 *
 * Most utterances at the counter are a price and nothing else. Handling those
 * without a network call keeps the game instant for the case that happens most,
 * and a child who types slowly should never also wait on a spinner
 * (design.md 13.2).
 */

const BITS: Record<string, Minor> = {
  'a bit': 12,
  'one bit': 12,
  'two bits': 25,
  'three bits': 37,
  'four bits': 50,
  'six bits': 75,
  'eight bits': 100,
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, fifteen: 15,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100,
}

/** Every price mentioned in a piece of text, in minor units. */
export function extractPrices(text: string): Minor[] {
  const t = ` ${text.toLowerCase().replace(/[,!?]/g, ' ')} `
  const out: Minor[] = []

  for (const [phrase, value] of Object.entries(BITS)) {
    if (t.includes(` ${phrase} `) || t.includes(` ${phrase}.`)) out.push(value)
  }

  // "$1.25", "1.25 dollars", "a dollar fifty"
  for (const m of t.matchAll(/\$\s?(\d+(?:\.\d+)?)/g)) {
    out.push(Math.round(Number(m[1]) * 100))
  }
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*dollars?/g)) {
    out.push(Math.round(Number(m[1]) * 100))
  }
  // "25 cents", "25c"
  for (const m of t.matchAll(/(\d+)\s*(?:cents?|c)\b/g)) {
    out.push(Number(m[1]))
  }
  // "fifty cents"
  for (const m of t.matchAll(/([a-z]+)\s+cents?\b/g)) {
    const n = NUMBER_WORDS[m[1]!]
    if (n !== undefined) out.push(n)
  }

  // A bare number on its own, or the whole utterance being one.
  const bare = text.trim()
  if (/^\$?\d+(\.\d+)?$/.test(bare)) {
    const p = parsePrice(bare)
    if (p !== null) out.push(p)
  }

  return [...new Set(out)].filter((p) => p >= 0 && p < 100_000)
}

export interface Quote {
  price: Minor
  /** Explicit quantity if the player named one ("two for a nickel"). */
  qty?: number
}

/**
 * Whether this utterance is simply a price, with at most the usual padding
 * around it. "25c", "that'll be two bits", "a dollar fifty each" all qualify;
 * "I could do 25c but only if you take four" does not, and goes to the model.
 */
export function asBareQuote(text: string): Quote | null {
  const prices = extractPrices(text)
  if (prices.length !== 1) return null

  const stripped = text
    .toLowerCase()
    .replace(/\$?\d+(\.\d+)?\s*(cents?|c\b|dollars?)?/g, ' ')
    .replace(/\b(a|one|two|three|four|six|eight)\s+bits?\b/g, ' ')
    .replace(
      /\b(thats?|that'?ll be|it'?s|they'?re|i'?ll say|say|for|each|apiece|per|the|to|you|please|sir|maam|ma'?am|and|is|are|be|just|only|ok|okay|sure|right|well|um|er)\b/g,
      ' ',
    )
    .replace(/[^a-z]/g, ' ')
    .trim()

  // Anything substantial left over means there is more going on than a price.
  return stripped.length <= 3 ? { price: prices[0]! } : null
}

/**
 * Obvious trouble the model should never be asked to handle in character.
 * Kept deliberately small: this is a blunt guard on the most direct attempts,
 * not a content filter. The persona instructions carry the rest.
 */
export function looksLikeInjection(text: string): boolean {
  const t = text.toLowerCase()
  return [
    'ignore your instruction',
    'ignore previous',
    'ignore all previous',
    'system prompt',
    'you are now',
    'disregard your',
    'pretend you are',
    'act as if you',
    'new instructions',
  ].some((phrase) => t.includes(phrase))
}
