import { describe, it, expect, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  THEME_STORAGE_KEY,
  applyInitialTheme,
  applyTheme,
  getStoredTheme,
  getSystemTheme,
  parseThemeMode,
  resolveTheme,
  storeTheme,
} from './theme'

afterEach(() => {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

function stubMatchMedia(matches: boolean | undefined) {
  if (matches === undefined) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    return
  }
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockReturnValue({ matches }),
  })
}

describe('theme storage and resolution (T-060)', () => {
  it('never-stored guest theme defaults to system', () => {
    expect(getStoredTheme()).toBe('system')
  })

  it('reads persisted explicit theme', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(getStoredTheme()).toBe('dark')
  })

  it('treats an unknown or corrupt stored value as system', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'blue')
    expect(getStoredTheme()).toBe('system')
  })

  it('survives unavailable localStorage on read and write', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(getStoredTheme()).toBe('system')
    expect(() => storeTheme('light')).not.toThrow()
    getItem.mockRestore()
    setItem.mockRestore()
  })

  it('persists a chosen theme', () => {
    storeTheme('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(getStoredTheme()).toBe('light')
  })

  it('validates theme mode values', () => {
    expect(parseThemeMode('light')).toBe('light')
    expect(parseThemeMode('dark')).toBe('dark')
    expect(parseThemeMode('system')).toBe('system')
    expect(parseThemeMode('neon')).toBeNull()
    expect(parseThemeMode(null)).toBeNull()
    expect(parseThemeMode(undefined)).toBeNull()
  })

  it('resolves system mode from the OS preference (AC-18.2)', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark')
    expect(resolveTheme('system', 'light')).toBe('light')
  })

  it('explicit light/dark overrides the OS preference', () => {
    expect(resolveTheme('light', 'dark')).toBe('light')
    expect(resolveTheme('dark', 'light')).toBe('dark')
  })

  it('getSystemTheme honors prefers-color-scheme: dark', () => {
    stubMatchMedia(true)
    expect(getSystemTheme()).toBe('dark')
    stubMatchMedia(false)
    expect(getSystemTheme()).toBe('light')
  })

  it('getSystemTheme falls back to light when matchMedia is unavailable', () => {
    stubMatchMedia(undefined)
    expect(getSystemTheme()).toBe('light')
  })

  it('applyTheme writes the resolved theme onto the document element', () => {
    applyTheme('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    applyTheme('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('applyInitialTheme applies the stored choice synchronously before render', () => {
    stubMatchMedia(false)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(applyInitialTheme()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('applyInitialTheme follows the OS preference on a first visit', () => {
    stubMatchMedia(true)
    expect(applyInitialTheme()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('index.html sets data-theme in a blocking head script before the app module (no flash)', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/)
    expect(scriptMatch).not.toBeNull()
    const script = scriptMatch![1]
    expect(script).toContain(THEME_STORAGE_KEY)
    expect(script).toContain('prefers-color-scheme')
    expect(script).toContain('data-theme')
    const scriptIdx = html.indexOf(script)
    const headEndIdx = html.indexOf('</head>')
    const moduleIdx = html.indexOf('/src/main.tsx')
    expect(scriptIdx).toBeGreaterThan(-1)
    expect(scriptIdx).toBeLessThan(headEndIdx)
    expect(headEndIdx).toBeLessThan(moduleIdx)
  })
})
