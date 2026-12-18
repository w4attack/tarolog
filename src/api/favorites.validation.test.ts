import { describe, it, expect, vi } from 'vitest'
import { FavoritesService, type FavoritesDb, type FavoriteTargetType } from './favorites'

function spyDb() {
  const selectFavorites = vi.fn().mockResolvedValue({ rows: [] })
  const insertFavorite = vi.fn().mockResolvedValue({})
  const deleteFavorite = vi.fn().mockResolvedValue({})
  const db: FavoritesDb = { selectFavorites, insertFavorite, deleteFavorite }
  return { db, selectFavorites, insertFavorite, deleteFavorite }
}

const NOW = () => '2026-12-18T12:00:00.000Z'
const KEY_MAX = 200

describe('FavoritesService validation (T-913)', () => {
  it('rejects an unknown targetType on add/remove/toggle with zero db calls', async () => {
    for (const badType of ['user', 'favorites', '', 123, null, undefined]) {
      const { db, selectFavorites, insertFavorite, deleteFavorite } = spyDb()
      const service = new FavoritesService(db, NOW)
      const type = badType as unknown as FavoriteTargetType

      expect(await service.addFavorite(type, 'three-card')).toEqual({
        favorited: false,
        error: 'invalid-target-type',
      })
      expect(await service.removeFavorite(type, 'three-card')).toEqual({
        favorited: false,
        error: 'invalid-target-type',
      })
      expect(await service.toggleFavorite(type, 'three-card')).toEqual({
        favorited: false,
        error: 'invalid-target-type',
      })

      expect(selectFavorites).not.toHaveBeenCalled()
      expect(insertFavorite).not.toHaveBeenCalled()
      expect(deleteFavorite).not.toHaveBeenCalled()
    }
  })

  it('rejects empty, whitespace-only and non-string targetKey with zero db calls', async () => {
    for (const badKey of ['', '   ', '\t\n', 123, null, undefined]) {
      const { db, selectFavorites, insertFavorite, deleteFavorite } = spyDb()
      const service = new FavoritesService(db, NOW)
      const key = badKey as unknown as string

      expect(await service.addFavorite('spread', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })
      expect(await service.removeFavorite('reading', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })
      expect(await service.toggleFavorite('spread', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })

      expect(selectFavorites).not.toHaveBeenCalled()
      expect(insertFavorite).not.toHaveBeenCalled()
      expect(deleteFavorite).not.toHaveBeenCalled()
    }
  })

  it('rejects targetKey longer than 200 characters after trimming', async () => {
    const { db, insertFavorite, deleteFavorite } = spyDb()
    const service = new FavoritesService(db, NOW)
    const tooLong = 'a'.repeat(KEY_MAX + 1)
    expect(await service.addFavorite('spread', tooLong)).toEqual({
      favorited: false,
      error: 'invalid-target-key',
    })
    expect(await service.removeFavorite('reading', tooLong)).toEqual({
      favorited: false,
      error: 'invalid-target-key',
    })
    expect(await service.toggleFavorite('spread', tooLong)).toEqual({
      favorited: false,
      error: 'invalid-target-key',
    })
    expect(insertFavorite).not.toHaveBeenCalled()
    expect(deleteFavorite).not.toHaveBeenCalled()
  })

  it('rejects control characters in targetKey with zero db calls', async () => {
    for (const key of ['a\u0000b', 'line\nbreak', 'tab\tkey', 'bell\u0007', 'del\u007f']) {
      const { db, selectFavorites, insertFavorite, deleteFavorite } = spyDb()
      const service = new FavoritesService(db, NOW)
      expect(await service.addFavorite('spread', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })
      expect(await service.removeFavorite('spread', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })
      expect(await service.toggleFavorite('spread', key)).toEqual({
        favorited: false,
        error: 'invalid-target-key',
      })
      expect(selectFavorites).not.toHaveBeenCalled()
      expect(insertFavorite).not.toHaveBeenCalled()
      expect(deleteFavorite).not.toHaveBeenCalled()
    }
  })

  it('accepts a targetKey exactly 200 characters long', async () => {
    const { db, insertFavorite } = spyDb()
    const service = new FavoritesService(db, NOW)
    const key = 'a'.repeat(KEY_MAX)
    expect(await service.addFavorite('spread', key)).toEqual({ favorited: true })
    expect(insertFavorite).toHaveBeenCalledWith({
      targetType: 'spread',
      targetKey: key,
      createdAt: NOW(),
    })
  })

  it('trims targetKey before calling the db and for isFavorite', async () => {
    const selectFavorites = vi.fn().mockResolvedValue({
      rows: [{ targetType: 'spread', targetKey: 'three-card', createdAt: NOW() }],
    })
    const insertFavorite = vi.fn().mockResolvedValue({})
    const db: FavoritesDb = {
      selectFavorites,
      insertFavorite,
      deleteFavorite: vi.fn().mockResolvedValue({}),
    }
    const service = new FavoritesService(db, NOW)

    expect(await service.addFavorite('spread', '  three-card  ')).toEqual({ favorited: true })
    expect(insertFavorite).toHaveBeenCalledWith({
      targetType: 'spread',
      targetKey: 'three-card',
      createdAt: NOW(),
    })
    expect(await service.isFavorite('spread', '  three-card  ')).toBe(true)
  })

  it('isFavorite returns false for invalid input without querying the db', async () => {
    const { db, selectFavorites } = spyDb()
    const service = new FavoritesService(db, NOW)
    expect(await service.isFavorite('user' as unknown as FavoriteTargetType, 'three-card')).toBe(false)
    expect(await service.isFavorite('spread', '   ')).toBe(false)
    expect(await service.isFavorite('spread', 'bad\u0000key')).toBe(false)
    expect(selectFavorites).not.toHaveBeenCalled()
  })
})
