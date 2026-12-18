import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import type { Role } from '../../api/roles'
import type { AdminUser, RolesAdminApi } from '../../api/admin/rolesAdmin'
import RolesPage from './RolesPage'

afterEach(cleanup)

const USERS: AdminUser[] = [
  { id: 'u-owner', displayName: 'Olga Owner', email: 'olga@example.test', role: 'owner' },
  { id: 'u-admin', displayName: 'Alex Admin', email: 'alex@example.test', role: 'admin' },
  { id: 'u-admin2', displayName: 'Anna Admin', email: 'anna@example.test', role: 'admin' },
  { id: 'u-mod', displayName: 'Max Moderator', email: 'max@example.test', role: 'moderator' },
  { id: 'u-support', displayName: 'Sara Support', email: 'sara@example.test', role: 'support' },
  { id: 'u-user', displayName: 'Ivan User', email: 'ivan@example.test', role: 'user' },
]

function makeApi(overrides: Partial<RolesAdminApi> = {}) {
  const api: RolesAdminApi = {
    listUsers: vi.fn().mockResolvedValue({ users: USERS }),
    assignRole: vi.fn().mockImplementation(async (userId: string, role: Role) => ({
      ok: true,
      user: { ...USERS.find((u) => u.id === userId)!, role },
    })),
    revokeRole: vi.fn().mockImplementation(async (userId: string) => ({
      ok: true,
      user: { ...USERS.find((u) => u.id === userId)!, role: 'user' as Role },
    })),
    ...overrides,
  }
  return api
}

function renderPage(options: {
  api?: RolesAdminApi
  currentRole?: Role | null
  currentUserId?: string
  lang?: Lang
} = {}) {
  const { api, currentRole = 'owner', currentUserId = 'u-owner', lang = 'ru' } = options
  return render(
    <MemoryRouter initialEntries={['/admin/roles']}>
      <LangProvider initialLang={lang}>
        <RolesPage
          api={api}
          currentRole={currentRole}
          currentUserId={currentUserId}
        />
      </LangProvider>
    </MemoryRouter>,
  )
}

function actionIds(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[data-testid^="role-assign-"], [data-testid^="role-revoke-"]'))
    .map((el) => el.getAttribute('data-testid') ?? '')
    .sort()
}

describe('RolesPage: states and safe defaults (T-051)', () => {
  it('renders the root and a loading state while users load', () => {
    const api = makeApi({ listUsers: vi.fn(() => new Promise<never>(() => {})) })
    renderPage({ api })
    expect(screen.getByTestId('roles-page')).toBeTruthy()
    expect(screen.getByTestId('roles-loading').textContent).toContain('Загрузка')
  })

  it('renders a readable localized error when no API is injected (RU)', () => {
    renderPage({})
    expect(screen.getByTestId('roles-page')).toBeTruthy()
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Сервис ролей недоступен')
    expect(document.body.textContent).not.toContain('undefined')
  })

  it('renders a readable localized error when no API is injected (EN, no Russian)', () => {
    renderPage({ lang: 'en' })
    expect(screen.getByRole('alert').textContent).toContain('Role service is unavailable')
    expect(document.body.textContent).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('renders the empty state when there are no users', async () => {
    const api = makeApi({ listUsers: vi.fn().mockResolvedValue({ users: [] }) })
    renderPage({ api })
    expect((await screen.findByTestId('roles-empty')).textContent).toContain('Пользователи не найдены')
  })

  it('shows a list error returned by the API', async () => {
    const api = makeApi({
      listUsers: vi.fn().mockResolvedValue({ users: [], error: 'rls denied' }),
    })
    renderPage({ api })
    const alert = await screen.findByTestId('roles-error')
    expect(alert.textContent).toContain('rls denied')
  })

  it('shows a readable error when the list promise rejects', async () => {
    const api = makeApi({ listUsers: vi.fn().mockRejectedValue(new Error('offline')) })
    renderPage({ api })
    const alert = await screen.findByTestId('roles-error')
    expect(alert.textContent).toContain('Не удалось загрузить')
  })

  it('non-staff callers see a forbidden message and no list request is made', () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'user', currentUserId: 'u-user' })
    expect(screen.getByRole('alert').textContent).toContain('Недостаточно прав')
    expect(api.listUsers).not.toHaveBeenCalled()
    expect(actionIds(screen.getByTestId('roles-page'))).toEqual([])
  })
})

describe('RolesPage: permission matrix in UI (T-051, AC-10.1..10.4)', () => {
  it('owner sees current roles and actions for admin/moderator/support/user rows', async () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'owner', currentUserId: 'u-owner' })
    await screen.findByTestId('role-user-u-owner')

    expect(screen.getByTestId('role-user-u-owner').textContent).toContain('Olga Owner')
    expect(screen.getByTestId('role-user-u-owner').textContent).toContain('Владелец')
    expect(screen.getByTestId('role-user-u-admin').textContent).toContain('Админ')

    expect(actionIds(screen.getByTestId('roles-page'))).toEqual(
      [
        'role-assign-u-admin-moderator',
        'role-assign-u-admin-support',
        'role-revoke-u-admin',
        'role-assign-u-admin2-moderator',
        'role-assign-u-admin2-support',
        'role-revoke-u-admin2',
        'role-assign-u-mod-admin',
        'role-assign-u-mod-support',
        'role-revoke-u-mod',
        'role-assign-u-support-admin',
        'role-assign-u-support-moderator',
        'role-revoke-u-support',
        'role-assign-u-user-admin',
        'role-assign-u-user-moderator',
        'role-assign-u-user-support',
      ].sort(),
    )
  })

  it('owner cannot modify the owner row (AC-10.1) and sees the hint', async () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'owner', currentUserId: 'u-owner' })
    const ownerRow = await screen.findByTestId('role-user-u-owner')
    expect(ownerRow.querySelectorAll('button')).toHaveLength(0)
    expect(ownerRow.textContent).toContain('Владельца нельзя изменить')
  })

  it('admin only sees moderator/support actions and cannot touch admins or self (AC-10.4)', async () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'admin', currentUserId: 'u-admin' })
    await screen.findByTestId('role-user-u-admin')

    expect(screen.getByTestId('role-user-u-owner').querySelectorAll('button')).toHaveLength(0)
    expect(screen.getByTestId('role-user-u-admin').querySelectorAll('button')).toHaveLength(0)
    expect(screen.getByTestId('role-user-u-admin2').querySelectorAll('button')).toHaveLength(0)

    expect(actionIds(screen.getByTestId('role-user-u-user'))).toEqual(
      ['role-assign-u-user-moderator', 'role-assign-u-user-support'].sort(),
    )
    expect(actionIds(screen.getByTestId('role-user-u-mod'))).toEqual(
      ['role-assign-u-mod-support', 'role-revoke-u-mod'].sort(),
    )
    expect(actionIds(screen.getByTestId('role-user-u-support'))).toEqual(
      ['role-assign-u-support-moderator', 'role-revoke-u-support'].sort(),
    )
  })

  it.each<Role>(['moderator', 'support'])('%s sees a read-only list with no actions', async (role) => {
    const api = makeApi()
    renderPage({ api, currentRole: role, currentUserId: 'u-mod' })
    await screen.findByTestId('role-user-u-user')
    expect(actionIds(screen.getByTestId('roles-page'))).toEqual([])
  })
})

describe('RolesPage: search, save and errors (T-051)', () => {
  it('filters users by name and email case-insensitively and shows no-match state', async () => {
    const api = makeApi()
    renderPage({ api })
    await screen.findByTestId('role-user-u-user')

    const search = screen.getByLabelText('Поиск пользователей') as HTMLInputElement
    fireEvent.change(search, { target: { value: 'ADMIN' } })
    expect(screen.queryByTestId('role-user-u-user')).toBeNull()
    expect(screen.getByTestId('role-user-u-admin')).toBeTruthy()
    expect(screen.getByTestId('role-user-u-admin2')).toBeTruthy()

    fireEvent.change(search, { target: { value: 'ivan' } })
    expect(screen.getByTestId('role-user-u-user')).toBeTruthy()
    expect(screen.queryByTestId('role-user-u-admin')).toBeNull()

    fireEvent.change(search, { target: { value: 'nobody-here' } })
    expect(screen.getByTestId('roles-no-match').textContent).toContain('Ничего не найдено')
    expect(screen.queryByTestId('role-user-u-user')).toBeNull()
  })

  it('assigns a role through the API, updates the row and shows success', async () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'owner', currentUserId: 'u-owner' })
    await screen.findByTestId('role-user-u-user')

    fireEvent.click(screen.getByTestId('role-assign-u-user-moderator'))
    await waitFor(() => expect(api.assignRole).toHaveBeenCalledWith('u-user', 'moderator'))
    expect((await screen.findByTestId('roles-success')).textContent).toContain('Роль сохранена')
    expect(screen.getByTestId('role-user-u-user').textContent).toContain('Модератор')
    expect(screen.queryByTestId('role-assign-u-user-moderator')).toBeNull()
    expect(screen.getByTestId('role-assign-u-user-support')).toBeTruthy()
    expect(screen.getByTestId('role-revoke-u-user')).toBeTruthy()
  })

  it('revokes a role through the API, sets the row back to user and shows success', async () => {
    const api = makeApi()
    renderPage({ api, currentRole: 'owner', currentUserId: 'u-owner' })
    await screen.findByTestId('role-user-u-admin')

    fireEvent.click(screen.getByTestId('role-revoke-u-admin'))
    await waitFor(() => expect(api.revokeRole).toHaveBeenCalledWith('u-admin'))
    expect((await screen.findByTestId('roles-success')).textContent).toContain('Роль сохранена')
    expect(screen.getByTestId('role-user-u-admin').textContent).toContain('Пользователь')
    expect(screen.getByTestId('role-assign-u-admin-moderator')).toBeTruthy()
  })

  it('shows a localized save error and keeps the row unchanged', async () => {
    const api = makeApi({
      assignRole: vi.fn().mockResolvedValue({ ok: false, error: 'owner-protected' }),
    })
    renderPage({ api, currentRole: 'admin', currentUserId: 'u-admin' })
    await screen.findByTestId('role-user-u-user')

    fireEvent.click(screen.getByTestId('role-assign-u-user-support'))
    const alert = await screen.findByTestId('roles-error')
    expect(alert.textContent).toContain('Владельца изменить нельзя')
    expect(screen.getByTestId('role-user-u-user').textContent).toContain('Пользователь')
    expect(screen.queryByTestId('roles-success')).toBeNull()
  })

  it('shows unknown/raw save errors and handles rejected promises', async () => {
    const api = makeApi({
      revokeRole: vi.fn().mockRejectedValue(new Error('offline-save')),
    })
    renderPage({ api, currentRole: 'owner', currentUserId: 'u-owner' })
    await screen.findByTestId('role-user-u-admin')

    fireEvent.click(screen.getByTestId('role-revoke-u-admin'))
    const alert = await screen.findByTestId('roles-error')
    expect(alert.textContent).toContain('Не удалось сохранить')
    expect(screen.getByTestId('role-user-u-admin').textContent).toContain('Админ')
  })

  it('renders English UI with no Russian text in list, success and error states', async () => {
    const api = makeApi({
      assignRole: vi.fn().mockResolvedValue({ ok: false, error: 'cannot-modify-admin' }),
    })
    renderPage({ api, currentRole: 'admin', currentUserId: 'u-admin', lang: 'en' })
    await screen.findByTestId('role-user-u-user')
    expect(document.body.textContent).not.toMatch(/[А-Яа-яЁё]/)
    expect(screen.getByLabelText('Search users')).toBeTruthy()

    fireEvent.click(screen.getByTestId('role-assign-u-user-support'))
    await screen.findByText(/Admins cannot modify other admins/)

    const okApi = makeApi()
    cleanup()
    renderPage({ api: okApi, currentRole: 'owner', currentUserId: 'u-owner', lang: 'en' })
    await screen.findByTestId('role-user-u-user')
    fireEvent.click(screen.getByTestId('role-assign-u-user-moderator'))
    expect((await screen.findByTestId('roles-success')).textContent).toContain('Role saved')
    expect(document.body.textContent).not.toMatch(/[А-Яа-яЁё]/)
  })
})
