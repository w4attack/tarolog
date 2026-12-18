import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseFavoritesDb } from './supabase-favorites'

interface Handlers {
  select?: { data: unknown; error: { message: string } | null }
  insert?: { data: unknown; error: { message: string; code?: string } | null }
  delete?: { data: unknown; error: { message: string } | null }
}

const ROW = {
  target_type: 'spread',
  target_key: 'three-card',
  created_at: '2026-12-18T12:00:00Z',
}

function makeClient(handlers: Handlers) {
  const order = vi.fn().mockResolvedValue(handlers.select ?? { data: [ROW], error: null })
  const select = vi.fn().mockReturnValue({ order })

  const insert = vi.fn().mockResolvedValue(handlers.insert ?? { data: null, error: null })

  const eqKey = vi.fn().mockResolvedValue(handlers.delete ?? { data: null, error: null })
  const eqType = vi.fn().mockReturnValue({ eq: eqKey })
  const del = vi.fn().mockReturnValue({ eq: eqType })

  const from = vi.fn((table: string) => {
    if (table === 'favorites') return { select, insert, delete: del }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, order, insert, del, eqType, eqKey }
}

describe('supabase favorites adapter (T-035)', () => {
  it('selectFavorites reads own rows ordered by created_at and maps snake_case', async () => {
    const m = makeClient({})
    const db = createSupabaseFavoritesDb(m.client, 'u1')
    const result = await db.selectFavorites()
    expect(m.from).toHaveBeenCalledWith('favorites')
    expect(m.select).toHaveBeenCalledWith('target_type, target_key, created_at')
    expect(m.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result.rows).toEqual([
      { targetType: 'spread', targetKey: 'three-card', createdAt: '2026-12-18T12:00:00Z' },
    ])
    expect(result.error).toBeUndefined()
  })

  it('selectFavorites surfaces db errors with an empty list', async () => {
    const m = makeClient({ select: { data: null, error: { message: 'boom' } } })
    const result = await createSupabaseFavoritesDb(m.client, 'u1').selectFavorites()
    expect(result).toEqual({ rows: [], error: 'boom' })
  })

  it('insertFavorite writes snake_case columns', async () => {
    const m = makeClient({})
    const db = createSupabaseFavoritesDb(m.client, 'u1')
    const result = await db.insertFavorite({
      targetType: 'reading',
      targetKey: 'r1',
      createdAt: '2026-12-18T12:00:00.000Z',
    })
    expect(m.insert).toHaveBeenCalledWith({
      user_id: 'u1',
      target_type: 'reading',
      target_key: 'r1',
      created_at: '2026-12-18T12:00:00.000Z',
    })
    expect(result).toEqual({})
  })

  it('insertFavorite maps a unique violation to a conflict, not an error', async () => {
    const m = makeClient({
      insert: { data: null, error: { message: 'duplicate key', code: '23505' } },
    })
    const result = await createSupabaseFavoritesDb(m.client, 'u1').insertFavorite({
      targetType: 'spread',
      targetKey: 'three-card',
      createdAt: '2026-12-18T12:00:00.000Z',
    })
    expect(result).toEqual({ conflict: true })
  })

  it('insertFavorite surfaces other db errors', async () => {
    const m = makeClient({
      insert: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const result = await createSupabaseFavoritesDb(m.client, 'u1').insertFavorite({
      targetType: 'spread',
      targetKey: 'three-card',
      createdAt: '2026-12-18T12:00:00.000Z',
    })
    expect(result).toEqual({ error: 'rls denied' })
  })

  it('deleteFavorite filters by target type and key', async () => {
    const m = makeClient({})
    const db = createSupabaseFavoritesDb(m.client, 'u1')
    const result = await db.deleteFavorite({ targetType: 'spread', targetKey: 'three-card' })
    expect(m.del).toHaveBeenCalled()
    expect(m.eqType).toHaveBeenCalledWith('target_type', 'spread')
    expect(m.eqKey).toHaveBeenCalledWith('target_key', 'three-card')
    expect(result).toEqual({})
  })

  it('deleteFavorite surfaces db errors', async () => {
    const m = makeClient({ delete: { data: null, error: { message: 'boom' } } })
    const result = await createSupabaseFavoritesDb(m.client, 'u1').deleteFavorite({
      targetType: 'spread',
      targetKey: 'three-card',
    })
    expect(result).toEqual({ error: 'boom' })
  })
})
