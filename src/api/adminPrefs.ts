import type { SupabaseClient } from '@supabase/supabase-js'
import {
  getAdminPrefs,
  parseAdminDensity,
  parseAdminInterface,
  setAdminDensity,
  setAdminInterface,
  setAdminRedirectMode,
  setAdminSyncTheme,
  setAdminTheme,
  type AdminPrefs,
} from '../ui/admin/adminPrefs'
import { parseThemeMode } from '../theme/theme'

export interface AdminPrefsApi {
  get(): Promise<{ prefs?: AdminPrefs; error?: string }>
  set(prefs: AdminPrefs): Promise<{ error?: string }>
}

function messageOf(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : 'network-error'
}

/** Applies stored JSON (if valid) into localStorage-backed admin prefs. */
export function applyStoredAdminPrefs(raw: unknown): void {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return
  const obj = raw as Record<string, unknown>
  const iface = parseAdminInterface(obj.interfaceVersion)
  if (iface) setAdminInterface(iface)
  const density = parseAdminDensity(obj.density)
  if (density) setAdminDensity(density)
  if (typeof obj.redirectMode === 'boolean') setAdminRedirectMode(obj.redirectMode)
  const theme = parseThemeMode(obj.themeAdmin)
  if (theme) setAdminTheme(theme)
  if (typeof obj.syncTheme === 'boolean') setAdminSyncTheme(obj.syncTheme)
}

export function createSupabaseAdminPrefsApi(client: SupabaseClient): AdminPrefsApi {
  async function currentUserId(): Promise<{ id?: string; error?: string }> {
    const { data, error } = await client.auth.getUser()
    if (error) return { error: error.message }
    if (!data.user) return { error: 'not-signed-in' }
    return { id: data.user.id }
  }

  return {
    async get() {
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { data, error: dbError } = await client
          .from('profiles')
          .select('admin_prefs')
          .eq('id', id)
          .maybeSingle()
        if (dbError) return { error: dbError.message }
        applyStoredAdminPrefs((data as { admin_prefs?: unknown } | null)?.admin_prefs)
        return { prefs: getAdminPrefs() }
      } catch (err) {
        return { error: messageOf(err) }
      }
    },

    async set(prefs: AdminPrefs) {
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { error: dbError } = await client
          .from('profiles')
          .update({ admin_prefs: prefs })
          .eq('id', id)
        return dbError ? { error: dbError.message } : {}
      } catch (err) {
        return { error: messageOf(err) }
      }
    },
  }
}
