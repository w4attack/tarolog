import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { isStaff, type Role, type RoleApi } from '../api/roles'

afterEach(cleanup)

function apiFor(role: Role | null, error?: string): RoleApi {
  return {
    getRole: () => Promise.resolve(error ? { role: null, error } : { role }),
  }
}

// Stable references so the guard's effect does not re-run every render.
const guestApi = apiFor(null)
const userApi = apiFor('user')
const ownerApi = apiFor('owner')
const adminApi = apiFor('admin')
const moderatorApi = apiFor('moderator')
const supportApi = apiFor('support')
const brokenApi = apiFor(null, 'network-down')
const pendingApi: RoleApi = { getRole: () => new Promise(() => {}) }

const STAFF_CASES: Array<[string, RoleApi]> = [
  ['owner', ownerApi],
  ['admin', adminApi],
  ['moderator', moderatorApi],
  ['support', supportApi],
]

function renderAt(path: string, roles?: RoleApi) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang="ru">
        <AppRoutes roles={roles} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('admin RBAC route guard (T-050)', () => {
  it('blocks a guest with 403', async () => {
    renderAt('/admin', guestApi)
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByText('Админ-панель')).toBeNull()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it("blocks a signed-in user with role 'user' with 403", async () => {
    renderAt('/admin', userApi)
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it.each(STAFF_CASES)('lets staff role %s into the admin shell', async (role, api) => {
    expect(isStaff(role as Role)).toBe(true)
    renderAt('/admin', api)
    expect(await screen.findByText('Админ-панель')).toBeTruthy()
    expect(screen.getByTestId('admin-nav')).toBeTruthy()
    expect(screen.queryByText('Доступ запрещён')).toBeNull()
  })

  it('fails closed when no role API is wired (default guest)', async () => {
    renderAt('/admin')
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it('fails closed when the role lookup errors', async () => {
    renderAt('/admin', brokenApi)
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it('shows a loading state while the role is being resolved', () => {
    renderAt('/admin', pendingApi)
    expect(screen.getByText('Загрузка…')).toBeTruthy()
    expect(screen.queryByText('Доступ запрещён')).toBeNull()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it('renders the admin home placeholder with nav items for staff', async () => {
    renderAt('/admin', adminApi)
    expect(await screen.findByTestId('admin-nav')).toBeTruthy()
    expect(screen.getByText('Главная')).toBeTruthy()
    expect(screen.getByText('Пользователи')).toBeTruthy()
    expect(screen.getByText('Статистика')).toBeTruthy()
    expect(screen.getByText('в разработке')).toBeTruthy()
  })

  it('shows 403 for nested admin routes to non-staff too', async () => {
    renderAt('/admin/users', userApi)
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByText('Пользователи')).toBeNull()
  })

  it('keeps non-admin routes working for guests (regression)', async () => {
    renderAt('/', guestApi)
    expect(await screen.findByText('Каталог раскладов')).toBeTruthy()
    expect(screen.queryByText('Доступ запрещён')).toBeNull()
  })
})

describe('wired admin pages (W2)', () => {
  it.each([
    ['/admin/roles', 'roles-page'],
    ['/admin/users', 'users-page'],
    ['/admin/grant', 'grant-page'],
    ['/admin/pricing', 'pricing-page'],
    ['/admin/stats', 'stats-page'],
  ])('renders the %s page for staff', async (path, testId) => {
    renderAt(path, adminApi)
    expect(await screen.findByTestId(testId)).toBeTruthy()
  })

  it('shows a grant link in the admin nav', async () => {
    renderAt('/admin', ownerApi)
    expect(await screen.findByTestId('admin-nav')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ручная выдача расклада' }).getAttribute('href')).toBe(
      '/admin/grant',
    )
  })

  it.each(['/admin/roles', '/admin/users', '/admin/grant', '/admin/pricing', '/admin/stats'])(
    'blocks a guest from %s with 403',
    async (path) => {
      renderAt(path, guestApi)
      expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
      expect(screen.queryByTestId(/-(page)$/)).toBeNull()
    },
  )
})

describe('wired admin pages (W3)', () => {
  it.each([
    ['/admin/content', 'content-page'],
    ['/admin/spreads', 'spreads-admin-page'],
    ['/admin/toggles', 'toggles-page'],
    ['/admin/transactions', 'transactions-page'],
  ])('renders the %s page for staff', async (path, testId) => {
    renderAt(path, adminApi)
    expect(await screen.findByTestId(testId)).toBeTruthy()
  })

  it('shows spreads and features links in the admin nav', async () => {
    renderAt('/admin', ownerApi)
    expect(await screen.findByTestId('admin-nav')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Расклады' }).getAttribute('href')).toBe(
      '/admin/spreads',
    )
    expect(screen.getByRole('link', { name: 'Функции' }).getAttribute('href')).toBe(
      '/admin/toggles',
    )
  })

  it.each(['/admin/content', '/admin/spreads', '/admin/toggles', '/admin/transactions'])(
    'blocks a guest from %s with 403',
    async (path) => {
      renderAt(path, guestApi)
      expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
      expect(screen.queryByTestId(/-(page)$/)).toBeNull()
    },
  )
})
