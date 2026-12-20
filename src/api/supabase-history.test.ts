import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseHistoryDb } from './supabase-history'

function makeClient(handlers: {
  insertReading?: { data: unknown; error: { message: string } | null }
  insertCards?: { error: { message: string } | null }
  select?: { data: unknown; error: { message: string } | null }
  delete?: { error: { message: string } | null }
}) {
  const single = vi.fn().mockResolvedValue(handlers.insertReading ?? { data: { id: 'r1' }, error: null })
  const readingSelect = vi.fn().mockReturnValue({ single })
  const readingInsert = vi.fn().mockReturnValue({ select: readingSelect })
  const cardsInsert = vi.fn().mockResolvedValue(handlers.insertCards ?? { error: null })
  const listOrder = vi.fn().mockResolvedValue(handlers.select ?? { data: [], error: null })
  const listEq = vi.fn().mockReturnValue({ order: listOrder })
  const listSelect = vi.fn().mockReturnValue({ eq: listEq })
  const del = vi.fn().mockResolvedValue(handlers.delete ?? { error: null })

  const from = vi.fn((table: string) => {
    if (table === 'readings') return { insert: readingInsert, select: listSelect, delete: del }
    if (table === 'reading_cards') return { insert: cardsInsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, readingInsert, readingSelect, cardsInsert, listSelect, listEq, listOrder, del, single }
}

describe('supabase history adapter (T-032)', () => {
  it('insertReading writes snake_case columns and returns the new id', async () => {
    const m = makeClient({})
    const db = createSupabaseHistoryDb(m.client, 'u1')
    const result = await db.insertReading({ spreadKey: 'three-card', lang: 'ru', seed: 42, question: null })
    expect(m.from).toHaveBeenCalledWith('readings')
    expect(m.readingInsert).toHaveBeenCalledWith({
      user_id: 'u1',
      spread_key: 'three-card',
      lang: 'ru',
      seed: 42,
      question: null,
    })
    expect(m.readingSelect).toHaveBeenCalledWith('id')
    expect(result).toEqual({ id: 'r1' })
  })

  it('insertReading surfaces db errors', async () => {
    const m = makeClient({ insertReading: { data: null, error: { message: 'boom' } } })
    const db = createSupabaseHistoryDb(m.client, 'u1')
    const result = await db.insertReading({ spreadKey: 'x', lang: 'en', seed: null, question: 'q' })
    expect(result).toEqual({ error: 'boom' })
  })

  it('insertCards maps rows to reading_cards columns', async () => {
    const m = makeClient({})
    const db = createSupabaseHistoryDb(m.client, 'u1')
    await db.insertCards('r1', [
      { positionIndex: 1, cardKey: 'major-00-fool', orientation: 'upright' },
      { positionIndex: 2, cardKey: 'major-01-magician', orientation: 'reversed' },
    ])
    expect(m.from).toHaveBeenCalledWith('reading_cards')
    expect(m.cardsInsert).toHaveBeenCalledWith([
      { reading_id: 'r1', position_index: 1, card_key: 'major-00-fool', orientation: 'upright' },
      { reading_id: 'r1', position_index: 2, card_key: 'major-01-magician', orientation: 'reversed' },
    ])
  })

  it('selectReadings parses nested cards and sorts them by position', async () => {
    const m = makeClient({
      select: {
        data: [
          {
            id: 'r1',
            spread_key: 'three-card',
            lang: 'ru',
            created_at: '2026-12-16T10:00:00Z',
            reading_cards: [
              { position_index: 2, card_key: 'b', orientation: 'reversed' },
              { position_index: 1, card_key: 'a', orientation: 'upright' },
            ],
          },
        ],
        error: null,
      },
    })
    const db = createSupabaseHistoryDb(m.client, 'u1')
    const result = await db.selectReadings()
    expect(m.listEq).toHaveBeenCalledWith('user_id', 'u1')
    expect(m.listOrder).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result.error).toBeUndefined()
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].spreadKey).toBe('three-card')
    expect(result.rows[0].cards.map((c) => c.positionIndex)).toEqual([1, 2])
    expect(result.rows[0].cards[0].cardKey).toBe('a')
  })

  it('selectReadings surfaces db errors', async () => {
    const m = makeClient({ select: { data: null, error: { message: 'denied' } } })
    const db = createSupabaseHistoryDb(m.client, 'u1')
    const result = await db.selectReadings()
    expect(result.error).toBe('denied')
  })

  it('deleteReadings issues a delete on readings', async () => {
    const m = makeClient({})
    const db = createSupabaseHistoryDb(m.client, 'u1')
    const result = await db.deleteReadings()
    expect(m.del).toHaveBeenCalled()
    expect(result).toEqual({})
  })
})
