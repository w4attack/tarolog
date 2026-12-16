import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** Build a Supabase client from explicit values (used by tests and env loader). */
export function createSupabaseClient(url: string, anonKey: string): SupabaseClient {
  if (!url.trim()) throw new Error('Missing VITE_SUPABASE_URL')
  if (!anonKey.trim()) throw new Error('Missing VITE_SUPABASE_ANON_KEY')
  return createClient(url, anonKey)
}

/** Build the app client from Vite env (.env, never committed). */
export function createClientFromEnv(): SupabaseClient {
  return createSupabaseClient(
    import.meta.env.VITE_SUPABASE_URL ?? '',
    import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  )
}
