import { describe, it, expect, vi } from 'vitest'
import {
  AuthService,
  AUTH_USERNAME_MAX,
  AUTH_USERNAME_MIN,
  normalizeUsername,
  usernameToEmail,
  type AuthClient,
} from './auth'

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

const PASSWORD_MIN = 6
const PASSWORD_MAX = 72

describe('username auth helpers', () => {
  it('normalizes usernames (trim + lowercase)', () => {
    expect(normalizeUsername('  Tarot_User  ')).toBe('tarot_user')
    expect(normalizeUsername('ABC')).toBe('abc')
    expect(normalizeUsername('')).toBe('')
  })

  it('maps a username to a deterministic internal auth email', () => {
    expect(usernameToEmail('  Tarot_User ')).toBe('tarot_user@tarolog.local')
    expect(usernameToEmail('abc')).toBe('abc@tarolog.local')
  })

  it('exports the username length bounds', () => {
    expect(AUTH_USERNAME_MIN).toBe(3)
    expect(AUTH_USERNAME_MAX).toBe(24)
  })
})

describe('AuthService username sign-up / sign-in', () => {
  it('signUpWithUsername signs up with the mapped email and signs in', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    const result = await auth.signUpWithUsername('  Tarot_User  ', 'secret123')
    expect(client.signUp).toHaveBeenCalledWith({
      email: 'tarot_user@tarolog.local',
      password: 'secret123',
    })
    expect(result.ok).toBe(true)
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('signInWithUsername signs in with the mapped email', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    const result = await auth.signInWithUsername('Tarot_User', 'secret123')
    expect(client.signInWithPassword).toHaveBeenCalledWith({
      email: 'tarot_user@tarolog.local',
      password: 'secret123',
    })
    expect(result.ok).toBe(true)
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('accepts 3-character and 24-character usernames', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    const min = 'a'.repeat(AUTH_USERNAME_MIN)
    const max = 'b'.repeat(AUTH_USERNAME_MAX)
    expect((await auth.signUpWithUsername(min, 'secret123')).ok).toBe(true)
    expect((await auth.signInWithUsername(max, 'secret123')).ok).toBe(true)
    expect(client.signUp).toHaveBeenCalledWith({ email: `${min}@tarolog.local`, password: 'secret123' })
    expect(client.signInWithPassword).toHaveBeenCalledWith({
      email: `${max}@tarolog.local`,
      password: 'secret123',
    })
  })

  it('rejects empty username or password without calling the client', async () => {
    const cases: Array<[string, string]> = [
      ['', 'secret123'],
      ['   ', 'secret123'],
      ['user_name', ''],
      ['', ''],
    ]
    for (const [username, password] of cases) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const up = await auth.signUpWithUsername(username, password)
      const input = await auth.signInWithUsername(username, password)
      expect(up.ok).toBe(false)
      expect(up.error).toBeTruthy()
      expect(input.ok).toBe(false)
      expect(input.error).toBeTruthy()
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('rejects invalid usernames without calling the client', async () => {
    const invalid = [
      'ab',
      'a'.repeat(AUTH_USERNAME_MAX + 1),
      'user-name',
      'user name',
      'user.name',
      'user@example.com',
      'пользователь',
      'user!',
      'user/name',
    ]
    for (const username of invalid) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const up = await auth.signUpWithUsername(username, 'secret123')
      const input = await auth.signInWithUsername(username, 'secret123')
      expect(up.ok).toBe(false)
      expect(up.error).toBeTruthy()
      expect(input.ok).toBe(false)
      expect(input.error).toBeTruthy()
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('rejects non-string username or password without calling the client', async () => {
    const cases: Array<[unknown, unknown]> = [
      [null, 'secret123'],
      [undefined, 'secret123'],
      [123, 'secret123'],
      ['user_name', null],
      ['user_name', undefined],
      ['user_name', 123456],
      ['user_name', {}],
    ]
    for (const [username, password] of cases) {
      const client = makeMockClient()
      const auth = new AuthService(client)
      const up = await auth.signUpWithUsername(username as string, password as string)
      const input = await auth.signInWithUsername(username as string, password as string)
      expect(up.ok).toBe(false)
      expect(up.error).toBeTruthy()
      expect(input.ok).toBe(false)
      expect(input.error).toBeTruthy()
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('enforces password bounds for username sign-up and sign-in', async () => {
    const client = makeMockClient()
    const auth = new AuthService(client)
    expect((await auth.signUpWithUsername('user_name', 'a'.repeat(PASSWORD_MIN - 1))).ok).toBe(false)
    expect((await auth.signInWithUsername('user_name', 'a'.repeat(PASSWORD_MIN - 1))).ok).toBe(
      false,
    )
    expect(client.signUp).not.toHaveBeenCalled()
    expect(client.signInWithPassword).not.toHaveBeenCalled()

    expect((await auth.signUpWithUsername('user_name', 'a'.repeat(PASSWORD_MAX))).ok).toBe(true)
    expect((await auth.signInWithUsername('user_name', 'a'.repeat(PASSWORD_MAX))).ok).toBe(true)

    const tooLong = 'a'.repeat(PASSWORD_MAX + 1)
    expect((await auth.signUpWithUsername('user_name', tooLong)).ok).toBe(false)
    expect((await auth.signInWithUsername('user_name', tooLong)).ok).toBe(false)
    expect(client.signUp).toHaveBeenCalledTimes(1)
    expect(client.signInWithPassword).toHaveBeenCalledTimes(1)
  })

  it('surfaces API errors and stays signed out', async () => {
    const client = makeMockClient({
      signUp: vi.fn().mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'User already registered' },
      }),
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      }),
    })
    const auth = new AuthService(client)
    const up = await auth.signUpWithUsername('user_name', 'secret123')
    expect(up).toEqual({ ok: false, error: 'User already registered' })
    expect(auth.getStatus()).toBe('signedOut')
    const input = await auth.signInWithUsername('user_name', 'wrongpass')
    expect(input).toEqual({ ok: false, error: 'Invalid login credentials' })
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('returns needsConfirmation when sign-up has no session', async () => {
    const client = makeMockClient({
      signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null }),
    })
    const auth = new AuthService(client)
    const result = await auth.signUpWithUsername('user_name', 'secret123')
    expect(result).toEqual({ ok: true, needsConfirmation: true })
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('turns thrown client errors into a readable message', async () => {
    const client = makeMockClient({
      signUp: vi.fn().mockRejectedValue(new Error('offline')),
      signInWithPassword: vi.fn().mockRejectedValue(new Error('offline')),
    })
    const auth = new AuthService(client)
    expect(await auth.signUpWithUsername('user_name', 'secret123')).toEqual({
      ok: false,
      error: 'offline',
    })
    expect(await auth.signInWithUsername('user_name', 'secret123')).toEqual({
      ok: false,
      error: 'offline',
    })
  })
})
