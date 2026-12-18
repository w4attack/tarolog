import type { SupabaseClient } from '@supabase/supabase-js'
import type { FavoriteEntry, FavoriteTarget, FavoritesDb } from './favorites'

interface RawFavorite {
  target_type: FavoriteEntry['targetType']
  target_key: string
  created_at: string
}

/** Supabase adapter for FavoritesDb: maps our shapes onto the favorites table. */
export function createSupabaseFavoritesDb(client: SupabaseClient, userId: string): FavoritesDb {
  return {
    async selectFavorites() {
      const { data, error } = await client
        .from('favorites')
        .select('target_type, target_key, created_at')
        .order('created_at', { ascending: false })
      if (error) return { rows: [], error: error.message }
      const rows: FavoriteEntry[] = ((data as RawFavorite[] | null) ?? []).map((raw) => ({
        targetType: raw.target_type,
        targetKey: raw.target_key,
        createdAt: raw.created_at,
      }))
      return { rows }
    },

    async insertFavorite({ targetType, targetKey, createdAt }) {
      const { error } = await client
        .from('favorites')
        .insert({ user_id: userId, target_type: targetType, target_key: targetKey, created_at: createdAt })
      if (!error) return {}
      if (error.code === '23505') return { conflict: true }
      return { error: error.message }
    },

    async deleteFavorite({ targetType, targetKey }: FavoriteTarget) {
      const { error } = await client
        .from('favorites')
        .delete()
        .eq('target_type', targetType)
        .eq('target_key', targetKey)
      return error ? { error: error.message } : {}
    },
  }
}
