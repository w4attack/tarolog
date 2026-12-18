import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import type { StatsAdminApi, StatsResult } from '../../api/admin/statsAdmin'
import StatsPage from './StatsPage'

afterEach(cleanup)

function stats(overrides: Partial<StatsResult> = {}): StatsResult {
  return {
    period: '7d',
    isDemo: true,
    from: '2026-12-12T00:00:00.000Z',
    to: '2026-12-18T10:00:00.000Z',
    currencyTotals: [{ currency: 'RUB', amount: 150 }],
    activeUsers: 3,
    totalDraws: 7,
    popularSpreads: [
      { key: 'three-card', nameRu: 'Три карты', nameEn: 'Three-Card', count: 4 },
    ],
    totalUsers: 42,
    ...overrides,
  }
}

function apiFor(byPeriod: Partial<Record<string, StatsResult>> = {}, fallback = stats()): StatsAdminApi & {
  getStats: ReturnType<typeof vi.fn>
} {
  const getStats = vi.fn((period: string) => Promise.resolve(byPeriod[period] ?? fallback))
  return { getStats } as unknown as StatsAdminApi & { getStats: ReturnType<typeof vi.fn> }
}

function renderPage({
  api,
  currentRole = 'owner',
  lang = 'ru' as Lang,
  now,
}: {
  api?: StatsAdminApi
  currentRole?: Role | null
  lang?: Lang
  now?: () => Date
}) {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <StatsPage api={api} currentRole={currentRole} now={now} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('StatsPage (T-058)', () => {
  it('renders the root container and title', async () => {
    renderPage({ api: apiFor() })
    expect(screen.getByTestId('stats-page')).toBeTruthy()
    expect(screen.getByText(strings.ru.adminStatsTitle)).toBeTruthy()
    expect(await screen.findByTestId('stats-revenue-value')).toBeTruthy()
  })

  it.each<[string, Role | null]>([
    ['guest', null],
    ['user', 'user'],
    ['support', 'support'],
  ])('rejects %s and never calls the stats api', async (_label, role) => {
    const api = apiFor()
    renderPage({ api, currentRole: role })
    expect(await screen.findByTestId('stats-forbidden')).toBeTruthy()
    expect(screen.getByText(strings.ru.adminForbidden)).toBeTruthy()
    expect(screen.queryByTestId('stats-revenue-value')).toBeNull()
    expect(api.getStats).not.toHaveBeenCalled()
  })

  it.each<Role>(['owner', 'admin', 'moderator'])('allows %s to load stats', async (role) => {
    const api = apiFor()
    renderPage({ api, currentRole: role })
    expect(await screen.findByTestId('stats-revenue-value')).toBeTruthy()
    expect(api.getStats).toHaveBeenCalledWith('7d')
    expect(screen.queryByTestId('stats-forbidden')).toBeNull()
  })

  it('shows a localized error instead of crashing when no api is wired', async () => {
    renderPage({ currentRole: 'owner' })
    expect(await screen.findByTestId('stats-unavailable')).toBeTruthy()
    expect(screen.getByText(strings.ru.adminStatsUnavailable)).toBeTruthy()
    expect(screen.queryByTestId('stats-revenue-value')).toBeNull()
  })

  it('renders RU metrics, demo label and popular spreads', async () => {
    renderPage({ api: apiFor(), lang: 'ru' })
    expect(await screen.findByTestId('stats-revenue-value')).toBeTruthy()
    expect(screen.getByTestId('stats-demo').textContent).toBe(strings.ru.adminStatsDemo)
    expect(screen.getByTestId('stats-revenue-value').textContent).toBe('150 RUB')
    expect(screen.getByTestId('stats-active-users-value').textContent).toBe('3')
    expect(screen.getByTestId('stats-draws-value').textContent).toBe('7')
    expect(screen.getByTestId('stats-popular').textContent).toContain('Три карты')
    expect(screen.getByTestId('stats-popular').textContent).toContain('4')
    expect(screen.getByTestId('stats-period')).toBeTruthy()
  })

  it('renders EN without Cyrillic leakage', async () => {
    const { container } = renderPage({ api: apiFor(), lang: 'en' })
    expect(await screen.findByTestId('stats-revenue-value')).toBeTruthy()
    expect(screen.getByText(strings.en.adminStatsTitle)).toBeTruthy()
    expect(screen.getByTestId('stats-demo').textContent).toBe(strings.en.adminStatsDemo)
    expect(screen.getByTestId('stats-popular').textContent).toContain('Three-Card')
    expect(container.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })

  it('shows zeros and an empty popular state on empty data', async () => {
    renderPage({
      api: apiFor({}, stats({ currencyTotals: [], activeUsers: 0, totalDraws: 0, popularSpreads: [] })),
    })
    expect(await screen.findByTestId('stats-revenue-value')).toBeTruthy()
    expect(screen.getByTestId('stats-revenue-value').textContent).toBe('0')
    expect(screen.getByTestId('stats-active-users-value').textContent).toBe('0')
    expect(screen.getByTestId('stats-draws-value').textContent).toBe('0')
    expect(screen.getByTestId('stats-popular-empty').textContent).toBe(
      strings.ru.adminStatsEmptyPopular,
    )
  })

  it('switches the period and reloads the selected range', async () => {
    const api = apiFor({
      '7d': stats({ totalDraws: 7 }),
      '30d': stats({ period: '30d', totalDraws: 30 }),
    })
    renderPage({ api })
    expect(await screen.findByTestId('stats-draws-value')).toBeTruthy()
    expect(screen.getByTestId('stats-draws-value').textContent).toBe('7')
    fireEvent.change(screen.getByTestId('stats-period'), { target: { value: '30d' } })
    expect(await screen.findByText('30')).toBeTruthy()
    expect(api.getStats).toHaveBeenLastCalledWith('30d')
    expect(screen.getByTestId('stats-draws-value').textContent).toBe('30')
  })

  it('renders a localized error when the api reports a failure', async () => {
    renderPage({ api: apiFor({}, stats({ error: 'boom' })) })
    expect(await screen.findByTestId('stats-error')).toBeTruthy()
    expect(screen.getByTestId('stats-error').textContent).toBe(strings.ru.adminStatsError)
  })

  it('shows the injected as-of date', async () => {
    renderPage({
      api: apiFor(),
      now: () => new Date('2026-12-18T10:00:00.000Z'),
    })
    expect(await screen.findByTestId('stats-as-of')).toBeTruthy()
    expect(screen.getByTestId('stats-as-of').textContent).toContain('2026-12-18')
  })
})
