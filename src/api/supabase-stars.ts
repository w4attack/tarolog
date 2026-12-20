import type { SupabaseClient } from '@supabase/supabase-js'
import type { StarLedgerEntry, StarsDb } from './stars'

interface RawLedgerEntry {
  delta: StarLedgerEntry['delta']
  balance_after: StarLedgerEntry['balanceAfter']
  reason: StarLedgerEntry['reason']
  created_at: StarLedgerEntry['createdAt']
}

/**
 * Supabase adapter for StarsDb: reads own balance and ledger (RLS allows it).
 * applyChange is refused client-side: profiles.stars_balance has no client
 * column grant and star_ledger has no insert policy — issuance must be a
 * server-side RPC (Owner-approved migration).
 */
export function createSupabaseStarsDb(client: SupabaseClient, userId: string): StarsDb {
  return {
    async selectBalance() {
      const { data, error } = await client
        .from('profiles')
        .select('stars_balance')
        .eq('id', userId)
        .maybeSingle()
      if (error) return { balance: 0, error: error.message }
      if (!data) return { balance: 0, error: 'profile-not-found' }
      return { balance: (data as { stars_balance: number }).stars_balance }
    },

    async selectLedger() {
      const { data, error } = await client
        .from('star_ledger')
        .select('delta, balance_after, reason, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
      if (error) return { rows: [], error: error.message }
      const rows: StarLedgerEntry[] = ((data as RawLedgerEntry[] | null) ?? []).map((raw) => ({
        delta: raw.delta,
        balanceAfter: raw.balance_after,
        reason: raw.reason,
        createdAt: raw.created_at,
      }))
      return { rows }
    },

    async applyChange() {
      return { error: 'server-side-required' }
    },
  }
}
