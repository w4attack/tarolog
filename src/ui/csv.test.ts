import { describe, it, expect } from 'vitest'
import { escapeCsvCell, toCsv, csvFileName } from './csv'

describe('CSV export helpers (T-059)', () => {
  it('keeps plain cells unchanged', () => {
    expect(escapeCsvCell('three-card')).toBe('three-card')
    expect(escapeCsvCell(42)).toBe('42')
    expect(escapeCsvCell(null)).toBe('')
    expect(escapeCsvCell(undefined)).toBe('')
  })

  it('quotes cells with commas, quotes, CR or LF', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""')
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"')
    expect(escapeCsvCell('line1\r\nline2')).toBe('"line1\r\nline2"')
  })

  it('joins rows with CRLF and ends with CRLF', () => {
    expect(toCsv([['type', 'amount'], ['purchase', 100]])).toBe(
      'type,amount\r\npurchase,100\r\n',
    )
  })

  it('returns an empty string for no rows', () => {
    expect(toCsv([])).toBe('')
  })

  it('builds a safe dated file name', () => {
    expect(csvFileName('stats report', new Date('2026-12-19T10:00:00Z'))).toBe(
      'stats-report-2026-12-19.csv',
    )
    expect(csvFileName('***', new Date('2026-12-19T10:00:00Z'))).toBe('export-2026-12-19.csv')
  })
})
