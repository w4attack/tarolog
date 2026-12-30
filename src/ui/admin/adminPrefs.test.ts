import { describe, it, expect, beforeEach } from 'vitest'
import {
  ADMIN_DENSITY_KEY,
  ADMIN_INTERFACE_KEY,
  ADMIN_REDIRECT_KEY,
  ADMIN_SYNC_THEME_KEY,
  ADMIN_THEME_KEY,
  DEFAULT_ADMIN_PREFS,
  getAdminDensity,
  getAdminInterface,
  getAdminPrefs,
  getAdminRedirectMode,
  getAdminSyncTheme,
  getAdminTheme,
  parseAdminDensity,
  parseAdminInterface,
  restoreDefaultAdminPrefs,
  setAdminDensity,
  setAdminInterface,
  setAdminRedirectMode,
  setAdminSyncTheme,
  setAdminTheme,
  subscribeAdminPrefs,
} from './adminPrefs'

beforeEach(() => window.localStorage.clear())

describe('admin preferences (localStorage)', () => {
  it('defaults: interface 1, comfortable density, overlay mode, dark admin theme, no sync', () => {
    expect(getAdminPrefs()).toEqual(DEFAULT_ADMIN_PREFS)
    expect(getAdminInterface()).toBe('v1')
    expect(getAdminDensity()).toBe('comfortable')
    expect(getAdminRedirectMode()).toBe(false)
    expect(getAdminTheme()).toBe('dark')
    expect(getAdminSyncTheme()).toBe(false)
  })

  it('persists every pref and survives invalid stored values', () => {
    setAdminInterface('v2')
    setAdminDensity('compact')
    setAdminRedirectMode(true)
    setAdminTheme('light')
    setAdminSyncTheme(true)
    expect(window.localStorage.getItem(ADMIN_INTERFACE_KEY)).toBe('v2')
    expect(window.localStorage.getItem(ADMIN_DENSITY_KEY)).toBe('compact')
    expect(window.localStorage.getItem(ADMIN_REDIRECT_KEY)).toBe('1')
    expect(window.localStorage.getItem(ADMIN_THEME_KEY)).toBe('light')
    expect(window.localStorage.getItem(ADMIN_SYNC_THEME_KEY)).toBe('1')
    expect(getAdminPrefs()).toEqual({
      interfaceVersion: 'v2',
      density: 'compact',
      redirectMode: true,
      themeAdmin: 'light',
      syncTheme: true,
    })

    window.localStorage.setItem(ADMIN_INTERFACE_KEY, 'v9')
    window.localStorage.setItem(ADMIN_DENSITY_KEY, 'huge')
    window.localStorage.setItem(ADMIN_THEME_KEY, 'neon')
    expect(getAdminInterface()).toBe('v1')
    expect(getAdminDensity()).toBe('comfortable')
    expect(getAdminTheme()).toBe('dark')
    expect(parseAdminInterface('v2')).toBe('v2')
    expect(parseAdminInterface('x')).toBeNull()
    expect(parseAdminDensity('focus')).toBe('focus')
    expect(parseAdminDensity('x')).toBeNull()
  })

  it('restoreDefaultAdminPrefs resets everything', () => {
    setAdminInterface('v2')
    setAdminDensity('focus')
    setAdminRedirectMode(true)
    setAdminTheme('light')
    setAdminSyncTheme(true)
    expect(restoreDefaultAdminPrefs()).toEqual(DEFAULT_ADMIN_PREFS)
    expect(getAdminPrefs()).toEqual(DEFAULT_ADMIN_PREFS)
  })

  it('notifies subscribers on change and unsubscribes cleanly', () => {
    let calls = 0
    const off = subscribeAdminPrefs(() => {
      calls += 1
    })
    setAdminDensity('compact')
    setAdminInterface('v2')
    expect(calls).toBe(2)
    off()
    setAdminTheme('light')
    expect(calls).toBe(2)
  })
})
