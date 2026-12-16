import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuthService, type AuthClient, type AuthStatus } from './auth'

function makeMockClient(overrides: Partial<AuthClient> = {}): AuthClient {
  return {
    signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    ...overrides,
  }
}

describe('auth service (T-021)', () => {
  let client: AuthClient
  let auth: AuthService

  beforeEach(() => {
    client = makeMockClient()
    auth = new AuthService(client)
  })

  it('starts in unknown state', () => {
    expect(auth.getStatus()).toBe('unknown')
  })

  it('signUp calls the client with email and password, then signs in', async () => {
    const result = await auth.signUp('user@example.com', 'secret123')
    expect(client.signUp).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret123' })
    expect(result.ok).toBe(true)
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('signUp reports API errors and stays signed out', async () => {
    client.signUp = vi.fn().mockResolvedValue({ data: { user: null, session: null }, error: { message: 'User already registered' } })
    const result = await auth.signUp('user@example.com', 'secret123')
    expect(result.ok).toBe(false)
    expect(result.error).toBe('User already registered')
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('signUp without session (email confirmation) succeeds but stays signed out', async () => {
    client.signUp = vi.fn().mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null })
    const result = await auth.signUp('user@example.com', 'secret123')
    expect(result.ok).toBe(true)
    expect(result.needsConfirmation).toBe(true)
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('rejects empty fields without calling the client', async () => {
    const result = await auth.signUp('', '')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
    expect(client.signUp).not.toHaveBeenCalled()
  })

  it('signIn with valid credentials moves signedOut -> signedIn', async () => {
    expect(auth.getStatus()).toBe('unknown')
    const result = await auth.signIn('user@example.com', 'secret123')
    expect(client.signInWithPassword).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret123' })
    expect(result.ok).toBe(true)
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('wrong password surfaces a readable error and stays signed out', async () => {
    client.signInWithPassword = vi.fn().mockResolvedValue({ data: { user: null, session: null }, error: { message: 'Invalid login credentials' } })
    const result = await auth.signIn('user@example.com', 'wrong')
    expect(result.ok).toBe(false)
    expect(result.error).toBe('Invalid login credentials')
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('signIn rejects empty fields without calling the client', async () => {
    const result = await auth.signIn('  ', 'x')
    expect(result.ok).toBe(false)
    expect(client.signInWithPassword).not.toHaveBeenCalled()
  })

  it('signOut moves signedIn -> signedOut and calls the client', async () => {
    await auth.signIn('user@example.com', 'secret123')
    const result = await auth.signOut()
    expect(client.signOut).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(true)
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('restore() reflects an existing session (signedIn) or none (signedOut)', async () => {
    client.getSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null })
    await auth.restore()
    expect(auth.getStatus()).toBe('signedIn')

    const auth2 = new AuthService(makeMockClient())
    await auth2.restore()
    expect(auth2.getStatus()).toBe('signedOut')
  })

  it('notifies subscribers on status changes', async () => {
    const seen: AuthStatus[] = []
    auth.subscribe((s) => seen.push(s))
    await auth.signIn('user@example.com', 'secret123')
    await auth.signOut()
    expect(seen).toEqual(['signedIn', 'signedOut'])
  })

  it('unsubscribed listeners stop receiving updates', async () => {
    const seen: AuthStatus[] = []
    const off = auth.subscribe((s) => seen.push(s))
    off()
    await auth.signIn('user@example.com', 'secret123')
    expect(seen).toEqual([])
  })

  it('full session lifecycle: unknown -> signedIn -> signedOut', async () => {
    await auth.restore()
    await auth.signIn('user@example.com', 'secret123')
    expect(auth.getStatus()).toBe('signedIn')
    await auth.signOut()
    expect(auth.getStatus()).toBe('signedOut')
  })
})
