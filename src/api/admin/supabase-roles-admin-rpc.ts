import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole, type Role } from '../roles'
import type { AdminUser, RolesAdminDb } from './rolesAdmin'
import { mapAdminRpcError } from './admin-rpc-error'

interface RawProfile {
  id: string
  display_name?: string | null
  email?: string | null
  role?: unknown
  is_blocked?: boolean | null
}

function mapProfile(raw: RawProfile): AdminUser {
  return {
    id: raw.id,
    displayName: raw.display_name ?? '',
    ...(typeof raw.email === 'string' && raw.email.trim() !== '' ? { email: raw.email } : {}),
    role: normalizeRole(raw.role) ?? 'user',
  }
}

function firstRow(data: unknown): RawProfile | null {
  if (Array.isArray(data)) return (data[0] as RawProfile | undefined) ?? null
  if (data && typeof data === 'object') return data as RawProfile
  return null
}

/**
 * Live roles adapter. Staff listing and role writes go through security-definer
 * RPCs that validate the caller's role server-side from auth.uid()/profiles.
 */
export function createSupabaseRolesAdminRpcDb(client: SupabaseClient): RolesAdminDb {
  return {
    async listUsers() {
      const { data, error } = await client.rpc('admin_list_profiles')
      if (error) return { users: [], error: mapAdminRpcError(error) }
      const users = ((data as RawProfile[] | null) ?? []).map(mapProfile)
      return { users }
    },

    async getUser(userId: string) {
      const { data, error } = await client.rpc('admin_get_profile', { p_user_id: userId })
      if (error) return { user: null, error: mapAdminRpcError(error) }
      const raw = firstRow(data)
      if (!raw) return { user: null }
      return { user: mapProfile(raw) }
    },

    async updateRole(userId: string, role: Role) {
      const { error } = await client.rpc('admin_update_role', {
        p_user_id: userId,
        p_role: role,
      })
      return error ? { error: mapAdminRpcError(error) } : {}
    },
  }
}
