import { describe, it, expect } from 'vitest'
import {
  DEFAULT_LOGIN_REDIRECT,
  LOGIN_REDIRECT_CONFIG_KEY,
  LoginRedirectService,
  loginRedirectPath,
  parseLoginRedirect,
  type LoginRedirectDb,
} from './loginRedirect'

function memoryDb(initial: unknown): LoginRedirectDb & { value: unknown } {
  const db = {
    value: initial,
    async selectAppConfig() {
      return { value: db.value }
    },
    async upsertAppConfig(key: string, value: unknown) {
      if (key !== LOGIN_REDIRECT_CONFIG_KEY) return { error: 'wrong-key' }
      db.value = value
      return {}
    },
  }
  return db
}

describe('login redirect setting', () => {
  it('defaults to home and maps targets to routes', () => {
    expect(DEFAULT_LOGIN_REDIRECT).toBe('home')
    expect(parseLoginRedirect(null)).toBe('home')
    expect(parseLoginRedirect('nope')).toBe('home')
    expect(parseLoginRedirect('profile')).toBe('profile')
    expect(loginRedirectPath(undefined)).toBe('/')
    expect(loginRedirectPath('home')).toBe('/')
    expect(loginRedirectPath('profile')).toBe('/profile')
    expect(loginRedirectPath('history')).toBe('/history')
    expect(loginRedirectPath('favorites')).toBe('/favorites')
    expect(loginRedirectPath('consultant')).toBe('/consultant')
  })

  it('reads and saves the target for owner/admin only', async () => {
    const db = memoryDb('home')
    const service = new LoginRedirectService(db, 'owner')
    expect(await service.get()).toEqual({ target: 'home' })
    expect(await service.save('profile', 'admin')).toEqual({ ok: true, target: 'profile' })
    expect(db.value).toBe('profile')
    expect(await service.get()).toEqual({ target: 'profile' })
    expect((await service.save('history', 'moderator')).ok).toBe(false)
    expect((await service.save('history', 'user')).ok).toBe(false)
    expect((await service.save('history', null)).ok).toBe(false)
    expect((await service.save('admin' as never, 'owner')).ok).toBe(false)
  })
})
