import { describe, it, expect, vi } from 'vitest'
import { AuthService, type AuthClient } from './auth'

function makeMockClient(overrides: Partial<AuthClient> = {}): AuthClient {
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
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    ...overrides,
  }
}

const EMAIL_MAX = 254
const PASSWORD_MIN = 6
const PASSWORD_MAX = 72
const MAX_EMAIL = 'a'.repeat(EMAIL_MAX - '@example.com'.length) + '@example.com'

describe('AuthService validation (T-913)', () => {
  it('trims the email before calling the client on signUp and signIn', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    await auth.signUp('  user@example.com  ', 'secret123')
    expect(client.signUp).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret123' })
    await auth.signIn('\tuser@example.com\n ', 'secret123')
    expect(client.signInWithPassword).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'secret123',
    })
  })

  it('rejects empty and whitespace email without calling the client', async () => {
    for (const email of ['', '   ', '\t\n']) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const up = await auth.signUp(email, 'secret123')
      const input = await auth.signIn(email, 'secret123')
      expect(up.ok).toBe(false)
      expect(up.error).toBeTruthy()
      expect(input.ok).toBe(false)
      expect(input.error).toBeTruthy()
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('rejects malformed emails without calling the client', async () => {
    const malformed = [
      'plainaddress',
      'a@b',
      '@example.com',
      'user@',
      'user@.com',
      'user@example.',
      'a b@example.com',
      'a@b c.com',
      'a@@example.com',
    ]
    for (const email of malformed) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const result = await auth.signIn(email, 'secret123')
      expect(result.ok).toBe(false)
      expect(result.error).toBeTruthy()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('accepts a 254-character email and rejects a 255-character email', async () => {
    expect(MAX_EMAIL).toHaveLength(EMAIL_MAX)
    const okClient = makeMockClient()
    const okAuth = new AuthService(okClient)
    expect((await okAuth.signUp(MAX_EMAIL, 'secret123')).ok).toBe(true)
    expect(okClient.signUp).toHaveBeenCalledTimes(1)

    const tooLong = 'a'.repeat(EMAIL_MAX - '@example.com'.length + 1) + '@example.com'
    expect(tooLong).toHaveLength(EMAIL_MAX + 1)
    const client = makeMockClient()
    const auth = new AuthService(client)
    const result = await auth.signUp(tooLong, 'secret123')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
    expect(client.signUp).not.toHaveBeenCalled()
  })

  it('enforces password minimum 6 on signUp', async () => {
    const short = makeMockClient()
    const shortAuth = new AuthService(short)
    expect((await shortAuth.signUp('user@example.com', 'a'.repeat(PASSWORD_MIN - 1))).ok).toBe(false)
    expect(short.signUp).not.toHaveBeenCalled()

    const ok = makeMockClient()
    const okAuth = new AuthService(ok)
    expect((await okAuth.signUp('user@example.com', 'a'.repeat(PASSWORD_MIN))).ok).toBe(true)
    expect(ok.signUp).toHaveBeenCalledTimes(1)
  })

  it('accepts a 72-character password and rejects a 73-character password on signUp and signIn', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    expect((await auth.signUp('user@example.com', 'a'.repeat(PASSWORD_MAX))).ok).toBe(true)
    expect((await auth.signIn('user@example.com', 'a'.repeat(PASSWORD_MAX))).ok).toBe(true)
    expect(client.signUp).toHaveBeenCalledTimes(1)
    expect(client.signInWithPassword).toHaveBeenCalledTimes(1)

    const tooLong = 'a'.repeat(PASSWORD_MAX + 1)
    expect((await auth.signUp('user@example.com', tooLong)).ok).toBe(false)
    expect((await auth.signIn('user@example.com', tooLong)).ok).toBe(false)
    expect(client.signUp).toHaveBeenCalledTimes(1)
    expect(client.signInWithPassword).toHaveBeenCalledTimes(1)
  })

  it('rejects a short password on signIn without calling the client', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    const result = await auth.signIn('user@example.com', 'a'.repeat(PASSWORD_MIN - 1))
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
    expect(client.signInWithPassword).not.toHaveBeenCalled()
  })

  it('rejects non-string email or password without calling the client', async () => {
    const cases: Array<[unknown, unknown]> = [
      [null, 'secret123'],
      [undefined, 'secret123'],
      [123, 'secret123'],
      ['user@example.com', null],
      ['user@example.com', undefined],
      ['user@example.com', 123456],
      ['user@example.com', {}],
    ]
    for (const [email, password] of cases) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const up = await auth.signUp(email as string, password as string)
      const input = await auth.signIn(email as string, password as string)
      expect(up.ok).toBe(false)
      expect(up.error).toBeTruthy()
      expect(input.ok).toBe(false)
      expect(input.error).toBeTruthy()
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('keeps the existing empty-fields and invalid-email messages', async () => {
    const auth = new AuthService(makeMockClient())
    expect(await auth.signUp('', 'secret123')).toEqual({
      ok: false,
      error: 'Email and password are required',
    })
    expect(await auth.signIn('not-an-email', 'secret123')).toEqual({
      ok: false,
      error: 'Enter a valid email address',
    })
  })
})
