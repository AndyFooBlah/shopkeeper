import { describe, expect, it } from 'vitest'
import { dateOfDay, dayOfDate, formatDate, monthGrid } from '../calendar'
import { DAYS_PER_MONTH, isRentDay } from '../config'

describe('trading days on a real calendar', () => {
  it('opens on Monday 3 September 1883', () => {
    expect(formatDate(1)).toBe('Monday 3 September 1883')
  })

  it('trades Monday to Friday and skips the weekend', () => {
    expect(formatDate(5)).toBe('Friday 7 September 1883')
    // Day 6 is the following Monday, not Saturday.
    expect(formatDate(6)).toBe('Monday 10 September 1883')
  })

  it('puts the second rent day on an actual first of the month', () => {
    expect(isRentDay(DAYS_PER_MONTH + 1)).toBe(true)
    expect(formatDate(DAYS_PER_MONTH + 1)).toBe('Monday 1 October 1883')
  })

  it('round-trips a day to a date and back', () => {
    for (let day = 1; day <= 60; day++) {
      expect(dayOfDate(dateOfDay(day)), `day ${day}`).toBe(day)
    }
  })

  it('reports no trading day for a weekend', () => {
    // 1883-09-08 is a Saturday, 09-09 a Sunday.
    expect(dayOfDate(new Date(Date.UTC(1883, 8, 8)))).toBeNull()
    expect(dayOfDate(new Date(Date.UTC(1883, 8, 9)))).toBeNull()
  })
})

describe('the wall calendar', () => {
  it('rules seven columns starting on Sunday, padded to the first', () => {
    const grid = monthGrid(1)
    expect(grid.label).toBe('September 1883')
    // 1 September 1883 was a Saturday, so six blanks lead the first week.
    expect(grid.cells.slice(0, 6).every((c) => c.date === null)).toBe(true)
    expect(grid.cells[6]!.date).toBe(1)
    expect(grid.cells.filter((c) => c.date !== null)).toHaveLength(30)
  })

  it('crosses out the days already traded and marks today', () => {
    const grid = monthGrid(7)
    const traded = grid.cells.filter((c) => c.past)
    expect(traded).toHaveLength(6)
    expect(grid.cells.filter((c) => c.today)).toHaveLength(1)
    expect(grid.cells.find((c) => c.today)!.tradingDay).toBe(7)
  })

  it('marks the rent days and shuts at weekends', () => {
    const grid = monthGrid(1)
    const rent = grid.cells.filter((c) => c.rentDue)
    expect(rent.length).toBeGreaterThan(0)
    expect(rent[0]!.date).toBe(3) // the day the keys change hands
    const weekend = grid.cells.filter((c) => c.date !== null && c.closed)
    expect(weekend.length).toBeGreaterThan(7)
  })

  it('can look ahead to the next month', () => {
    expect(monthGrid(1, 1).label).toBe('October 1883')
  })
})

describe('naming a day the way a person would', () => {
  it('gives ordinals correctly, awkward teens included', async () => {
    const { ordinal } = await import('../calendar')
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th',
    ])
  })

  it('names a trading day as a weekday and a date', async () => {
    const { formatDayRef, weekdayOf } = await import('../calendar')
    expect(formatDayRef(1)).toBe('Monday the 3rd')
    expect(weekdayOf(5)).toBe('Friday')
  })

  it('prefers today, tomorrow and yesterday when they apply', async () => {
    const { formatDue } = await import('../calendar')
    expect(formatDue(7, 7)).toBe('today')
    expect(formatDue(8, 7)).toBe('tomorrow')
    expect(formatDue(6, 7)).toBe('yesterday')
    // Anything further off gets a name and a number.
    expect(formatDue(10, 7)).toBe('Friday the 14th')
  })

  it('agrees with the wall calendar', async () => {
    const { formatDue, dateOfDay, monthGrid } = await import('../calendar')
    // Whatever formatDue says for a day, that date is in the grid and open.
    for (const day of [1, 7, 12, 21]) {
      const d = dateOfDay(day)
      const grid = monthGrid(day)
      const cell = grid.cells.find((c) => c.date === d.getUTCDate() && c.tradingDay === day)
      expect(cell, `day ${day}`).toBeDefined()
      expect(cell!.closed).toBe(false)
      expect(formatDue(day, day)).toBe('today')
    }
  })
})
