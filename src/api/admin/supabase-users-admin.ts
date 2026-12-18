import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeRole } from '../roles'
import type { AdminUser, UsersAdminDb } from './usersAdmin'

interface RawProfile {
  id: string
  display_name?: string | null
  email?: string | null
  role?: unknown
  is_blocked?: boolean | null
  created_at?: string
}

/**
 * Supabase adapter for UsersAdminDb.
 * Reads profiles (id, display_name, role, is_blocked, created_at) and updates
 * is_blocked by id. Known live blocker: profiles has NO email column and RLS
 * allows only own-row access, so listing emails and staff writes need an
 * Owner-approved SQL helper (RPC/view). Mapping: email comes from an optional
 * `email` field when the backend provides it (e.g. via an RPC/view), otherwise
 * it is ''.
 */
export function createSupabaseUsersAdminDb(client: SupabaseClient): UsersAdminDb {
  return {
    async selectUsers() {
      const { data, error } = await client
        .from('profiles')
        .select('id, display_name, role, is_blocked, created_at')
      if (error) return { rows: [], error: error.message }
      const rows: AdminUser[] = ((data as RawProfile[] | null) ?? []).map((raw) => ({
        id: raw.id,
        displayName: raw.display_name ?? '',
        email: typeof raw.email === 'string' ? raw.email : '',
        role: normalizeRole(raw.role) ?? 'user',
        blocked: raw.is_blocked === true,
      }))
      return { rows }
    },

    async updateBlocked(userId, blocked) {
      const { error } = await client
        .from('profiles')
        .update({ is_blocked: blocked })
        .eq('id', userId)
      return error ? { error: error.message } : {}
    },
  }
}
