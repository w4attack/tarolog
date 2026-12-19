import type { SupabaseClient } from '@supabase/supabase-js'
import type { SpreadsAdminDb, StoredSpreadState } from './spreadsAdmin'

interface RawSpreadStateRow {
  key: string
  active: boolean | null
}

interface RawAppConfigRow {
  value: unknown
}

/**
 * Supabase adapter for SpreadsAdminDb: spreads.active (RLS: public read,
 * owner/admin update) and app_config jsonb keys (RLS: public read,
 * owner/admin insert/update).
 */
export function createSupabaseSpreadsAdminDb(client: SupabaseClient): SpreadsAdminDb {
  return {
    async selectSpreadStates() {
      const { data, error } = await client.from('spreads').select('key, active')
      if (error) return { rows: [], error: error.message }
      const rows: StoredSpreadState[] = ((data as RawSpreadStateRow[] | null) ?? []).map((raw) => ({
        key: raw.key,
        active: raw.active === true,
      }))
      return { rows }
    },

    async updateSpreadActive(key, active) {
      const { error } = await client.from('spreads').update({ active }).eq('key', key)
      return error ? { error: error.message } : {}
    },

    async selectAppConfig(key) {
      const { data, error } = await client
        .from('app_config')
        .select('value')
        .eq('key', key)
        .maybeSingle()
      if (error) return { value: null, error: error.message }
      if (!data) return { value: null }
      return { value: (data as RawAppConfigRow).value }
    },

    async upsertAppConfig(key, value) {
      const { error } = await client
        .from('app_config')
        .upsert({ key, value }, { onConflict: 'key' })
      return error ? { error: error.message } : {}
    },
  }
}
