import type { SupabaseClient } from '@supabase/supabase-js'
import { parseThemeMode, type ThemeMode } from '../theme/theme'

/** Small mockable port for the per-account theme setting (profiles.theme). */
export interface ThemeApi {
  getTheme(): Promise<{ theme?: ThemeMode; error?: string }>
  setTheme(theme: ThemeMode): Promise<{ error?: string }>
}

/** Supabase adapter: reads/writes the signed-in user's own profile theme (RLS). */
export function createSupabaseThemeApi(client: SupabaseClient): ThemeApi {
  async function currentUserId(): Promise<{ id?: string; error?: string }> {
    const { data, error } = await client.auth.getUser()
    if (error) return { error: error.message }
    if (!data.user) return { error: 'not-signed-in' }
    return { id: data.user.id }
  }

  return {
    async getTheme() {
      const { id, error } = await currentUserId()
      if (error || !id) return { error: error ?? 'not-signed-in' }
      const { data, error: dbError } = await client
        .from('profiles')
        .select('theme')
        .eq('id', id)
        .maybeSingle()
      if (dbError) return { error: dbError.message }
      const theme = parseThemeMode((data as { theme?: unknown } | null)?.theme)
      return theme ? { theme } : {}
    },

    async setTheme(theme: ThemeMode) {
      if (!parseThemeMode(theme)) return { error: 'invalid-theme' }
      const { id, error } = await currentUserId()
      if (error || !id) return { error: error ?? 'not-signed-in' }
      const { error: dbError } = await client.from('profiles').update({ theme }).eq('id', id)
      return dbError ? { error: dbError.message } : {}
    },
  }
}
