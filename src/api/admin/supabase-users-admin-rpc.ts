import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole } from '../roles'
import type { AdminUser, UsersAdminDb } from './usersAdmin'
import { mapAdminRpcError } from './admin-rpc-error'

interface RawProfile {
  id: string
  display_name?: string | null
  email?: string | null
  role?: unknown
  is_blocked?: boolean | null
}

/**
 * Live users adapter: profiles and auth.users email come from the staff-only
 * admin_list_profiles RPC; block/unblock is validated server-side.
 */
export function createSupabaseUsersAdminRpcDb(client: SupabaseClient): UsersAdminDb {
  return {
    async selectUsers() {
      const { data, error } = await client.rpc('admin_list_profiles')
      if (error) return { rows: [], error: mapAdminRpcError(error) }
      const rows: AdminUser[] = ((data as RawProfile[] | null) ?? []).map((raw) => ({
        id: raw.id,
        displayName: raw.display_name ?? '',
        email: typeof raw.email === 'string' ? raw.email : '',
        role: normalizeRole(raw.role) ?? 'user',
        blocked: raw.is_blocked === true,
      }))
      return { rows }
    },

    async updateBlocked(userId: string, blocked: boolean) {
      const { error } = await client.rpc('admin_update_user_blocked', {
        p_user_id: userId,
        p_blocked: blocked,
      })
      return error ? { error: mapAdminRpcError(error) } : {}
    },
  }
}
