import type { SupabaseClient } from '@supabase/supabase-js'
import type { StatsAdminDb, StatsOrderRow, StatsReadingRow } from './statsAdmin'

interface RawOrder {
  user_id: string
  spread_key: string
  amount: number | string
  currency_code: string
  status: string
  created_at: string
}

interface RawReading {
  user_id: string
  spread_key: string
  created_at: string
}

function mapOrder(raw: RawOrder): StatsOrderRow {
  return {
    userId: String(raw.user_id),
    spreadKey: String(raw.spread_key),
    amount: Number(raw.amount),
    currency: String(raw.currency_code),
    status: String(raw.status),
    createdAt: String(raw.created_at),
  }
}

function mapReading(raw: RawReading): StatsReadingRow {
  return {
    userId: String(raw.user_id),
    spreadKey: String(raw.spread_key),
    createdAt: String(raw.created_at),
  }
}

/**
 * Supabase adapter for the stats port. `orders` and `readings` have a staff
 * read policy for owner/admin/moderator, so RLS filters rows server-side.
 *
 * `profiles` currently only allows own-row reads, so `countProfiles` is
 * expected to return only the caller's row count under `exact` (or be denied)
 * until an Owner-approved SQL helper/migration grants staff the aggregate.
 * The service treats a count error as "unknown" (totalUsers = null).
 */
export function createSupabaseStatsAdminDb(client: SupabaseClient): StatsAdminDb {
  return {
    async selectPaidOrders() {
      const { data, error } = await client
        .from('orders')
        .select('user_id, spread_key, amount, currency_code, status, created_at')
        .eq('status', 'paid')
      if (error) return { rows: [], error: error.message }
      const rows = ((data as RawOrder[] | null) ?? []).map(mapOrder)
      return { rows }
    },

    async selectReadings() {
      const { data, error } = await client
        .from('readings')
        .select('user_id, spread_key, created_at')
      if (error) return { rows: [], error: error.message }
      const rows = ((data as RawReading[] | null) ?? []).map(mapReading)
      return { rows }
    },

    async countProfiles() {
      const { count, error } = await client
        .from('profiles')
        .select('id', { count: 'exact', head: true })
      if (error) return { count: 0, error: error.message }
      return { count: count ?? 0 }
    },
  }
}
