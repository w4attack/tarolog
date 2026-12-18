import { describe, it, expect, vi, afterEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { buildCatalog } from '../catalog/catalog'
import type { Spread } from '../content/spreads'
import type { PurchaseApi, PurchaseResult } from '../api/purchase'
import type { WeeklyApi, WeeklyClaimResult, WeeklyState } from '../api/weekly'

afterEach(cleanup)

const fixtures: Spread[] = [
  {
    key: 'three-card',
    nameRu: 'Три карты',
    nameEn: 'Three-Card',
    cardCount: 3,
    positions: [
      { index: 1, nameRu: 'Прошлое', nameEn: 'Past', meaningRu: 'Прошлое.', meaningEn: 'The past.' },
      { index: 2, nameRu: 'Настоящее', nameEn: 'Present', meaningRu: 'Настоящее.', meaningEn: 'The present.' },
      { index: 3, nameRu: 'Будущее', nameEn: 'Near future', meaningRu: 'Будущее.', meaningEn: 'The near future.' },
    ],
  },
  {
    key: 'single-pull',
    nameRu: 'Одна карта',
    nameEn: 'Single Pull',
    cardCount: 1,
    positions: [
      { index: 1, nameRu: 'Ответ', nameEn: 'Answer', meaningRu: 'Ответ.', meaningEn: 'The answer.' },
    ],
  },
]

const PRICES = {
  'three-card': { amount: 199, currency: 'RUB' },
  'single-pull': { amount: 99, currency: 'RUB' },
}

const nav: { go?: NavigateFunction } = {}
function CaptureNav() {
  nav.go = useNavigate()
  return null
}

function sourceWith() {
  return (lang: 'ru' | 'en') => buildCatalog(lang, fixtures, { prices: PRICES })
}

function makePurchase(overrides: Partial<PurchaseApi> = {}): PurchaseApi {
  const unlocked: PurchaseResult = { status: 'unlocked', order: null }
  return {
    isUnlocked: vi.fn().mockResolvedValue(false),
    purchase: vi.fn().mockResolvedValue(unlocked),
    ...overrides,
  }
}

const CLAIMED: WeeklyClaimResult = {
  status: 'claimed',
  weekStart: '2026-12-14',
  nextResetAt: '2026-12-21T00:00:00.000Z',
}

function makeWeekly(overrides: Partial<WeeklyApi> = {}): WeeklyApi {
  return {
    getFreeState: vi.fn().mockResolvedValue({ status: 'available' } satisfies WeeklyState),
    claim: vi.fn().mockResolvedValue(CLAIMED),
    ...overrides,
  }
}

function renderDetail(options: {
  signedIn?: boolean
  purchase?: PurchaseApi
  weekly?: WeeklyApi
}) {
  const { signedIn = true, purchase, weekly } = options
  const ui: ReactElement = (
    <MemoryRouter initialEntries={['/spread/three-card']}>
      <LangProvider initialLang="ru">
        <AppRoutes
          source={sourceWith()}
          signedIn={signedIn}
          purchase={purchase}
          weekly={weekly}
        />
      </LangProvider>
    </MemoryRouter>
  )
  return render(ui)
}

describe('weekly free spread UI (T-034)', () => {
  it('guest on a paid spread sees only the sign-in prompt (no free button)', async () => {
    renderDetail({ signedIn: false, purchase: makePurchase(), weekly: makeWeekly() })
    await waitFor(() => expect(screen.getByTestId('purchase-signin')).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
  })

  it('signed-in user with a free slot sees both the free and the buy buttons', async () => {
    renderDetail({ purchase: makePurchase(), weekly: makeWeekly() })
    expect(await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Купить — 199 ₽' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
  })

  it('claiming the weekly free slot unlocks drawing (AC-8.1/8.2 first use)', async () => {
    const weekly = makeWeekly()
    renderDetail({ purchase: makePurchase(), weekly })
    const free = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(free)
    await waitFor(() => expect(weekly.claim).toHaveBeenCalledWith('three-card'))
    await waitFor(() =>
      expect(screen.getByText('Бесплатный доступ активирован — можно делать расклад.')).toBeTruthy(),
    )
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })

  it('an already spent allowance shows the blocked message with the next reset date (AC-8.2)', async () => {
    const weekly = makeWeekly({
      getFreeState: vi.fn().mockResolvedValue({
        status: 'spent',
        nextResetAt: '2026-12-21T00:00:00.000Z',
      } satisfies WeeklyState),
    })
    renderDetail({ purchase: makePurchase(), weekly })
    await waitFor(() =>
      expect(
        screen.getByText(/Бесплатный доступ на этой неделе уже использован\. Следующий сброс: 2026-12-21/),
      ).toBeTruthy(),
    )
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Купить/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
  })

  it('a raced second claim (other device) shows the blocked message, not the drawing (AC-8.3)', async () => {
    const weekly = makeWeekly({
      claim: vi.fn().mockResolvedValue({
        status: 'blocked',
        reason: 'already-claimed',
        nextResetAt: '2026-12-21T00:00:00.000Z',
      } satisfies WeeklyClaimResult),
    })
    renderDetail({ purchase: makePurchase(), weekly })
    const free = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(free)
    await waitFor(() =>
      expect(
        screen.getByText(/Бесплатный доступ на этой неделе уже использован\. Следующий сброс: 2026-12-21/),
      ).toBeTruthy(),
    )
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
    expect(screen.getByRole('button', { name: /Купить/ })).toBeTruthy()
  })

  it('a failed claim shows the error and keeps the free button', async () => {
    const weekly = makeWeekly({
      claim: vi.fn().mockResolvedValue({ status: 'error', error: 'weekly-denied' } satisfies WeeklyClaimResult),
    })
    renderDetail({ purchase: makePurchase(), weekly })
    const free = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(free)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('weekly-denied'))
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
    expect(screen.getByRole('button', { name: /Бесплатно/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Купить/ })).toBeTruthy()
  })

  it('double-tap free triggers a single claim call', async () => {
    let resolveClaim!: (result: WeeklyClaimResult) => void
    const weekly = makeWeekly({
      claim: vi.fn().mockReturnValue(
        new Promise<WeeklyClaimResult>((resolve) => {
          resolveClaim = resolve
        }),
      ),
    })
    renderDetail({ purchase: makePurchase(), weekly })
    const free = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(free)
    fireEvent.click(free)
    expect(weekly.claim).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Активируем…' })).toBeTruthy()
    resolveClaim(CLAIMED)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
  })

  it('a free spread draws without weekly or purchase checks', async () => {
    const purchase = makePurchase()
    const weekly = makeWeekly()
    const ui: ReactElement = (
      <MemoryRouter initialEntries={['/spread/three-card']}>
        <LangProvider initialLang="ru">
          <AppRoutes source={(lang) => buildCatalog(lang, fixtures)} signedIn purchase={purchase} weekly={weekly} />
        </LangProvider>
      </MemoryRouter>
    )
    render(ui)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
    expect(purchase.isUnlocked).not.toHaveBeenCalled()
    expect(weekly.getFreeState).not.toHaveBeenCalled()
    expect(weekly.claim).not.toHaveBeenCalled()
  })

  it('an entitled (paid) spread draws without offering the free button', async () => {
    const purchase = makePurchase({
      isUnlocked: vi.fn().mockResolvedValue(true),
    })
    renderDetail({ purchase, weekly: makeWeekly() })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })

  it('revisiting a claimed spread after switching routes shows no stale confirm text', async () => {
    let claimed = false
    const weekly = makeWeekly({
      getFreeState: vi.fn(async (key: string) => {
        if (key === 'three-card' && claimed) {
          return { status: 'claimed', nextResetAt: '2026-12-21T00:00:00.000Z' } satisfies WeeklyState
        }
        return { status: 'available' } satisfies WeeklyState
      }),
      claim: vi.fn(async () => {
        claimed = true
        return CLAIMED
      }),
    })
    const ui: ReactElement = (
      <MemoryRouter initialEntries={['/spread/three-card']}>
        <LangProvider initialLang="ru">
          <CaptureNav />
          <AppRoutes source={sourceWith()} signedIn purchase={makePurchase()} weekly={weekly} />
        </LangProvider>
      </MemoryRouter>
    )
    render(ui)
    const free = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(free)
    await waitFor(() =>
      expect(screen.getByText('Бесплатный доступ активирован — можно делать расклад.')).toBeTruthy(),
    )
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()

    await act(async () => {
      nav.go?.('/spread/single-pull')
    })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Купить — 99 ₽' })).toBeTruthy(),
    )
    expect(screen.queryByText('Бесплатный доступ активирован — можно делать расклад.')).toBeNull()

    await act(async () => {
      nav.go?.('/spread/three-card')
    })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
    expect(screen.queryByText('Бесплатный доступ активирован — можно делать расклад.')).toBeNull()
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })
})
