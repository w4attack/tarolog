import { describe, it, expect } from 'vitest'
import { createSupabaseClient } from './client'
import type { AuthClient } from './auth'

// happy-dom does not expose WebSocket; Supabase realtime needs a constructor.
if (typeof globalThis.WebSocket === 'undefined') {
  class StubWebSocket {
    close() {}
    send() {}
    addEventListener() {}
    removeEventListener() {}
  }
  ;(globalThis as Record<string, unknown>).WebSocket = StubWebSocket
}

describe('supabase client (T-021)', () => {
  it('creates a client with the auth methods we use', () => {
    const client = createSupabaseClient('https://example.supabase.co', 'test-anon-key')
    expect(typeof client.auth.signUp).toBe('function')
    expect(typeof client.auth.signInWithPassword).toBe('function')
    expect(typeof client.auth.signOut).toBe('function')
    expect(typeof client.auth.getSession).toBe('function')
  })

  it('the real auth client satisfies our AuthClient interface', () => {
    const client = createSupabaseClient('https://example.supabase.co', 'test-anon-key')
    const authClient: AuthClient = client.auth
    expect(authClient).toBe(client.auth)
  })

  it('throws a readable error when env values are missing', () => {
    expect(() => createSupabaseClient('', 'key')).toThrow(/VITE_SUPABASE_URL/)
    expect(() => createSupabaseClient('https://x.supabase.co', '')).toThrow(/VITE_SUPABASE_ANON_KEY/)
  })
})
