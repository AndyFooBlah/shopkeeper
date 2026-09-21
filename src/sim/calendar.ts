import { isRentDay } from './config'

/**
 * Trading days on a real calendar.
 *
 * The game counts trading days; people count dates. The shop opens on
 * **Monday 3 September 1883** and trades Monday to Friday, so twenty trading
 * days is exactly four weeks. That is not an arbitrary start: it makes the
 * second rent day land on Monday 1 October, a genuine first of the month.
 *
 * (Later rent days drift off the 1st, because real months are not all four
 * weeks long. The calendar marks them in red wherever they fall and the
 * relative's letter says "every four weeks" rather than "on the first".)
 */
export const FIRST_TRADING_DAY = new Date(Date.UTC(1883, 8, 3)) // 1883-09-03, a Monday
export const TRADING_DAYS_PER_WEEK = 5

/** The real date of a trading day. Day numbers are 1-based. */
export function dateOfDay(day: number): Date {
  const k = Math.max(0, day - 1)
  const weeks = Math.floor(k / TRADING_DAYS_PER_WEEK)
  const rem = k % TRADING_DAYS_PER_WEEK
  const d = new Date(FIRST_TRADING_DAY)
  d.setUTCDate(d.getUTCDate() + weeks * 7 + rem)
  return d
}

/** The trading day on a date, or null if the shop is shut that day. */
export function dayOfDate(date: Date): number | null {
  const ms = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - FIRST_TRADING_DAY.getTime()
  const elapsed = Math.round(ms / 86_400_000)
  if (elapsed < 0) return null
  const weekday = date.getUTCDay() // 0 Sunday .. 6 Saturday
  if (weekday === 0 || weekday === 6) return null
  const weeks = Math.floor(elapsed / 7)
  return weeks * TRADING_DAYS_PER_WEEK + (weekday - 1) + 1
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function formatDate(day: number): string {
  const d = dateOfDay(day)
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export function formatShortDate(day: number): string {
  const d = dateOfDay(day)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]?.slice(0, 3)}`
}

export interface CalendarCell {
  /** Day of the month, or null for padding before the 1st. */
  date: number | null
  /** The trading day, if the shop is open that date. */
  tradingDay: number | null
  past: boolean
  today: boolean
  rentDue: boolean
  closed: boolean
}

export interface CalendarMonth {
  label: string
  year: number
  monthIndex: number
  /** Seven columns, Sunday first, as a wall calendar is ruled. */
  cells: CalendarCell[]
}

/** The wall calendar for the month containing `forDay`. */
export function monthGrid(forDay: number, offsetMonths = 0): CalendarMonth {
  const anchor = dateOfDay(Math.max(1, forDay))
  const year = anchor.getUTCFullYear()
  const monthIndex = anchor.getUTCMonth() + offsetMonths
  const first = new Date(Date.UTC(year, monthIndex, 1))
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()

  const cells: CalendarCell[] = []
  for (let i = 0; i < first.getUTCDay(); i++) {
    cells.push({ date: null, tradingDay: null, past: false, today: false, rentDue: false, closed: true })
  }
  for (let date = 1; date <= daysInMonth; date++) {
    const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), date))
    const tradingDay = dayOfDate(d)
    cells.push({
      date,
      tradingDay,
      past: tradingDay !== null && tradingDay < forDay,
      today: tradingDay === forDay,
      rentDue: tradingDay !== null && isRentDay(tradingDay),
      closed: tradingDay === null,
    })
  }
  return {
    label: `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`,
    year: first.getUTCFullYear(),
    monthIndex: first.getUTCMonth(),
    cells,
  }
}

/** "3rd", "21st" — how a date is spoken. */
export function ordinal(n: number): string {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

/** "Saturday" */
export function weekdayOf(day: number): string {
  return DAY_NAMES[dateOfDay(day).getUTCDay()]!
}

/** "Saturday the 8th" — how a shopkeeper names a day to a customer. */
export function formatDayRef(day: number): string {
  const d = dateOfDay(day)
  return `${DAY_NAMES[d.getUTCDay()]} the ${ordinal(d.getUTCDate())}`
}

/** "3 Sep 1883" */
export function formatDateShort(day: number): string {
  const d = dateOfDay(day)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]?.slice(0, 3)} ${d.getUTCFullYear()}`
}

/**
 * A due date as it would actually be said.
 *
 * "Day 9" is a number out of a spreadsheet; the calendar on the wall says
 * Tuesday the 11th, and the two must agree or a child is asked to hold a
 * conversion in their head.
 */
export function formatDue(day: number, today: number): string {
  if (day === today) return 'today'
  if (day === today + 1) return 'tomorrow'
  if (day === today - 1) return 'yesterday'
  return formatDayRef(day)
}
