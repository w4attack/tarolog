import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../../i18n/lang'
import SettingsOverlay from './SettingsOverlay'
import { ADMIN_DENSITY_KEY, ADMIN_INTERFACE_KEY, ADMIN_REDIRECT_KEY } from './adminPrefs'
import { FAVORITES_ICON_MODE_KEY } from '../displayPrefs'
import type { AdminApis } from './adminApis'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderOverlay(onClose = vi.fn(), onThemeToggle = vi.fn(), apis?: AdminApis) {
  render(
    <MemoryRouter>
      <LangProvider initialLang="en">
        <SettingsOverlay
          role="owner"
          apis={apis}
          adminTheme="dark"
          onAdminThemeChange={() => {}}
          onThemeToggle={onThemeToggle}
          onClose={onClose}
        />
      </LangProvider>
    </MemoryRouter>,
  )
  return { onClose, onThemeToggle }
}

describe('admin settings overlay (interface 1 reference)', () => {
  it('renders floating overlay with sidebar, search, breadcrumb and close', () => {
    const { onClose } = renderOverlay()
    expect(screen.getByTestId('admin-settings-overlay')).toBeTruthy()
    expect(screen.getByTestId('settings-search')).toBeTruthy()
    expect(screen.getByTestId('settings-breadcrumbs').textContent).toContain('General')
    expect(screen.getByTestId('settings-nav-appearance')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('filters sections with the search field', () => {
    renderOverlay()
    fireEvent.change(screen.getByTestId('settings-search'), { target: { value: 'pric' } })
    expect(screen.getByTestId('settings-nav-pricing')).toBeTruthy()
    expect(screen.queryByTestId('settings-nav-appearance')).toBeNull()
  })

  it('switches sections and changes interface, density, sync and theme', () => {
    const { onThemeToggle } = renderOverlay()
    fireEvent.click(screen.getByTestId('settings-nav-appearance'))
    expect(screen.getByTestId('settings-breadcrumbs').textContent).toContain('Appearance')

    fireEvent.change(screen.getByTestId('settings-interface'), { target: { value: 'v2' } })
    expect(window.localStorage.getItem(ADMIN_INTERFACE_KEY)).toBe('v2')
    fireEvent.change(screen.getByTestId('settings-density'), { target: { value: 'compact' } })
    expect(window.localStorage.getItem(ADMIN_DENSITY_KEY)).toBe('compact')
    fireEvent.click(screen.getByTestId('settings-sync-theme'))
    expect(screen.getByTestId('settings-sync-theme').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByTestId('settings-theme-toggle'))
    expect(onThemeToggle).toHaveBeenCalledTimes(1)
  })

  it('toggles redirect mode off by default and persists it; restore defaults resets prefs', () => {
    renderOverlay()
    const redirect = screen.getByTestId('settings-redirect-mode')
    expect(redirect.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(redirect)
    expect(window.localStorage.getItem(ADMIN_REDIRECT_KEY)).toBe('1')
    expect(redirect.getAttribute('aria-checked')).toBe('true')

    fireEvent.change(screen.getByTestId('settings-home-label'), { target: { value: 'brand' } })
    fireEvent.click(screen.getByTestId('settings-restore'))
    expect(window.localStorage.getItem(ADMIN_REDIRECT_KEY)).toBe('0')
    expect((screen.getByTestId('settings-home-label') as HTMLSelectElement).value).toBe('home')
  })

  it('loads and saves the post-login redirect target from the general pane', async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, target: 'profile' })
    const api = {
      get: vi.fn().mockResolvedValue({ target: 'home' as const }),
      save,
    }
    renderOverlay(vi.fn(), vi.fn(), { loginRedirectAdmin: api })
    const select = await screen.findByTestId('settings-login-redirect')
    expect((select as HTMLSelectElement).value).toBe('home')
    fireEvent.change(select, { target: { value: 'profile' } })
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith('profile', 'owner'))
    expect((await screen.findByTestId('settings-login-redirect-status')).textContent).toBe(
      'Saved',
    )
  })

  it('general pane edits display prefs (favorites icon)', () => {
    renderOverlay()
    fireEvent.change(screen.getByTestId('settings-favorites-icon'), {
      target: { value: 'bookmark' },
    })
    expect(window.localStorage.getItem(FAVORITES_ICON_MODE_KEY)).toBe('bookmark')
  })
})
