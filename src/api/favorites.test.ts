import { describe, it, expect, vi } from 'vitest'
import { FavoritesService, type FavoritesDb, type FavoriteEntry } from './favorites'

function makeDb(overrides: Partial<FavoritesDb> = {}): FavoritesDb & { rows: FavoriteEntry[] } {
  const rows: FavoriteEntry[] = []
  const db: FavoritesDb = {
    async selectFavorites() {
      return { rows: [...rows] }
    },
    async insertFavorite({ targetType, targetKey, createdAt }) {
      if (rows.some((row) => row.targetType === targetType && row.targetKey === targetKey)) {
        return { conflict: true }
      }
      rows.push({ targetType, targetKey, createdAt })
      return {}
    },
    async deleteFavorite({ targetType, targetKey }) {
      const index = rows.findIndex((row) => row.targetType === targetType && row.targetKey === targetKey)
      if (index >= 0) rows.splice(index, 1)
      return {}
    },
    ...overrides,
  }
  return Object.assign(db, { rows })
}

const NOW = () => '2026-12-18T12:00:00.000Z'

describe('FavoritesService (T-035)', () => {
  it('addFavorite inserts once and the list reflects it (AC-9.1)', async () => {
    const db = makeDb()
    const service = new FavoritesService(db, NOW)
    const result = await service.addFavorite('spread', 'three-card')
    expect(result).toEqual({ favorited: true })
    expect(await service.isFavorite('spread', 'three-card')).toBe(true)
    const list = await service.listFavorites()
    expect(list.rows).toEqual([
      { targetType: 'spread', targetKey: 'three-card', createdAt: '2026-12-18T12:00:00.000Z' },
    ])
  })

  it('adding the same favorite twice is idempotent (single row, no error)', async () => {
    const db = makeDb()
    const service = new FavoritesService(db, NOW)
    expect(await service.addFavorite('spread', 'three-card')).toEqual({ favorited: true })
    expect(await service.addFavorite('spread', 'three-card')).toEqual({ favorited: true })
    expect(db.rows).toHaveLength(1)
  })

  it('a concurrent duplicate insert (23505 conflict) reports favorited without error', async () => {
    const db = makeDb({
      insertFavorite: vi.fn().mockResolvedValue({ conflict: true }),
    })
    const service = new FavoritesService(db, NOW)
    expect(await service.addFavorite('spread', 'three-card')).toEqual({ favorited: true })
  })

  it('removeFavorite deletes the row and the list reflects it', async () => {
    const db = makeDb()
    const service = new FavoritesService(db, NOW)
    await service.addFavorite('reading', 'r1')
    const result = await service.removeFavorite('reading', 'r1')
    expect(result).toEqual({ favorited: false })
    expect(await service.isFavorite('reading', 'r1')).toBe(false)
    expect((await service.listFavorites()).rows).toEqual([])
  })

  it('removing a missing favorite is idempotent (no error)', async () => {
    const db = makeDb()
    const service = new FavoritesService(db, NOW)
    expect(await service.removeFavorite('spread', 'missing')).toEqual({ favorited: false })
    expect(db.rows).toHaveLength(0)
  })

  it('toggleFavorite flips state and the list follows', async () => {
    const db = makeDb()
    const service = new FavoritesService(db, NOW)
    expect(await service.toggleFavorite('spread', 'three-card')).toEqual({ favorited: true })
    expect((await service.listFavorites()).rows).toHaveLength(1)
    expect(await service.toggleFavorite('spread', 'three-card')).toEqual({ favorited: false })
    expect((await service.listFavorites()).rows).toHaveLength(0)
  })

  it('a failed select surfaces the error from toggle', async () => {
    const db = makeDb({
      selectFavorites: vi.fn().mockResolvedValue({ rows: [], error: 'select-failed' }),
    })
    const service = new FavoritesService(db, NOW)
    const result = await service.toggleFavorite('spread', 'three-card')
    expect(result).toEqual({ favorited: false, error: 'select-failed' })
  })

  it('a failed insert surfaces the error and keeps unfavorited state', async () => {
    const db = makeDb({
      insertFavorite: vi.fn().mockResolvedValue({ error: 'insert-failed' }),
    })
    const service = new FavoritesService(db, NOW)
    const result = await service.addFavorite('spread', 'three-card')
    expect(result).toEqual({ favorited: false, error: 'insert-failed' })
  })

  it('a failed delete surfaces the error and keeps the favorited state', async () => {
    const db = makeDb({
      deleteFavorite: vi.fn().mockResolvedValue({ error: 'delete-failed' }),
    })
    const service = new FavoritesService(db, NOW)
    await service.addFavorite('spread', 'three-card')
    const result = await service.removeFavorite('spread', 'three-card')
    expect(result).toEqual({ favorited: true, error: 'delete-failed' })
  })
})
