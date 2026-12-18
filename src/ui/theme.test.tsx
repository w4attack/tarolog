import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { ThemeProvider } from '../theme/ThemeProvider'
import { THEME_STORAGE_KEY } from '../theme/theme'
import type { ThemeApi } from '../api/theme'

const originalMatchMedia = window.matchMedia

type Listener = () => void

interface MatchMediaMock {
  setDark(next: boolean): void
  matchMedia: ReturnType<typeof vi.fn>
}

function installMatchMedia(dark: boolean): MatchMediaMock {
  const listeners = new Set<Listener>()
  const mql = {
    matches: dark,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: (_type: string, listener: Listener) => {
      listeners.add(listener)
    },
    removeEventListener: (_type: string, listener: Listener) => {
      listeners.delete(listener)
    },
    addListener: (listener: Listener) => {
      listeners.add(listener)
    },
    removeListener: (listener: Listener) => {
      listeners.delete(listener)
    },
    dispatchEvent: () => true,
  }
  const matchMedia = vi.fn().mockReturnValue(mql)
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMedia,
  })
  return {
    matchMedia,
    setDark(next: boolean) {
      mql.matches = next
      for (const listener of [...listeners]) listener()
    },
  }
}

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  })
})

function makeThemeApi(overrides: Partial<ThemeApi> = {}): ThemeApi {
  return {
    getTheme: vi.fn().mockResolvedValue({}),
    setTheme: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function renderApp(options: {
  theme?: ThemeApi
  signedIn?: boolean
  lang?: 'ru' | 'en'
} = {}) {
  const { theme, signedIn = false, lang = 'ru' } = options
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LangProvider initialLang={lang}>
        <AppRoutes theme={theme} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('theme UI and persistence (T-060)', () => {
  it('defaults to the OS preference on first visit: dark (AC-18.2)', () => {
    installMatchMedia(true)
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(screen.getByTestId('theme-toggle').textContent).toBe('Светлая')
  })

  it('defaults to the OS preference on first visit: light (AC-18.2)', () => {
    installMatchMedia(false)
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(screen.getByTestId('theme-toggle').textContent).toBe('Тёмная')
  })

  it('restores a persisted theme instead of the OS preference', () => {
    installMatchMedia(false)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('toggle updates the whole UI instantly and persists (AC-18.1)', () => {
    installMatchMedia(false)
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(screen.getByTestId('theme-toggle').textContent).toBe('Светлая')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(screen.getByTestId('theme-toggle').textContent).toBe('Тёмная')
  })

  it('a fresh mount after a toggle keeps the chosen theme', () => {
    const media = installMatchMedia(true)
    const first = renderApp()
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    first.unmount()
    media.setDark(true)
    document.documentElement.removeAttribute('data-theme')
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('follows OS changes live while the mode is system', () => {
    const media = installMatchMedia(false)
    renderApp()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    act(() => media.setDark(true))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    act(() => media.setDark(false))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('loads the account theme when signed in and applies it over localStorage', async () => {
    installMatchMedia(false)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    const api = makeThemeApi({
      getTheme: vi.fn().mockResolvedValue({ theme: 'dark' }),
    })
    renderApp({ theme: api, signedIn: true })
    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark'),
    )
    expect(api.getTheme).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('saves the chosen theme to the account when signed in', async () => {
    installMatchMedia(false)
    const api = makeThemeApi()
    renderApp({ theme: api, signedIn: true })
    fireEvent.click(screen.getByTestId('theme-toggle'))
    await waitFor(() => expect(api.setTheme).toHaveBeenCalledWith('dark'))
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    await waitFor(() => expect(api.setTheme).toHaveBeenCalledWith('light'))
  })

  it('does not call the account API for a guest', () => {
    installMatchMedia(false)
    const api = makeThemeApi()
    renderApp({ theme: api, signedIn: false })
    expect(api.getTheme).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(api.setTheme).not.toHaveBeenCalled()
  })

  it('a failing account API does not break local theme switching', async () => {
    installMatchMedia(false)
    const api = makeThemeApi({
      getTheme: vi.fn().mockResolvedValue({ error: 'offline' }),
      setTheme: vi.fn().mockResolvedValue({ error: 'offline' }),
    })
    renderApp({ theme: api, signedIn: true })
    await waitFor(() => expect(api.getTheme).toHaveBeenCalled())
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    await waitFor(() => expect(api.setTheme).toHaveBeenCalledWith('dark'))
  })

  it('shows RU labels in Russian UI', () => {
    installMatchMedia(true)
    renderApp({ lang: 'ru' })
    const toggle = screen.getByTestId('theme-toggle')
    expect(toggle.getAttribute('aria-label')).toBe('Сменить тему')
    expect(toggle.textContent).toBe('Светлая')
  })

  it('shows EN labels in English UI', () => {
    installMatchMedia(true)
    renderApp({ lang: 'en' })
    const toggle = screen.getByTestId('theme-toggle')
    expect(toggle.getAttribute('aria-label')).toBe('Switch theme')
    expect(toggle.textContent).toBe('Light')
  })

  it('does not overwrite a fresh toggle with a late account load', async () => {
    installMatchMedia(false)
    let resolveAccount: (value: { theme?: 'system' | 'light' | 'dark' }) => void = () => {}
    const pending = new Promise<{ theme?: 'system' | 'light' | 'dark' }>((resolve) => {
      resolveAccount = resolve
    })
    const api = makeThemeApi({ getTheme: vi.fn().mockReturnValue(pending) })
    renderApp({ theme: api, signedIn: true })
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    await act(async () => {
      resolveAccount({ theme: 'light' })
      await pending
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('ThemeProvider works standalone and cleans up the OS listener', () => {
    const media = installMatchMedia(false)
    const view = render(
      <ThemeProvider>
        <span>child</span>
      </ThemeProvider>,
    )
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    act(() => media.setDark(true))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    view.unmount()
    act(() => media.setDark(false))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('global CSS defines light and dark variable sets and OS fallback', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/ui/theme.css'), 'utf8')
    expect(css).toContain('--bg:')
    expect(css).toContain('--fg:')
    expect(css).toContain("data-theme='dark'")
    expect(css).toContain('prefers-color-scheme: dark')
    expect(css).toContain('var(--bg)')
    expect(css).toContain('var(--fg)')
  })
})
