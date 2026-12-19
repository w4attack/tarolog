import type { SupabaseClient } from '@supabase/supabase-js'
import type { GrantsAdminDb } from './grantsAdmin'

interface PostgrestErrorLike {
  message?: string
  code?: string
}

/**
 * Maps Postgres/RLS errors to short readable codes. Note: the current schema
 * has no client insert policy for `grant` entitlements or transaction_log
 * (and staff read policies exclude `support`), so live writes are denied by
 * RLS until an Owner-approved RPC/migration lands.
 */
function mapDbError(error: PostgrestErrorLike): string {
  if (error.code === '42501') return 'permission-denied'
  return error.message ?? 'db-error'
}

/**
 * Supabase adapter for GrantsAdminDb: reads existing entitlements for the
 * target user, inserts the grant entitlement (unique violation 23505 = the
 * row already exists, not an error) and appends the transaction_log row.
 */
export function createSupabaseGrantsAdminDb(client: SupabaseClient): GrantsAdminDb {
  return {
    async hasEntitlement(userId, spreadKey) {
      const { data, error } = await client
        .from('entitlements')
        .select('spread_key')
        .eq('user_id', userId)
        .eq('spread_key', spreadKey)
        .limit(1)
      if (error) return { has: false, error: mapDbError(error) }
      return { has: Array.isArray(data) && data.length > 0 }
    },

    async insertGrantEntitlement(input) {
      const { data, error } = await client
        .from('entitlements')
        .insert({
          user_id: input.userId,
          spread_key: input.spreadKey,
          source: 'grant',
          granted_by: input.staffId,
          created_at: input.createdAt,
        })
        .select('spread_key')
        .maybeSingle()
      if (error) {
        if (error.code === '23505') return { created: false }
        return { created: false, error: mapDbError(error) }
      }
      if (!data) return { created: false, error: 'grant-insert-failed' }
      return { created: true }
    },

    async appendTransaction(input) {
      const { error } = await client.from('transaction_log').insert({
        user_id: input.userId,
        type: input.type,
        subject: input.subject,
        staff_id: input.staffId,
        meta: input.meta ?? {},
        created_at: input.createdAt,
      })
      if (error) return { error: mapDbError(error) }
      return {}
    },
  }
}
