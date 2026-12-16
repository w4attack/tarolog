import { describe, it, expect, vi, beforeEach } from 'vitest'
import { HistoryService, type HistoryDb, type HistoryRow } from './history'

function makeDb(overrides: Partial<HistoryDb> = {}): HistoryDb {
  return {
    insertReading: vi.fn().mockResolvedValue({ id: 'r1' }),
    insertCards: vi.fn().mockResolvedValue({}),
    selectReadings: vi.fn().mockResolvedValue({ rows: [] }),
    deleteReadings: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

const CARDS = [
  { positionIndex: 1, cardKey: 'major-00-fool', orientation: 'upright' as const },
  { positionIndex: 2, cardKey: 'major-01-magician', orientation: 'reversed' as const },
]

describe('history service (T-032)', () => {
  let db: HistoryDb
  let history: HistoryService

  beforeEach(() => {
    db = makeDb()
    history = new HistoryService(db)
  })

  it('saveReading inserts the reading, then its cards, and returns the id', async () => {
    const result = await history.saveReading({
      spreadKey: 'three-card',
      lang: 'ru',
      seed: 42,
      question: null,
      cards: CARDS,
    })
    expect(db.insertReading).toHaveBeenCalledWith({
      spreadKey: 'three-card',
      lang: 'ru',
      seed: 42,
      question: null,
    })
    expect(db.insertCards).toHaveBeenCalledWith('r1', CARDS)
    expect(result).toEqual({ ok: true, id: 'r1' })
  })

  it('saveReading surfaces an insert error and skips card insert', async () => {
    db.insertReading = vi.fn().mockResolvedValue({ error: 'RLS denied' })
    const result = await history.saveReading({ spreadKey: 'three-card', lang: 'ru', seed: null, question: null, cards: CARDS })
    expect(result.ok).toBe(false)
    expect(result.error).toBe('RLS denied')
    expect(db.insertCards).not.toHaveBeenCalled()
  })

  it('saveReading surfaces a card insert failure', async () => {
    db.insertCards = vi.fn().mockResolvedValue({ error: 'bad card' })
    const result = await history.saveReading({ spreadKey: 'three-card', lang: 'en', seed: null, question: 'q', cards: CARDS })
    expect(result.ok).toBe(false)
    expect(result.error).toBe('bad card')
  })

  it('listReadings returns rows from the db', async () => {
    const rows: HistoryRow[] = [
      { id: 'r1', spreadKey: 'three-card', lang: 'ru', createdAt: '2026-12-16T10:00:00Z', cards: CARDS },
    ]
    db.selectReadings = vi.fn().mockResolvedValue({ rows })
    const result = await history.listReadings()
    expect(result.rows).toEqual(rows)
  })

  it('listReadings surfaces db errors', async () => {
    db.selectReadings = vi.fn().mockResolvedValue({ rows: [], error: 'network down' })
    const result = await history.listReadings()
    expect(result.error).toBe('network down')
  })

  it('clearHistory deletes all rows and reports success', async () => {
    const result = await history.clearHistory()
    expect(db.deleteReadings).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ ok: true })
  })

  it('clearHistory surfaces a delete failure', async () => {
    db.deleteReadings = vi.fn().mockResolvedValue({ error: 'nope' })
    const result = await history.clearHistory()
    expect(result.ok).toBe(false)
    expect(result.error).toBe('nope')
  })
})
