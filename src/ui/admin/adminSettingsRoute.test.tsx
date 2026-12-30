import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../../i18n/lang'
import { AppRoutes } from '../../App'
import type { RoleApi } from '../../api/roles'
import { ADMIN_REDIRECT_KEY, restoreDefaultAdminPrefs } from './adminPrefs'

const ownerApi: RoleApi = { getRole: () => Promise.resolve({ role: 'owner' }) }

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderAdmin() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <LangProvider initialLang="en">
        <AppRoutes roles={ownerApi} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('admin settings gear and redirect mode', () => {
  it('opens the floating settings overlay by default without changing the route', async () => {
    renderAdmin()
    const gear = await screen.findByTestId('admin-settings-gear')
    fireEvent.click(gear)
    expect(screen.getByTestId('admin-settings-overlay')).toBeTruthy()
    expect(screen.queryByTestId('admin-settings-page')).toBeNull()
    fireEvent.click(screen.getByTestId('settings-close'))
    expect(screen.queryByTestId('admin-settings-overlay')).toBeNull()
  })

  it('opens /admin/settings page when redirect mode is enabled', async () => {
    restoreDefaultAdminPrefs()
    window.localStorage.setItem(ADMIN_REDIRECT_KEY, '1')
    renderAdmin()
    const gear = await screen.findByTestId('admin-settings-gear')
    fireEvent.click(gear)
    expect(screen.getByTestId('admin-settings-page')).toBeTruthy()
    expect(screen.queryByTestId('admin-settings-overlay')).toBeNull()
  })

  it('has an admin theme toggle button separate from the site header', async () => {
    renderAdmin()
    const btn = await screen.findByTestId('admin-theme-toggle')
    const before = document.documentElement.getAttribute('data-theme')
    expect(before).toBe('dark')
    fireEvent.click(btn)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})
