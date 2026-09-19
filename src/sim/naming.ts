import type { ItemDef } from './types'

/**
 * How goods are named in prose, in one place.
 *
 * This lived in the dialogue layer and the ledger had its own copy, so fixing
 * "dried beanss" in the customer's mouth left it intact in the accounts. Both
 * now come through here.
 */

/** Units that read the same in the plural. */
const INVARIANT_UNITS = new Set(['lb', 'oz', 'dozen', 'sq ft', 'each'])

function unitPlural(unit: string, qty: number): string {
  if (qty === 1 || INVARIANT_UNITS.has(unit)) return unit
  return `${unit}s`
}

/**
 * A quantity of something, as a person would say it.
 *
 * Goods sold by the piece pluralise ("two apple pies"); goods sold by weight
 * or length do not, and take their unit instead ("two pounds of coffee").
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
