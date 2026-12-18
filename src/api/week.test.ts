import { describe, it, expect } from 'vitest'
import { weekStartIso, nextWeekResetIso, defaultWeekBoundary } from './week'

describe('week boundary math (T-034)', () => {
  it('defaults to Monday 00:00 UTC', () => {
    expect(defaultWeekBoundary).toEqual({ weekday: 1, hour: 0 })
  })

  it('mid-week date starts on the previous Monday (AC-8.1 default)', () => {
    expect(weekStartIso(new Date('2026-12-16T10:00:00Z'))).toBe('2026-12-14')
  })

  it('exactly Monday 00:00 UTC starts its own week', () => {
    expect(weekStartIso(new Date('2026-12-14T00:00:00Z'))).toBe('2026-12-14')
  })

  it('Sunday belongs to the week that started the previous Monday', () => {
    expect(weekStartIso(new Date('2026-12-20T23:59:59Z'))).toBe('2026-12-14')
  })

  it('boundary crossing: the minute before the boundary stays in the old week', () => {
    expect(weekStartIso(new Date('2026-12-20T23:59:00Z'))).toBe('2026-12-14')
    expect(weekStartIso(new Date('2026-12-21T00:00:00Z'))).toBe('2026-12-21')
  })

  it('respects a configurable weekday (Sunday start)', () => {
    const sunday = { weekday: 0, hour: 0 }
    expect(weekStartIso(new Date('2026-12-19T12:00:00Z'), sunday)).toBe('2026-12-13')
    expect(weekStartIso(new Date('2026-12-20T00:00:00Z'), sunday)).toBe('2026-12-20')
  })

  it('respects a configurable hour: before the hour the old week still counts', () => {
    const late = { weekday: 1, hour: 3 }
    expect(weekStartIso(new Date('2026-12-20T23:00:00Z'), late)).toBe('2026-12-14')
    expect(weekStartIso(new Date('2026-12-21T02:59:00Z'), late)).toBe('2026-12-14')
    expect(weekStartIso(new Date('2026-12-21T03:00:00Z'), late)).toBe('2026-12-21')
  })

  it('next reset is the following boundary instant', () => {
    expect(nextWeekResetIso(new Date('2026-12-16T10:00:00Z'))).toBe('2026-12-21T00:00:00.000Z')
    expect(nextWeekResetIso(new Date('2026-12-20T23:59:00Z'))).toBe('2026-12-21T00:00:00.000Z')
  })

  it('at the exact boundary the next reset is one week ahead', () => {
    expect(nextWeekResetIso(new Date('2026-12-14T00:00:00Z'))).toBe('2026-12-21T00:00:00.000Z')
  })

  it('next reset with a configurable hour lands on the boundary hour', () => {
    const late = { weekday: 1, hour: 3 }
    expect(nextWeekResetIso(new Date('2026-12-21T02:00:00Z'), late)).toBe('2026-12-21T03:00:00.000Z')
    expect(nextWeekResetIso(new Date('2026-12-16T10:00:00Z'), late)).toBe('2026-12-21T03:00:00.000Z')
  })
})
