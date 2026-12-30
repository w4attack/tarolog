import { describe, it, expect, vi } from 'vitest'
import { AuthService, type AuthClient } from './auth'

function makeClient(overrides: Partial<AuthClient> = {}): AuthClient {
  return {
    signUp: vi.fn().mockResolvedValue({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    }),
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    }),
    ...overrides,
  }
}

describe('blocked account guard (AC-11.2)', () => {
  it('rejects a blocked username sign-in, clears the session and reports blocked', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockResolvedValue(true))
    const result = await auth.signInWithUsername('blocked_user', 'secret123')
    expect(result).toMatchObject({ ok: false, blocked: true })
    expect(client.signOut).toHaveBeenCalledTimes(1)
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('rejects a blocked email sign-in too', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockResolvedValue(true))
    const result = await auth.signIn('user@example.com', 'secret123')
    expect(result).toMatchObject({ ok: false, blocked: true })
    expect(client.signOut).toHaveBeenCalledTimes(1)
  })

  it('allows sign-in when the account is not blocked', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockResolvedValue(false))
    expect(await auth.signInWithUsername('active_user', 'secret123')).toEqual({ ok: true })
    expect(client.signOut).not.toHaveBeenCalled()
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('fails open when the blocked check errors (server RLS still protects data)', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockRejectedValue(new Error('offline')))
    expect(await auth.signInWithUsername('active_user', 'secret123')).toEqual({ ok: true })
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('drops a restored session when the account is blocked', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockResolvedValue(true))
    await auth.restore()
    expect(client.signOut).toHaveBeenCalledTimes(1)
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('restores an existing session when the account is active', async () => {
    const client = makeClient()
    const auth = new AuthService(client, vi.fn().mockResolvedValue(false))
    await auth.restore()
    expect(client.signOut).not.toHaveBeenCalled()
    expect(auth.getStatus()).toBe('signedIn')
  })
})
