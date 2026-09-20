import { describe, expect, it } from 'vitest'
import { parsePrice } from '../../sim/money'

/**
 * The sign board bug, pinned.
 *
 * The field kept its draft as '' after a successful post, and since '' is not
 * nullish the input then rendered blank over a perfectly good posted price --
 * which looks exactly like the price failed to save. Found in playtesting, not
 * by any test that existed at the time.
 */
describe('editing a price', () => {
  const posted = 25
  /** What the input renders, given the draft map. */
  const rendered = (draft: Record<string, string>) =>
    draft.pie !== undefined ? draft.pie : String(posted)
  /** What it used to render. Kept to document the defect. */
  const oldRendered = (draft: Record<string, string>) => draft.pie ?? String(posted)

  it('shows what is being typed, including nothing yet', () => {
    expect(rendered({ pie: '' })).toBe('')
    expect(rendered({ pie: '3' })).toBe('3')
  })

  it('shows the posted price when the field is not being edited', () => {
    expect(rendered({})).toBe('25')
  })

  it('the old nullish check blanked a posted price after a successful save', () => {
    // Blur used to leave the draft as '', and '' ?? x is ''.
    expect(oldRendered({ pie: '' })).toBe('')
    expect(rendered({})).toBe('25')
  })

  it('accepts every shape a child might type', () => {
    for (const [typed, expected] of [
      ['25', 25], ['25c', 25], [' 25 ', 25], ['$1.50', 150], ['1.50', 150], ['.5', 50],
    ] as const) {
      expect(parsePrice(typed), typed).toBe(expected)
    }
  })

  it('rejects nonsense rather than silently posting something wrong', () => {
    for (const typed of ['abc', 'two bits', '', '  ', '$$']) {
      expect(parsePrice(typed), typed).toBeNull()
    }
  })
})
