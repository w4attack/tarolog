import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { RoleApi } from '../api/roles'
import type { StarsAdminApi } from '../api/admin/starsAdmin'

afterEach(cleanup)

const ownerApi: RoleApi = { getRole: () => Promise.resolve({ role: 'owner' }) }

function renderAdmin(path: string, starsAdmin?: StarsAdminApi) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang="en">
        <AppRoutes roles={ownerApi} adminApis={{ starsAdmin }} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('admin stars route wiring (T-961)', () => {
  it('links to /admin/stars in the admin nav', async () => {
    renderAdmin('/admin')
    expect(await screen.findByTestId('admin-nav')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Stars' }).getAttribute('href')).toBe('/admin/stars')
  })

  it('renders the stars page for staff', async () => {
    const api: StarsAdminApi = {
      listUsers: vi.fn().mockResolvedValue({ rows: [] }),
      issue: vi.fn().mockResolvedValue({ balance: 0 }),
      adjust: vi.fn().mockResolvedValue({ balance: 0 }),
    }
    renderAdmin('/admin/stars', api)
    expect(await screen.findByTestId('stars-page')).toBeTruthy()
  })
})
