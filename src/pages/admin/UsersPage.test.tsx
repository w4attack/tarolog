import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import type { Role } from '../../api/roles'
import type { AdminUser, UsersAdminApi } from '../../api/admin/usersAdmin'
import UsersPage from './UsersPage'

afterEach(cleanup)

const USERS: AdminUser[] = [
  { id: 'owner-1', displayName: 'Olga Owner', email: 'owner@example.com', role: 'owner', blocked: false },
  { id: 'admin-1', displayName: 'Adam Admin', email: 'adam@example.com', role: 'admin', blocked: false },
  { id: 'mod-1', displayName: 'Mary Moderator', email: 'mary@example.com', role: 'moderator', blocked: false },
  { id: 'sup-1', displayName: 'Sam Support', email: 'sam@example.com', role: 'support', blocked: false },
  { id: 'user-1', displayName: 'Ivan User', email: 'ivan@example.com', role: 'user', blocked: false },
  { id: 'user-2', displayName: 'Blocked Bob', email: 'bob@example.com', role: 'user', blocked: true },
]

function makeApi(overrides: Partial<UsersAdminApi> = {}): UsersAdminApi {
  return {
    listUsers: vi.fn().mockResolvedValue({ rows: USERS }),
    block: vi.fn().mockImplementation(async (id: string) => {
      const user = USERS.find((row) => row.id === id)
      return user ? { user: { ...user, blocked: true } } : { error: 'user-not-found' }
    }),
    unblock: vi.fn().mockImplementation(async (id: string) => {
      const user = USERS.find((row) => row.id === id)
      return user ? { user: { ...user, blocked: false } } : { error: 'user-not-found' }
    }),
    ...overrides,
  }
}

function renderPage(options: { api?: UsersAdminApi; currentRole?: Role | null; lang?: Lang } = {}) {
  const { api, currentRole = 'owner', lang = 'ru' } = options
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <UsersPage api={api} currentRole={currentRole} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('admin users page (T-052)', () => {
  it('has the users-page root testid', () => {
    renderPage()
    expect(screen.getByTestId('users-page')).toBeTruthy()
  })

  it('shows a loading state while users are being fetched', () => {
    const pending = makeApi({
      listUsers: vi.fn(() => new Promise<{ rows: AdminUser[] }>(() => {})),
    })
    renderPage({ api: pending })
    expect(screen.getByText('Загрузка…')).toBeTruthy()
  })

  it('shows a localized error state when listing fails', async () => {
    const api = makeApi({ listUsers: vi.fn().mockResolvedValue({ rows: [], error: 'boom' }) })
    renderPage({ api })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Не удалось загрузить пользователей.')
    expect(alert.textContent).toContain('boom')
  })

  it('shows a localized error without crashing when no api is provided', () => {
    renderPage({ api: undefined })
    expect(screen.getByTestId('users-page')).toBeTruthy()
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Сервис управления пользователями не подключён.')
    expect(screen.queryByTestId('users-search')).toBeNull()
  })

  it('shows an empty state when there are no users', async () => {
    const api = makeApi({ listUsers: vi.fn().mockResolvedValue({ rows: [] }) })
    renderPage({ api })
    expect(await screen.findByText('Пользователи не найдены.')).toBeTruthy()
  })

  it('renders users with role, name, email and status (AC-11.1)', async () => {
    renderPage({ api: makeApi() })
    expect(await screen.findByText('Olga Owner')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(USERS.length)
    const ownerRow = screen.getByTestId('user-row-owner-1')
    expect(ownerRow.textContent).toContain('Olga Owner')
    expect(ownerRow.textContent).toContain('owner@example.com')
    expect(ownerRow.textContent).toContain('Владелец')
    expect(ownerRow.textContent).toContain('Активен')
    expect(screen.getByTestId('user-row-admin-1').textContent).toContain('Администратор')
    expect(screen.getByTestId('user-row-mod-1').textContent).toContain('Модератор')
    expect(screen.getByTestId('user-row-sup-1').textContent).toContain('Поддержка')
    expect(screen.getByTestId('user-row-user-1').textContent).toContain('Пользователь')
    const blockedRow = screen.getByTestId('user-row-user-2')
    expect(blockedRow.textContent).toContain('Заблокирован')
  })

  it('filters users by name and email as the query changes (AC-11.3)', async () => {
    renderPage({ api: makeApi() })
    await screen.findByText('Olga Owner')
    const search = screen.getByTestId('users-search')
    fireEvent.change(search, { target: { value: '  ivan ' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByTestId('user-row-user-1')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'ADAM@EXAMPLE.COM' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByTestId('user-row-admin-1')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'nobody' } })
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByText('Пользователи не найдены.')).toBeTruthy()
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(USERS.length)
  })

  it('blocks an active user and unblocks a blocked user through the api', async () => {
    const api = makeApi()
    renderPage({ api })
    await screen.findByText('Olga Owner')
    const ivanRow = screen.getByTestId('user-row-user-1')
    expect(ivanRow.textContent).not.toContain('Заблокирован')

    fireEvent.click(screen.getByTestId('user-toggle-user-1'))
    expect(api.block).toHaveBeenCalledWith('user-1')
    expect((await screen.findByTestId('user-row-user-1')).textContent).toContain('Заблокирован')
    expect(screen.getByTestId('user-toggle-user-1').textContent).toBe('Разблокировать')

    fireEvent.click(screen.getByTestId('user-toggle-user-1'))
    expect(api.unblock).toHaveBeenCalledWith('user-1')
    expect((await screen.findByTestId('user-row-user-1')).textContent).toContain('Активен')
    expect(screen.getByTestId('user-toggle-user-1').textContent).toBe('Заблокировать')
  })

  it('shows an action error and keeps the list when block fails', async () => {
    const api = makeApi({ block: vi.fn().mockResolvedValue({ error: 'write-denied' }) })
    renderPage({ api })
    await screen.findByText('Olga Owner')
    fireEvent.click(screen.getByTestId('user-toggle-user-1'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Не удалось изменить статус пользователя.')
    expect(alert.textContent).toContain('write-denied')
    expect(screen.getByTestId('user-row-user-1').textContent).toContain('Активен')
  })

  it('hides the block/unblock button on the owner row', async () => {
    renderPage({ api: makeApi(), currentRole: 'owner' })
    await screen.findByText('Olga Owner')
    expect(screen.queryByTestId('user-toggle-owner-1')).toBeNull()
    expect(screen.queryByTestId('user-row-owner-1')?.querySelector('button')).toBeNull()
  })

  it('shows the allowed buttons per caller role', async () => {
    const ownerView = renderPage({ api: makeApi(), currentRole: 'owner' })
    await screen.findByText('Olga Owner')
    for (const id of ['admin-1', 'mod-1', 'sup-1', 'user-1', 'user-2']) {
      expect(screen.getByTestId(`user-toggle-${id}`)).toBeTruthy()
    }
    ownerView.unmount()

    const adminView = renderPage({ api: makeApi(), currentRole: 'admin' })
    await screen.findByText('Olga Owner')
    expect(screen.queryByTestId('user-toggle-owner-1')).toBeNull()
    expect(screen.queryByTestId('user-toggle-admin-1')).toBeNull()
    expect(screen.queryByTestId('user-toggle-mod-1')).toBeNull()
    expect(screen.queryByTestId('user-toggle-sup-1')).toBeNull()
    expect(screen.getByTestId('user-toggle-user-1')).toBeTruthy()
    expect(screen.getByTestId('user-toggle-user-2')).toBeTruthy()
    adminView.unmount()

    const userView = renderPage({ api: makeApi(), currentRole: 'user' })
    await screen.findByText('Olga Owner')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    userView.unmount()

    const noRoleView = renderPage({ api: makeApi(), currentRole: null })
    await screen.findByText('Olga Owner')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    noRoleView.unmount()
  })

  it('renders in English without Cyrillic leakage', async () => {
    renderPage({ api: makeApi(), currentRole: 'owner', lang: 'en' })
    expect(await screen.findByText('Users')).toBeTruthy()
    expect(screen.getByTestId('users-search')).toBeTruthy()
    expect(screen.getByTestId('user-row-owner-1').textContent).toContain('Owner')
    expect(screen.getByTestId('user-row-owner-1').textContent).toContain('Active')
    expect(screen.getByTestId('user-row-user-2').textContent).toContain('Blocked')
    expect(screen.getByTestId('user-toggle-user-2').textContent).toBe('Unblock')
    expect(screen.getByTestId('user-toggle-user-1').textContent).toBe('Block')
    expect(document.body.textContent ?? '').not.toMatch(/[\u0400-\u04FF]/)
  })

  it('renders the empty state and no-api error in English without Cyrillic', async () => {
    const emptyView = renderPage({
      api: makeApi({ listUsers: vi.fn().mockResolvedValue({ rows: [] }) }),
      lang: 'en',
    })
    expect(await screen.findByText('No users found.')).toBeTruthy()
    expect(document.body.textContent ?? '').not.toMatch(/[\u0400-\u04FF]/)
    emptyView.unmount()

    renderPage({ api: undefined, lang: 'en' })
    expect(screen.getByRole('alert').textContent).toContain(
      'User management service is not connected.',
    )
    expect(document.body.textContent ?? '').not.toMatch(/[\u0400-\u04FF]/)
  })
})
