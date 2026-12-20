import type { SupabaseClient } from '@supabase/supabase-js'
import { parseLang, type Lang } from '../i18n/lang'

/** Turn a thrown client/network error into a readable message (spec §9 offline edge). */
function messageOf(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : 'network-error'
}

/** Small mockable port for the per-account language setting (profiles.language). */
export interface LanguageApi {
  getLanguage(): Promise<{ language?: Lang; error?: string }>
  setLanguage(language: Lang): Promise<{ error?: string }>
}

/** Supabase adapter: reads/writes the signed-in user's own profile language (RLS). */
export function createSupabaseLanguageApi(client: SupabaseClient): LanguageApi {
  async function currentUserId(): Promise<{ id?: string; error?: string }> {
    const { data, error } = await client.auth.getUser()
    if (error) return { error: error.message }
    if (!data.user) return { error: 'not-signed-in' }
    return { id: data.user.id }
  }

  return {
    async getLanguage() {
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { data, error: dbError } = await client
          .from('profiles')
          .select('language')
          .eq('id', id)
          .maybeSingle()
        if (dbError) return { error: dbError.message }
        const language = parseLang((data as { language?: unknown } | null)?.language)
        return language ? { language } : {}
      } catch (err) {
        return { error: messageOf(err) }
      }
    },

    async setLanguage(language: Lang) {
      if (!parseLang(language)) return { error: 'invalid-language' }
      try {
        const { id, error } = await currentUserId()
        if (error || !id) return { error: error ?? 'not-signed-in' }
        const { error: dbError } = await client
          .from('profiles')
          .update({ language })
          .eq('id', id)
        return dbError ? { error: dbError.message } : {}
      } catch (err) {
        return { error: messageOf(err) }
      }
    },
  }
}
