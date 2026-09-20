import { describe, expect, it } from 'vitest'

/**
 * The quantity field in another shop's catalogue.
 *
 * A field that shows a 0 you cannot delete is baffling: typing 1 beside it
 * gives 10, and a child has bought ten of something by accident. Found in
 * playtesting. These pin the two rules that fix it — blank means none, and a
 * typed digit replaces rather than joins.
 */

/** What the field renders for a given quantity. */
const shown = (qty: number) => (qty === 0 ? '' : String(qty))

/** What the field accepts, as it is typed. */
const accept = (raw: string, max = 999) => {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 3)
  return digits === '' ? 0 : Math.min(max, Number(digits))
}

describe('the quantity field', () => {
  it('shows nothing rather than a zero', () => {
    expect(shown(0)).toBe('')
    expect(shown(1)).toBe('1')
    expect(shown(30)).toBe('30')
  })

  it('reads a typed number as itself, not appended to a zero', () => {
    // The field was empty, the child types 1. They get one, not ten.
    expect(accept('1')).toBe(1)
    expect(accept('30')).toBe(30)
  })

  it('treats an emptied field as none', () => {
    expect(accept('')).toBe(0)
  })

  it('ignores anything that is not a digit', () => {
    expect(accept('1a2')).toBe(12)
    expect(accept('abc')).toBe(0)
    expect(accept('-5')).toBe(5)
    expect(accept('1.5')).toBe(15)
  })

  it('cannot be made to order an absurd amount', () => {
    expect(accept('99999')).toBe(999)
    expect(accept('5', 1)).toBe(1) // equipment: one is the most you can want
  })

  it('round-trips: what it shows is what it accepts back', () => {
    for (const qty of [0, 1, 7, 30, 999]) {
      expect(accept(shown(qty))).toBe(qty)
    }
  })
})
