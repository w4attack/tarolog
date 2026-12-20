import type { SupabaseClient } from '@supabase/supabase-js'

export const DISPLAY_NAME_MAX = 80

/** Turn a thrown client/network error into a readable message (spec §9 offline edge). */
function messageOf(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : 'network-error'
}

export interface ProfileApi {
  getProfile(): Promise<{ profile?: { displayName: string }; error?: string }>
  setDisplayName(displayName: string): Promise<{ error?: string }>
}

/** Supabase adapter: reads/writes the signed-in user's own profile fields (RLS). */
export function createSupabaseProfileApi(client: SupabaseClient): ProfileApi {
  async function currentUserId(): Promise<{ id?: string; error?: string }> {
    const { data, error } = await client.auth.getUser()
    if (error) return { error: error.message }
    if (!data.user) return { error: 'not-signed-in' }
    return { id: data.user.id }
  }

  return {
    async getProfile() {
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { data, error: dbError } = await client
          .from('profiles')
          .select('display_name')
          .eq('id', id)
          .maybeSingle()
        if (dbError) return { error: dbError.message }
        const raw = (data as { display_name?: unknown } | null)?.display_name
        const displayName = typeof raw === 'string' ? raw : ''
        return { profile: { displayName } }
      } catch (err) {
        return { error: messageOf(err) }
      }
    },

    async setDisplayName(displayName: string) {
      const trimmed = displayName.trim()
      if (trimmed.length > DISPLAY_NAME_MAX) return { error: 'display-name-too-long' }
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { error: dbError } = await client
          .from('profiles')
          .update({ display_name: trimmed })
          .eq('id', id)
        return dbError ? { error: dbError.message } : {}
      } catch (err) {
        return { error: messageOf(err) }
      }
    },
  }
}
