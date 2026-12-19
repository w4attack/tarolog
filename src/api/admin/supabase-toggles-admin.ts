import type { SupabaseClient } from '@supabase/supabase-js'
import type { TogglesAdminDb } from './togglesAdmin'

interface RawAppConfigRow {
  value: unknown
}

function parseStoredValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw ?? null
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed ?? null
  } catch {
    return null
  }
}

/**
 * Supabase adapter for TogglesAdminDb: app_config `features` jsonb key
 * (RLS: public read, owner/admin insert/update).
 */
export function createSupabaseTogglesAdminDb(client: SupabaseClient): TogglesAdminDb {
  return {
    async selectAppConfig(key) {
      const { data, error } = await client
        .from('app_config')
        .select('value')
        .eq('key', key)
        .maybeSingle()
      if (error) return { value: null, error: error.message }
      if (!data) return { value: null }
      return { value: parseStoredValue((data as RawAppConfigRow).value) }
    },

    async upsertAppConfig(key, value) {
      const { error } = await client
        .from('app_config')
        .upsert({ key, value }, { onConflict: 'key' })
      return error ? { error: error.message } : {}
    },
  }
}
