import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole, type Role } from '../roles'
import type { AdminUser, RolesAdminDb } from './rolesAdmin'

const PROFILE_COLUMNS = 'id, display_name, role, created_at'

interface RawProfile {
  id: string
  display_name: string | null
  role: unknown
  created_at?: string | null
}

function mapProfile(raw: RawProfile): AdminUser {
  return {
    id: raw.id,
    displayName: raw.display_name ?? '',
    role: normalizeRole(raw.role) ?? 'user',
  }
}

/**
 * Supabase adapter for RolesAdminDb (T-051).
 * Blocker: current RLS/grants only allow own-row profile reads and updates of
 * display_name/language/theme, so live staff listing/role writes require an
 * Owner-approved RPC or migration. The adapter shape stays ready for it.
 */
export function createSupabaseRolesAdminDb(client: SupabaseClient): RolesAdminDb {
  return {
    async listUsers() {
      const { data, error } = await client.from('profiles').select(PROFILE_COLUMNS)
      if (error) return { users: [], error: error.message }
      const users = ((data as RawProfile[] | null) ?? []).map(mapProfile)
      return { users }
    },

    async getUser(userId: string) {
      const { data, error } = await client
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', userId)
        .maybeSingle()
      if (error) return { user: null, error: error.message }
      if (!data) return { user: null }
      return { user: mapProfile(data as RawProfile) }
    },

    async updateRole(userId: string, role: Role) {
      const { error } = await client.from('profiles').update({ role }).eq('id', userId)
      return error ? { error: error.message } : {}
    },
  }
}
