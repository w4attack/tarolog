import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import PricingPage from './PricingPage'
import {
  DEFAULT_PRICE_LABEL,
  type PricingAdminApi,
  type PricingConfig,
} from '../../api/admin/pricingAdmin'
import type { Role } from '../../api/roles'

afterEach(cleanup)

function baseConfig(): PricingConfig {
  return {
    spreads: {
      'card-of-the-day': { amount: 0, currency: 'RUB', label: DEFAULT_PRICE_LABEL },
      'single-pull': { amount: 99, currency: 'RUB', label: 'Разовый' },
      'three-card': { amount: 199.5, currency: 'USD', label: 'Три карты' },
      horseshoe: { amount: null, currency: 'EUR', label: 'Подкова' },
      'celtic-cross': { amount: 499, currency: 'RUB', label: 'Крест' },
    },
    subscription: { price: 999, currency: 'RUB', period: 'month' },
  }
}

function makeApi(overrides: Partial<PricingAdminApi> = {}) {
  const getConfig: PricingAdminApi['getConfig'] =
    overrides.getConfig ?? vi.fn(async () => ({ config: baseConfig() }))
  const saveConfig: PricingAdminApi['saveConfig'] =
    overrides.saveConfig ?? vi.fn(async () => ({ ok: true as const }))
  const api: PricingAdminApi = { getConfig, saveConfig }
  return { api, getConfig, saveConfig }
}

function renderPage(node: React.ReactNode, lang: Lang = 'ru') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>{node}</LangProvider>
    </MemoryRouter>,
  )
}

describe('PricingPage states (T-056)', () => {
  it('renders safely without an api and shows a localized error', () => {
    renderPage(<PricingPage />)
    expect(screen.getByTestId('pricing-page')).toBeTruthy()
    expect(screen.getByText('Настройки цен недоступны: нет подключения к базе.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
  })

  it('shows a loading state while the config is loading', () => {
    const pending = new Promise<never>(() => {})
    const { api } = makeApi({ getConfig: vi.fn(() => pending) })
    renderPage(<PricingPage api={api} currentRole="admin" />)
    expect(screen.getByTestId('pricing-page')).toBeTruthy()
    expect(screen.getByText('Загрузка настроек цен…')).toBeTruthy()
  })

  it('shows an error state when getConfig returns an error', async () => {
    const { api } = makeApi({
      getConfig: vi.fn(async () => ({ error: 'db-down' })),
    })
    renderPage(<PricingPage api={api} />)
    expect(await screen.findByText('Не удалось загрузить настройки цен.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
  })

  it('shows an error state when getConfig rejects', async () => {
    const { api } = makeApi({
      getConfig: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<PricingPage api={api} />)
    expect(await screen.findByText('Не удалось загрузить настройки цен.')).toBeTruthy()
  })
})

describe('PricingPage form and save (T-056)', () => {
  it('renders the configured spread prices, labels and subscription in RU', async () => {
    const { api } = makeApi()
    renderPage(<PricingPage api={api} currentRole="admin" />)

    expect(await screen.findByText('Цены и подписка')).toBeTruthy()
    expect(screen.getByTestId('pricing-page')).toBeTruthy()

    for (const name of [
      'Карта дня',
      'Одиночный выпад',
      'Три карты',
      'Подкова',
      'Кельтский крест',
    ]) {
      expect(screen.getByText(name)).toBeTruthy()
    }

    const singlePrice = screen.getByLabelText('Одиночный выпад — Цена') as HTMLInputElement
    expect(singlePrice.value).toBe('99')
    const singleCurrency = screen.getByLabelText('Одиночный выпад — Валюта') as HTMLSelectElement
    expect(singleCurrency.value).toBe('RUB')
    const singleLabel = screen.getByLabelText('Одиночный выпад — Подпись цены') as HTMLInputElement
    expect(singleLabel.value).toBe('Разовый')

    const threeCurrency = screen.getByLabelText('Три карты — Валюта') as HTMLSelectElement
    expect(threeCurrency.value).toBe('USD')

    const horseshoePrice = screen.getByLabelText('Подкова — Цена') as HTMLInputElement
    expect(horseshoePrice.value).toBe('')
    const horseshoeCurrency = screen.getByLabelText('Подкова — Валюта') as HTMLSelectElement
    expect(horseshoeCurrency.value).toBe('EUR')

    const subPrice = screen.getByLabelText('Цена подписки') as HTMLInputElement
    expect(subPrice.value).toBe('999')
    const subCurrency = screen.getByLabelText('Валюта подписки') as HTMLSelectElement
    expect(subCurrency.value).toBe('RUB')
    const subPeriod = screen.getByLabelText('Период') as HTMLSelectElement
    expect(subPeriod.value).toBe('month')

    expect(screen.getByText('Пусто — цена в каталоге скрыта.')).toBeTruthy()
    expect(screen.getByText(/демо-режим/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeTruthy()
  })

  it('submits edited values, sends empty price as null and shows saved confirmation', async () => {
    const { api, saveConfig } = makeApi()
    renderPage(<PricingPage api={api} currentRole="admin" />)
    await screen.findByText('Цены и подписка')

    fireEvent.change(screen.getByLabelText('Три карты — Цена'), { target: { value: '250.5' } })
    fireEvent.change(screen.getByLabelText('Три карты — Валюта'), { target: { value: 'EUR' } })
    fireEvent.change(screen.getByLabelText('Три карты — Подпись цены'), {
      target: { value: 'Акция' },
    })
    fireEvent.change(screen.getByLabelText('Одиночный выпад — Цена'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Цена подписки'), { target: { value: '1499.5' } })
    fireEvent.change(screen.getByLabelText('Валюта подписки'), { target: { value: 'USD' } })
    fireEvent.change(screen.getByLabelText('Период'), { target: { value: 'year' } })

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(screen.getByText('Настройки сохранены.')).toBeTruthy())
    expect(saveConfig).toHaveBeenCalledTimes(1)
    expect(saveConfig).toHaveBeenCalledWith(
      {
        spreads: {
          'card-of-the-day': { amount: 0, currency: 'RUB', label: DEFAULT_PRICE_LABEL },
          'single-pull': { amount: null, currency: 'RUB', label: 'Разовый' },
          'three-card': { amount: 250.5, currency: 'EUR', label: 'Акция' },
          horseshoe: { amount: null, currency: 'EUR', label: 'Подкова' },
          'celtic-cross': { amount: 499, currency: 'RUB', label: 'Крест' },
        },
        subscription: { price: 1499.5, currency: 'USD', period: 'year' },
      },
      'admin',
    )
  })

  it('shows a validation message when the service rejects the input', async () => {
    const { api } = makeApi({
      saveConfig: vi.fn(async () => ({ ok: false as const, error: 'invalid-amount' })),
    })
    renderPage(<PricingPage api={api} currentRole="owner" />)
    await screen.findByText('Цены и подписка')

    fireEvent.change(screen.getByLabelText('Три карты — Цена'), { target: { value: '-5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText(/Проверьте цены/)).toBeTruthy()
    expect(screen.queryByText('Настройки сохранены.')).toBeNull()
  })

  it('shows a forbidden message when the role cannot save', async () => {
    const { api, saveConfig } = makeApi({
      saveConfig: vi.fn(async () => ({ ok: false as const, error: 'forbidden' })),
    })
    const role: Role = 'moderator'
    renderPage(<PricingPage api={api} currentRole={role} />)
    await screen.findByText('Цены и подписка')

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(
      await screen.findByText(
        'Недостаточно прав: сохранять могут только владелец и администратор.',
      ),
    ).toBeTruthy()
    expect(saveConfig).toHaveBeenCalledWith(expect.anything(), 'moderator')
  })

  it('shows a generic save error for unexpected errors and rejected promises', async () => {
    const { api } = makeApi({
      saveConfig: vi.fn(async () => ({ ok: false as const, error: 'save-failed' })),
    })
    const { unmount } = renderPage(<PricingPage api={api} currentRole="admin" />)
    await screen.findByText('Цены и подписка')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByText('Не удалось сохранить настройки.')).toBeTruthy()
    unmount()

    const rejecting = makeApi({
      saveConfig: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<PricingPage api={rejecting.api} currentRole="admin" />)
    await screen.findByText('Цены и подписка')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByText('Не удалось сохранить настройки.')).toBeTruthy()
  })

  it('guards against double submit while a save is pending', async () => {
    let resolveSave: (value: { ok: true }) => void = () => {}
    const pendingSave = new Promise<{ ok: true }>((resolve) => {
      resolveSave = resolve
    })
    const { api, saveConfig } = makeApi({
      saveConfig: vi.fn(() => pendingSave),
    })
    renderPage(<PricingPage api={api} currentRole="admin" />)
    await screen.findByText('Цены и подписка')

    const button = screen.getByRole('button', { name: 'Сохранить' }) as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(saveConfig).toHaveBeenCalledTimes(1))
    const saving = screen.getByRole('button', { name: 'Сохраняем…' }) as HTMLButtonElement
    expect(saving.disabled).toBe(true)
    fireEvent.click(saving)
    expect(saveConfig).toHaveBeenCalledTimes(1)

    resolveSave({ ok: true })
    expect(await screen.findByText('Настройки сохранены.')).toBeTruthy()
    const done = screen.getByRole('button', { name: 'Сохранить' }) as HTMLButtonElement
    expect(done.disabled).toBe(false)
  })

  it('renders English strings and spread names in EN', async () => {
    const { api } = makeApi()
    renderPage(<PricingPage api={api} currentRole="admin" />, 'en')

    expect(await screen.findByText('Pricing & subscription')).toBeTruthy()
    expect(screen.getByText('Spread prices')).toBeTruthy()
    expect(screen.getByText('Celtic Cross')).toBeTruthy()
    expect(screen.getByText('Subscription model')).toBeTruthy()
    expect(screen.getByLabelText('Three-Card — Price')).toBeTruthy()
    expect(screen.getByLabelText('Subscription price')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
    expect(screen.getByText(/disabled in v1/)).toBeTruthy()
  })
})
