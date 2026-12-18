import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole, type RoleDb } from './roles'

/**
 * Reads profiles.role for the current user. RLS ("profiles: own rows") limits
 * the query to the caller's own row server-side; the client never picks a user.
 */
export function createSupabaseRolesDb(client: SupabaseClient): RoleDb {
  return {
    async selectRole() {
      const { data, error } = await client.from('profiles').select('role').maybeSingle()
      if (error) return { role: null, error: error.message }
      if (!data) return { role: null, error: 'profile-not-found' }
      return { role: normalizeRole((data as { role?: unknown }).role) }
    },
  }
}
