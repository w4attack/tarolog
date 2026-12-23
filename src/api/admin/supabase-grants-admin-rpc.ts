import type { SupabaseClient } from '@supabase/supabase-js'
import type { GrantsAdminAtomicDb } from './grantsAdmin'
import { mapAdminRpcError } from './admin-rpc-error'

/**
 * Live grants adapter. The RPC inserts entitlement + transaction_log in one
 * database transaction, reads the caller from auth.uid(), and never trusts a
 * client-supplied staff id.
 */
export function createSupabaseGrantsAdminRpcDb(client: SupabaseClient): GrantsAdminAtomicDb {
  return {
    async grantSpread(input) {
      const { data, error } = await client.rpc('admin_grant_spread', {
        p_user_id: input.userId,
        p_spread_key: input.spreadKey,
        p_meta: input.meta ?? {},
      })
      if (error) return { status: 'error', error: mapAdminRpcError(error) }
      const raw = Array.isArray(data) ? data[0] : data
      const status =
        raw && typeof raw === 'object'
          ? (raw as Record<string, unknown>).status
          : undefined
      if (status === 'granted' || status === 'already-unlocked') {
        return { status }
      }
      return { status: 'error', error: 'grant-failed' }
    },
  }
}
