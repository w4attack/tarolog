import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { StarsApi, StarLedgerEntry } from '../api/stars'

afterEach(cleanup)

const LEDGER: StarLedgerEntry[] = [
  { delta: 10, balanceAfter: 10, reason: 'admin-issue', createdAt: '2026-12-15T10:00:00Z' },
  { delta: -3, balanceAfter: 7, reason: 'admin-adjust', createdAt: '2026-12-16T09:00:00Z' },
]

function makeStars(overrides: Partial<StarsApi> = {}): StarsApi {
  return {
    getBalance: vi.fn().mockResolvedValue({ balance: 7 }),
    getLedger: vi.fn().mockResolvedValue({ rows: LEDGER }),
    issue: vi.fn().mockResolvedValue({ balance: 7 }),
    adjust: vi.fn().mockResolvedValue({ balance: 7 }),
    ...overrides,
  }
}

function renderPage(
  initialEntries: string[],
  options: { stars?: StarsApi; signedIn?: boolean; spendEnabled?: boolean } = {},
) {
  const { stars, signedIn = true, spendEnabled = false } = options
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LangProvider initialLang="ru">
        <AppRoutes stars={stars} signedIn={signedIn} spendEnabled={spendEnabled} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('profile UI (T-036)', () => {
  it('a guest sees the sign-in hint and no stars API is called', async () => {
    const stars = makeStars()
    renderPage(['/profile'], { stars, signedIn: false })
    expect(screen.getByTestId('profile-guest').textContent).toContain('Войдите, чтобы увидеть профиль.')
    expect(stars.getBalance).not.toHaveBeenCalled()
    expect(stars.getLedger).not.toHaveBeenCalled()
  })

  it('shows the stars balance (AC-17.1)', async () => {
    renderPage(['/profile'], { stars: makeStars() })
    const balance = await screen.findByTestId('stars-balance')
    expect(balance.textContent).toContain('7')
    await waitFor(() =>
      expect(screen.getByTestId('stars-balance').textContent).toContain('Звёзды'),
    )
  })

  it('lists ledger history entries (AC-17.2 read side)', async () => {
    renderPage(['/profile'], { stars: makeStars() })
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('+10')
    expect(items[0].textContent).toContain('admin-issue')
    expect(items[1].textContent).toContain('-3')
    expect(items[1].textContent).toContain('2026-12-16')
  })

  it('shows the empty ledger state', async () => {
    renderPage(['/profile'], {
      stars: makeStars({ getLedger: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('Движений пока нет.')).toBeTruthy()
  })

  it('spending UI is present, disabled and labelled in development (AC-17.3)', async () => {
    renderPage(['/profile'], { stars: makeStars() })
    const spend = await screen.findByTestId('stars-spend')
    expect(spend.textContent).toContain('Потратить звёзды')
    expect((spend as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('stars-soon').textContent).toContain('в разработке')
  })

  it('a balance read error is shown as an alert', async () => {
    renderPage(['/profile'], {
      stars: makeStars({
        getBalance: vi.fn().mockResolvedValue({ balance: 0, error: 'boom' }),
      }),
    })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('boom')
  })
})
