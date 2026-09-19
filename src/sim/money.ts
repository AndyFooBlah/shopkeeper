/**
 * Money as integer minor units, with the currency itself as data.
 *
 * Setting-neutral by design: the roadmap runs from 1880s California through
 * 1600s London and Edo Japan to a 2050s Moon colony (docs/design.md 6.3, 17),
 * so nothing in the engine may assume decimal dollars.
 */

/** An amount in the currency's smallest unit. Always an integer. */
export type Minor = number

export interface Currency {
  id: string
  /** e.g. "dollar" */
  majorName: string
  /** e.g. "cent" */
  minorName: string
  /** e.g. 100 */
  minorPerMajor: number
  /** Prefix for major amounts, e.g. "$" */
  majorSymbol: string
  /** Suffix for sub-major amounts, e.g. "c" */
  minorSuffix: string
  /**
   * Period slang for particular amounts. California ran on gold coin well
   * after the Civil War and prices were commonly quoted in "bits".
   */
  colloquial?: { minor: Minor; name: string }[]
}

export const USD_1880: Currency = {
  id: 'usd-1880',
  majorName: 'dollar',
  minorName: 'cent',
  minorPerMajor: 100,
  majorSymbol: '$',
  minorSuffix: 'c',
  colloquial: [
    { minor: 12, name: 'a bit' },
    { minor: 25, name: 'two bits' },
    { minor: 50, name: 'four bits' },
    { minor: 75, name: 'six bits' },
  ],
}

export function major(c: Currency, amount: number): Minor {
  return Math.round(amount * c.minorPerMajor)
}

/** "$1.25" above a major unit, "11c" below it. */
export function format(amount: Minor, c: Currency = USD_1880): string {
  const neg = amount < 0
  const v = Math.abs(Math.round(amount))
  let out: string
  if (v >= c.minorPerMajor) {
    const maj = Math.floor(v / c.minorPerMajor)
    const min = v % c.minorPerMajor
    const width = String(c.minorPerMajor - 1).length
    out = `${c.majorSymbol}${maj}.${String(min).padStart(width, '0')}`
  } else {
    out = `${v}${c.minorSuffix}`
  }
  return neg ? `-${out}` : out
}

/** Period slang if this amount has a name, otherwise plain formatting. */
export function formatColloquial(amount: Minor, c: Currency = USD_1880): string {
  const hit = c.colloquial?.find((d) => d.minor === amount)
  return hit ? hit.name : format(amount, c)
}

/**
 * Apply a rate (0..1) to an amount, rounding to whole minor units.
 * Used for resale rates and price bands; centralised so rounding is uniform.
 */
export function rate(amount: Minor, r: number): Minor {
  return Math.round(amount * r)
}

/** Parse a player-typed price. Accepts "25", "25c", "$1.25", "1.25", ".50". */
export function parsePrice(input: string, c: Currency = USD_1880): Minor | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '')
  if (!s) return null
  const sym = c.majorSymbol.toLowerCase()
  const suf = c.minorSuffix.toLowerCase()

  // "$1.25" / "1.25" / ".50" -> major units with a fractional part
  const withSymbol = s.startsWith(sym)
  const body = withSymbol ? s.slice(sym.length) : s
  const hasMinorSuffix = body.endsWith(suf)
  const num = hasMinorSuffix ? body.slice(0, -suf.length) : body
  if (!/^\d*\.?\d+$/.test(num)) return null

  if (hasMinorSuffix && !withSymbol) return Math.round(Number(num))
  if (num.includes('.') || withSymbol) return major(c, Number(num))
  // A bare integer with no symbol is minor units: "25" means 25c.
  return Math.round(Number(num))
}
