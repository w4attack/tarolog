import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseStatsAdminDb } from './supabase-stats-admin'
import type { StatsAdminDb } from './statsAdmin'
import { mapAdminRpcError } from './admin-rpc-error'

/**
 * Live stats adapter: orders/readings keep their staff RLS reads, while the
 * profiles total uses the staff-only admin_count_profiles RPC instead of
 * own-row profiles RLS.
 */
export function createSupabaseStatsAdminRpcDb(client: SupabaseClient): StatsAdminDb {
  const base = createSupabaseStatsAdminDb(client)
  return {
    selectPaidOrders: () => base.selectPaidOrders(),
    selectReadings: () => base.selectReadings(),

    async countProfiles() {
      const { data, error } = await client.rpc('admin_count_profiles')
      if (error) return { count: 0, error: mapAdminRpcError(error) }
      const count =
        typeof data === 'number'
          ? data
          : typeof data === 'string' && data.trim() !== ''
            ? Number(data)
            : Number.NaN
      return Number.isFinite(count) ? { count } : { count: 0 }
    },
  }
}
