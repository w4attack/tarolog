import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import type { Role } from '../../api/roles'
import type { AdminStarUser, StarsAdminApi } from '../../api/admin/starsAdmin'
import StarsPage from './StarsPage'

afterEach(cleanup)

const USERS: AdminStarUser[] = [
  {
    id: 'u1',
    displayName: 'Ivan',
    email: 'ivan@example.test',
    role: 'user',
    blocked: false,
    starsBalance: 10,
  },
  {
    id: 'u2',
    displayName: 'Anna',
    email: 'anna@example.test',
    role: 'moderator',
    blocked: false,
    starsBalance: 0,
  },
]

function makeApi(overrides: Partial<StarsAdminApi> = {}): StarsAdminApi {
  return {
    listUsers: vi.fn().mockResolvedValue({ rows: USERS }),
    issue: vi.fn().mockResolvedValue({ balance: 15 }),
    adjust: vi.fn().mockResolvedValue({ balance: 7 }),
    ...overrides,
  }
}

function renderStars(
  options: { lang?: Lang; api?: StarsAdminApi; currentRole?: Role | null } = {},
) {
  const { lang = 'en', api, currentRole = 'owner' } = options
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <StarsPage api={api} currentRole={currentRole} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('StarsPage (T-961, AC-17.2)', () => {
  it('lists users with their star balances', async () => {
    const api = makeApi()
    renderStars({ api })
    expect(screen.getByTestId('stars-page')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Stars' })).toBeTruthy()
    expect(await screen.findByTestId('stars-user-u1')).toBeTruthy()
    expect(screen.getByTestId('stars-user-u1').textContent).toContain('Ivan')
    expect(screen.getByTestId('stars-user-u1').textContent).toContain('10')
    expect(screen.getByTestId('stars-user-u2').textContent).toContain('0')
    expect(api.listUsers).toHaveBeenCalledWith('')
  })

  it('issues stars through the API and shows the updated balance', async () => {
    const api = makeApi()
    renderStars({ api })
    await screen.findByTestId('stars-user-u1')
    fireEvent.change(screen.getByTestId('stars-user'), { target: { value: 'u1' } })
    fireEvent.change(screen.getByTestId('stars-amount'), { target: { value: '5' } })
    fireEvent.change(screen.getByTestId('stars-reason'), { target: { value: ' promo ' } })
    fireEvent.click(screen.getByTestId('stars-submit'))
    expect(await screen.findByTestId('stars-success')).toBeTruthy()
    expect(api.issue).toHaveBeenCalledWith('u1', 5, 'promo')
    expect(screen.getByTestId('stars-success').textContent).toContain('15')
    expect(screen.getByTestId('stars-user-u1').textContent).toContain('15')
  })

  it('adjusts stars by a negative delta', async () => {
    const api = makeApi()
    renderStars({ api, currentRole: 'admin' })
    await screen.findByTestId('stars-user-u1')
    fireEvent.change(screen.getByTestId('stars-user'), { target: { value: 'u1' } })
    fireEvent.change(screen.getByTestId('stars-mode'), { target: { value: 'adjust' } })
    fireEvent.change(screen.getByTestId('stars-amount'), { target: { value: '-3' } })
    fireEvent.click(screen.getByTestId('stars-submit'))
    expect(await screen.findByTestId('stars-success')).toBeTruthy()
    expect(api.adjust).toHaveBeenCalledWith('u1', -3, '')
    expect(api.issue).not.toHaveBeenCalled()
  })

  it('validates the amount before calling the API', async () => {
    const api = makeApi()
    renderStars({ api })
    await screen.findByTestId('stars-user-u1')
    fireEvent.change(screen.getByTestId('stars-amount'), { target: { value: '0' } })
    fireEvent.click(screen.getByTestId('stars-submit'))
    expect(await screen.findByTestId('stars-error')).toBeTruthy()
    expect(api.issue).not.toHaveBeenCalled()
  })

  it('maps service errors to localized messages', async () => {
    const api = makeApi({ adjust: vi.fn().mockResolvedValue({ error: 'insufficient-stars' }) })
    renderStars({ api })
    await screen.findByTestId('stars-user-u1')
    fireEvent.change(screen.getByTestId('stars-mode'), { target: { value: 'adjust' } })
    fireEvent.change(screen.getByTestId('stars-amount'), { target: { value: '-99' } })
    fireEvent.click(screen.getByTestId('stars-submit'))
    expect((await screen.findByTestId('stars-error')).textContent).toContain('below zero')
  })

  it('shows a localized error when the API rejects and re-enables the form', async () => {
    const api = makeApi({ issue: vi.fn().mockRejectedValue(new Error('network down')) })
    renderStars({ api })
    await screen.findByTestId('stars-user-u1')
    fireEvent.change(screen.getByTestId('stars-amount'), { target: { value: '5' } })
    fireEvent.click(screen.getByTestId('stars-submit'))
    expect((await screen.findByTestId('stars-error')).textContent).toContain('Could not change stars')
    await waitFor(() =>
      expect((screen.getByTestId('stars-submit') as HTMLButtonElement).disabled).toBe(false),
    )
  })

  it('shows service load errors', async () => {
    const api = makeApi({ listUsers: vi.fn().mockResolvedValue({ rows: [], error: 'network' }) })
    renderStars({ api })
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load users')
  })

  it('shows an empty state when there are no users', async () => {
    const api = makeApi({ listUsers: vi.fn().mockResolvedValue({ rows: [] }) })
    renderStars({ api })
    expect(await screen.findByText('No users found.')).toBeTruthy()
    expect((screen.getByTestId('stars-submit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('denies non-adjuster roles without calling the API', () => {
    for (const role of ['moderator', 'support', 'user', null] as Array<Role | null>) {
      const api = makeApi()
      renderStars({ api, currentRole: role })
      expect(screen.getByTestId('stars-forbidden')).toBeTruthy()
      expect(screen.queryByTestId('stars-form')).toBeNull()
      expect(api.listUsers).not.toHaveBeenCalled()
      cleanup()
    }
  })

  it('shows a localized error when no API is wired', () => {
    renderStars({ api: undefined })
    expect((screen.getByRole('alert') as HTMLElement).textContent).toContain('unavailable')
  })

  it('renders Russian UI without English leaks', async () => {
    const api = makeApi()
    renderStars({ api, lang: 'ru' })
    expect(await screen.findByTestId('stars-user-u1')).toBeTruthy()
    expect(screen.getByTestId('stars-page').textContent ?? '').not.toContain('Could not')
  })
})
