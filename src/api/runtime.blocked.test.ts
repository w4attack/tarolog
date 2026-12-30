import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAuthService } from './runtime'

function runtimeClient(profile: { is_blocked: boolean } | null): {
  client: SupabaseClient
  signOut: ReturnType<typeof vi.fn>
} {
  const signOut = vi.fn().mockResolvedValue({ error: null })
  const maybeSingle = vi.fn().mockResolvedValue({ data: profile, error: null })
  const eq = vi.fn(() => ({ maybeSingle }))
  const select = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ select }))
  const client = {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
        error: null,
      }),
      signOut,
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
    },
    from,
  } as unknown as SupabaseClient
  return { client, signOut }
}

describe('live auth service blocked-account gate (AC-11.2)', () => {
  it('rejects sign-in when the profile row is blocked and signs out', async () => {
    const { client, signOut } = runtimeClient({ is_blocked: true })
    const auth = createAuthService(client)
    const result = await auth.signInWithUsername('blocked_user', 'secret123')
    expect(result).toMatchObject({ ok: false, blocked: true })
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('allows sign-in when the profile row is not blocked', async () => {
    const { client, signOut } = runtimeClient({ is_blocked: false })
    const auth = createAuthService(client)
    expect(await auth.signInWithUsername('active_user', 'secret123')).toEqual({ ok: true })
    expect(signOut).not.toHaveBeenCalled()
    expect(auth.getStatus()).toBe('signedIn')
  })
})
