import { describe, it, expect, vi, afterEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { buildCatalog } from '../catalog/catalog'
import type { Spread } from '../content/spreads'
import type { PurchaseApi, PurchaseResult } from '../api/purchase'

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

function sourceWith(config?: Parameters<typeof buildCatalog>[2]) {
  return (lang: 'ru' | 'en') => buildCatalog(lang, fixtures, config)
}

const PRICES = { 'three-card': { amount: 199, currency: 'RUB' } }

function makePurchase(overrides: Partial<PurchaseApi> = {}): PurchaseApi {
  const unlocked: PurchaseResult = { status: 'unlocked', order: null }
  return {
    isUnlocked: vi.fn().mockResolvedValue(false),
    purchase: vi.fn().mockResolvedValue(unlocked),
    ...overrides,
  }
}

function renderDetail(options: {
  signedIn?: boolean
  purchase?: PurchaseApi
  priced?: boolean
} = {}): { purchase?: PurchaseApi } {
  const { signedIn = true, purchase, priced = true } = options
  const ui: ReactElement = (
    <MemoryRouter initialEntries={['/spread/three-card']}>
      <LangProvider initialLang="ru">
        <AppRoutes
          source={sourceWith(priced ? { prices: PRICES } : undefined)}
          signedIn={signedIn}
          purchase={purchase}
        />
      </LangProvider>
    </MemoryRouter>
  )
  return { purchase, ...render(ui) }
}

describe('purchase demo flow UI (T-033)', () => {
  it('guest on a paid spread sees a sign-in prompt, no buy and no draw', async () => {
    renderDetail({ signedIn: false, purchase: makePurchase() })
    await waitFor(() => expect(screen.getByText('Войдите, чтобы купить этот расклад.')).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
  })

  it('signed-in user buys a paid spread and then can draw (AC-7.1)', async () => {
    const purchase = makePurchase()
    renderDetail({ purchase })
    const buy = await screen.findByRole('button', { name: 'Купить — 199 ₽' })
    fireEvent.click(buy)
    await waitFor(() => expect(purchase.purchase).toHaveBeenCalledTimes(1))
    expect(purchase.purchase).toHaveBeenCalledWith({
      spreadKey: 'three-card',
      amount: 199,
      currency: 'RUB',
    })
    await waitFor(() => expect(screen.getByText('Расклад разблокирован — можно делать.')).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })

  it('an already unlocked spread offers drawing without a buy button (AC-7.2)', async () => {
    const purchase = makePurchase({ isUnlocked: vi.fn().mockResolvedValue(true) })
    renderDetail({ purchase })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })

  it('a free spread draws without purchase checks', async () => {
    const purchase = makePurchase()
    renderDetail({ purchase, priced: false })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
    expect(purchase.isUnlocked).not.toHaveBeenCalled()
    expect(purchase.purchase).not.toHaveBeenCalled()
  })

  it('double-tap buy triggers a single purchase call', async () => {
    let resolvePurchase!: (result: PurchaseResult) => void
    const purchase = makePurchase({
      purchase: vi.fn().mockReturnValue(new Promise<PurchaseResult>((resolve) => {
        resolvePurchase = resolve
      })),
    })
    renderDetail({ purchase })
    const buy = await screen.findByRole('button', { name: 'Купить — 199 ₽' })
    fireEvent.click(buy)
    fireEvent.click(buy)
    expect(purchase.purchase).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Оформляем…' })).toBeTruthy()
    resolvePurchase({ status: 'unlocked', order: null })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy())
  })

  it('a failed purchase shows the error and keeps the buy button', async () => {
    const purchase = makePurchase({
      purchase: vi.fn().mockResolvedValue({ status: 'error', error: 'gateway-down' }),
    })
    renderDetail({ purchase })
    const buy = await screen.findByRole('button', { name: 'Купить — 199 ₽' })
    fireEvent.click(buy)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('gateway-down'))
    expect(screen.queryByRole('button', { name: 'Сделать расклад' })).toBeNull()
    expect(screen.getByRole('button', { name: /Купить/ })).toBeTruthy()
  })
})
