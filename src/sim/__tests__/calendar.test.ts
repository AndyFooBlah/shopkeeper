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
