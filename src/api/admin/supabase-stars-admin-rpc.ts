import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole } from '../roles'
import type { AdminStarUser, AdminStarsDb } from './starsAdmin'
import { mapAdminRpcError } from './admin-rpc-error'

interface RawStarProfile {
  id: string
  display_name?: string | null
  email?: string | null
  role?: unknown
  is_blocked?: boolean | null
  stars_balance?: unknown
}

/**
 * Live stars admin adapter: profiles with balances come from the staff-only
 * admin_list_star_profiles RPC; issue/adjust goes through the atomic
 * admin_change_stars RPC. The actor is read server-side from auth.uid().
 */
export function createSupabaseStarsAdminRpcDb(client: SupabaseClient): AdminStarsDb {
  return {
    async selectUsers() {
      const { data, error } = await client.rpc('admin_list_star_profiles')
      if (error) return { rows: [], error: mapAdminRpcError(error) }
      const rows: AdminStarUser[] = ((data as RawStarProfile[] | null) ?? []).map((raw) => ({
        id: raw.id,
        displayName: raw.display_name ?? '',
        email: typeof raw.email === 'string' ? raw.email : '',
        role: normalizeRole(raw.role) ?? 'user',
        blocked: raw.is_blocked === true,
        starsBalance:
          typeof raw.stars_balance === 'number' && Number.isFinite(raw.stars_balance)
            ? raw.stars_balance
            : 0,
      }))
      return { rows }
    },

    async changeStars(input) {
      const { data, error } = await client.rpc('admin_change_stars', {
        p_user_id: input.userId,
        p_delta: input.delta,
        p_type: input.type,
        p_reason: input.reason,
      })
      if (error) return { error: mapAdminRpcError(error) }
      const raw = Array.isArray(data) ? data[0] : data
      const balance =
        raw && typeof raw === 'object' ? (raw as Record<string, unknown>).balance : undefined
      if (typeof balance !== 'number' || !Number.isFinite(balance)) {
        return { error: 'stars-change-failed' }
      }
      return { balance }
    },
  }
}
