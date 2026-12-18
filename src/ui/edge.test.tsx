import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AppRoutes } from '../App'
import { buildCatalog } from '../catalog/catalog'
import type { CatalogSource } from '../catalog/data'
import type { Spread } from '../content/spreads'
import type { FavoritesApi, FavoriteEntry } from '../api/favorites'
import type { HistoryApi, HistoryRow } from '../api/history'
import type { StarsApi, StarLedgerEntry } from '../api/stars'
import type { PurchaseApi, PurchaseResult } from '../api/purchase'
import type { WeeklyApi, WeeklyClaimResult, WeeklyState } from '../api/weekly'

afterEach(cleanup)

const SPREADS: Spread[] = [
  {
    key: 'three-card',
    nameRu: 'Три карты',
    nameEn: 'Three-Card',
    cardCount: 3,
    positions: [
      { index: 1, nameRu: 'Прошлое', nameEn: 'Past', meaningRu: 'Прошлое: как всё началось.', meaningEn: 'The past: how it began.' },
      { index: 2, nameRu: 'Настоящее', nameEn: 'Present', meaningRu: 'Настоящее: сейчас.', meaningEn: 'The present: now.' },
      { index: 3, nameRu: 'Будущее', nameEn: 'Near future', meaningRu: 'Будущее: куда всё идёт.', meaningEn: 'The near future: ahead.' },
    ],
  },
  {
    key: 'single-pull',
    nameRu: 'Одна карта',
    nameEn: 'Single Pull',
    cardCount: 1,
    positions: [
      { index: 1, nameRu: 'Ответ', nameEn: 'Answer', meaningRu: 'Краткий ответ.', meaningEn: 'A short answer.' },
    ],
  },
]

const PRICES = {
  'three-card': { amount: 199, currency: 'RUB' },
  'single-pull': { amount: 99, currency: 'RUB' },
}

function sourceWith(config?: Parameters<typeof buildCatalog>[2]): CatalogSource {
  return (lang) => buildCatalog(lang, SPREADS, config)
}

const HISTORY_ROWS: HistoryRow[] = [
  {
    id: 'r1',
    spreadKey: 'three-card',
    lang: 'ru',
    createdAt: '2026-12-10T10:00:00Z',
    cards: [
      { positionIndex: 1, cardKey: 'major-00-fool', orientation: 'upright' },
      { positionIndex: 2, cardKey: 'major-01-magician', orientation: 'reversed' },
      { positionIndex: 3, cardKey: 'major-02-high-priestess', orientation: 'upright' },
    ],
  },
  {
    id: 'r2',
    spreadKey: 'single-pull',
    lang: 'ru',
    createdAt: '2026-12-12T08:00:00Z',
    cards: [{ positionIndex: 1, cardKey: 'major-10-wheel', orientation: 'upright' }],
  },
]

function makeHistory(overrides: Partial<HistoryApi> = {}): HistoryApi {
  return {
    saveReading: vi.fn().mockResolvedValue({ ok: true, id: 'r1' }),
    listReadings: vi.fn().mockResolvedValue({ rows: HISTORY_ROWS }),
    clearHistory: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
}

const FAVORITE_ENTRIES: FavoriteEntry[] = [
  { targetType: 'spread', targetKey: 'three-card', createdAt: '2026-12-15T10:00:00Z' },
  { targetType: 'reading', targetKey: 'r1', createdAt: '2026-12-14T10:00:00Z' },
]

function makeFavorites(overrides: Partial<FavoritesApi> = {}): FavoritesApi {
  return {
    listFavorites: vi.fn().mockResolvedValue({ rows: FAVORITE_ENTRIES }),
    isFavorite: vi.fn().mockResolvedValue(false),
    addFavorite: vi.fn().mockResolvedValue({ favorited: true }),
    removeFavorite: vi.fn().mockResolvedValue({ favorited: false }),
    toggleFavorite: vi.fn().mockResolvedValue({ favorited: true }),
    ...overrides,
  }
}

const LEDGER: StarLedgerEntry[] = [
  { delta: 10, balanceAfter: 10, reason: 'admin-issue', createdAt: '2026-12-15T10:00:00Z' },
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

function renderApp(
  initialEntries: string[],
  options: {
    lang?: 'ru' | 'en'
    source?: CatalogSource
    history?: HistoryApi
    purchase?: PurchaseApi
    weekly?: WeeklyApi
    favorites?: FavoritesApi
    stars?: StarsApi
    signedIn?: boolean
  } = {},
) {
  const { lang = 'ru', signedIn = true, ...props } = options
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LangProvider initialLang={lang}>
        <AppRoutes signedIn={signedIn} {...props} />
      </LangProvider>
    </MemoryRouter>,
  )
}

function expectNoCyrillic(container: HTMLElement) {
  expect(container.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
}

describe('edge sweep: empty states on routes (T-900)', () => {
  it('catalog with every spread inactive shows the friendly empty state and no list', async () => {
    renderApp(['/'], { source: sourceWith({ inactiveKeys: ['three-card', 'single-pull'] }) })
    expect(await screen.findByText('Расклады скоро появятся — загляните позже.')).toBeTruthy()
    expect(screen.queryByText('Три карты')).toBeNull()
    expect(screen.queryByText('Одна карта')).toBeNull()
    expect(screen.queryByRole('listitem')).toBeNull()
  })

  it('EN empty catalog shows the English message without Russian leakage', async () => {
    const view = renderApp(['/'], { lang: 'en', source: () => [] })
    expect(await screen.findByText('Spreads coming soon — check back later.')).toBeTruthy()
    expectNoCyrillic(view.container)
  })
})

describe('edge sweep: unknown routes and deleted items (T-900)', () => {
  it('an unknown nested route renders 404, not the parent screen', () => {
    renderApp(['/history/r1/extra'], { history: makeHistory(), signedIn: false })
    expect(screen.getByText('Страница не найдена')).toBeTruthy()
    expect(screen.queryByText('Войдите, чтобы увидеть историю раскладов.')).toBeNull()
  })

  it('an admin route without a staff role fails closed with 403, not 404 (T-050)', async () => {
    renderApp(['/admin'], { source: sourceWith() })
    expect(await screen.findByText('Доступ запрещён')).toBeTruthy()
    expect(screen.queryByText('Страница не найдена')).toBeNull()
    expect(screen.queryByTestId('admin-nav')).toBeNull()
  })

  it('EN 404 page is fully English and links back home', () => {
    const view = renderApp(['/does-not-exist'], { lang: 'en', source: sourceWith() })
    expect(screen.getByText('Page not found')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back home' }).getAttribute('href')).toBe('/')
    expectNoCyrillic(view.container)
  })

  it('history list falls back to the raw spread key when a spread was removed', async () => {
    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 'r-old',
            spreadKey: 'retired-spread',
            lang: 'ru',
            createdAt: '2026-12-11T10:00:00Z',
            cards: [],
          },
        ],
      }),
    })
    renderApp(['/history'], { history })
    const link = await screen.findByRole('link', { name: 'retired-spread' })
    expect(link.getAttribute('href')).toBe('/history/r-old')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0].textContent).toContain('retired-spread')
  })

  it('favorites list falls back to the raw key when a favorited spread was removed', async () => {
    const favorites = makeFavorites({
      listFavorites: vi.fn().mockResolvedValue({
        rows: [{ targetType: 'spread', targetKey: 'retired-spread', createdAt: '2026-12-13T10:00:00Z' }],
      }),
    })
    renderApp(['/favorites'], { favorites })
    const link = await screen.findByRole('link', { name: 'retired-spread' })
    expect(link.getAttribute('href')).toBe('/spread/retired-spread')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })
})

describe('edge sweep: offline / API error states (T-900)', () => {
  it('favorites list error shows a readable alert and no stale list', async () => {
    const favorites = makeFavorites({
      listFavorites: vi.fn().mockResolvedValue({ rows: [], error: 'offline' }),
    })
    renderApp(['/favorites'], { favorites })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('offline')
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.queryByText('Загрузка…')).toBeNull()
  })

  it('favorites remove failure shows the error and keeps the item', async () => {
    const favorites = makeFavorites({
      removeFavorite: vi.fn().mockResolvedValue({ favorited: true, error: 'remove-denied' }),
    })
    renderApp(['/favorites'], { favorites })
    await screen.findByRole('link', { name: 'Три карты' })
    fireEvent.click(screen.getAllByRole('button', { name: 'Убрать' })[0])
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('remove-denied')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Три карты' })).toBeTruthy()
  })

  it('history clear failure shows the error and keeps the history list', async () => {
    const history = makeHistory({
      clearHistory: vi.fn().mockResolvedValue({ ok: false, error: 'clear-denied' }),
    })
    renderApp(['/history'], { history })
    await screen.findByText('Три карты')
    fireEvent.click(screen.getByRole('button', { name: 'Очистить историю' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('clear-denied')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('history reading error shows an alert instead of a blank or stuck page', async () => {
    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({ rows: [], error: 'reading-offline' }),
    })
    renderApp(['/history/r1'], { history })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('reading-offline')
    expect(screen.queryByTestId('history-reading')).toBeNull()
  })

  it('profile ledger error shows the localized alert while balance still renders', async () => {
    const stars = makeStars({
      getLedger: vi.fn().mockResolvedValue({ rows: [], error: 'ledger-down' }),
    })
    renderApp(['/profile'], { stars })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Не удалось загрузить звёзды.')
    expect(alert.textContent).toContain('ledger-down')
    await waitFor(() => expect(screen.getByTestId('stars-balance').textContent).toContain('7'))
  })

  it('a rejected isUnlocked check does not crash and keeps the buy button', async () => {
    const purchase = makePurchase({
      isUnlocked: vi.fn().mockRejectedValue(new Error('offline')),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase,
    })
    const buy = await screen.findByRole('button', { name: 'Купить — 199 ₽' })
    expect((buy as HTMLButtonElement).disabled).toBe(false)
    expect(screen.queryByText('Загрузка…')).toBeNull()
  })

  it('a rejected weekly state check does not crash and offers only the buy button', async () => {
    const purchase = makePurchase()
    const weekly = makeWeekly({
      getFreeState: vi.fn().mockRejectedValue(new Error('offline')),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase,
      weekly,
    })
    expect(await screen.findByRole('button', { name: 'Купить — 199 ₽' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
  })
})

describe('edge sweep: weekly state edge variants (T-900)', () => {
  it('a spread already claimed this week opens the draw flow directly', async () => {
    const weekly = makeWeekly({
      getFreeState: vi.fn().mockResolvedValue({
        status: 'claimed',
        nextResetAt: '2026-12-21T00:00:00.000Z',
      } satisfies WeeklyState),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly,
    })
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Купить/ })).toBeNull()
  })

  it('a spread not eligible for the weekly freebie offers no free button', async () => {
    const weekly = makeWeekly({
      getFreeState: vi.fn().mockResolvedValue({ status: 'not-eligible' } satisfies WeeklyState),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly,
    })
    expect(await screen.findByRole('button', { name: 'Купить — 199 ₽' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Бесплатно/ })).toBeNull()
  })
})

describe('edge sweep: guest actions never call APIs (T-900)', () => {
  it('a guest on a paid spread sees the sign-in prompt and no purchase/weekly API calls', async () => {
    const purchase = makePurchase()
    const weekly = makeWeekly()
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase,
      weekly,
      signedIn: false,
    })
    expect(screen.getByTestId('purchase-signin').textContent).toContain(
      'Войдите, чтобы купить этот расклад.',
    )
    expect(purchase.isUnlocked).not.toHaveBeenCalled()
    expect(purchase.purchase).not.toHaveBeenCalled()
    expect(weekly.getFreeState).not.toHaveBeenCalled()
    expect(weekly.claim).not.toHaveBeenCalled()
  })

  it('a guest on the history list sees the hint and the API is not called', () => {
    const history = makeHistory()
    renderApp(['/history'], { history, signedIn: false })
    expect(screen.getByText('Войдите, чтобы увидеть историю раскладов.')).toBeTruthy()
    expect(history.listReadings).not.toHaveBeenCalled()
  })

  it('a guest opening a history reading sees the hint and the API is not called', () => {
    const history = makeHistory()
    renderApp(['/history/r1'], { history, signedIn: false })
    expect(screen.getByText('Войдите, чтобы увидеть историю раскладов.')).toBeTruthy()
    expect(history.listReadings).not.toHaveBeenCalled()
    expect(screen.queryByTestId('history-reading')).toBeNull()
  })

  it('a guest on favorites sees the hint and the API is not called', () => {
    const favorites = makeFavorites()
    renderApp(['/favorites'], { favorites, signedIn: false })
    expect(screen.getByText('Войдите, чтобы добавлять в избранное.')).toBeTruthy()
    expect(favorites.listFavorites).not.toHaveBeenCalled()
  })
})

describe('edge sweep: language completeness and English screens (T-900)', () => {
  it('every RU string key has a non-empty EN value and vice versa', () => {
    const ruKeys = Object.keys(strings.ru).sort()
    const enKeys = Object.keys(strings.en).sort()
    expect(enKeys).toEqual(ruKeys)
    for (const key of ruKeys as (keyof typeof strings.ru)[]) {
      expect(strings.ru[key].trim().length, `ru.${key}`).toBeGreaterThan(0)
      expect(strings.en[key].trim().length, `en.${key}`).toBeGreaterThan(0)
    }
  })

  it('EN guest hints on all guarded screens are English only and make no API calls', () => {
    const history = makeHistory()
    let view = renderApp(['/history'], { lang: 'en', signedIn: false, history })
    expect(screen.getByText('Sign in to see your reading history.')).toBeTruthy()
    expectNoCyrillic(view.container)
    expect(history.listReadings).not.toHaveBeenCalled()
    view.unmount()

    const favorites = makeFavorites()
    view = renderApp(['/favorites'], { lang: 'en', signedIn: false, favorites })
    expect(screen.getByText('Sign in to save favorites.')).toBeTruthy()
    expectNoCyrillic(view.container)
    expect(favorites.listFavorites).not.toHaveBeenCalled()
    view.unmount()

    const stars = makeStars()
    view = renderApp(['/profile'], { lang: 'en', signedIn: false, stars })
    expect(screen.getByText('Sign in to see your profile.')).toBeTruthy()
    expectNoCyrillic(view.container)
    expect(stars.getBalance).not.toHaveBeenCalled()
    view.unmount()

    view = renderApp(['/spread/three-card'], {
      lang: 'en',
      signedIn: false,
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly: makeWeekly(),
    })
    expect(screen.getByText('Sign in to buy this spread.')).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()
  })

  it('EN empty states are English only', async () => {
    let view = renderApp(['/'], { lang: 'en', source: () => [] })
    expect(await screen.findByText('Spreads coming soon — check back later.')).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/history'], {
      lang: 'en',
      history: makeHistory({ listReadings: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('No readings yet.')).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/favorites'], {
      lang: 'en',
      favorites: makeFavorites({ listFavorites: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('Nothing in favorites yet.')).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/profile'], {
      lang: 'en',
      stars: makeStars({ getLedger: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('No entries yet.')).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()
  })
})

describe('edge sweep: large lists (T-900)', () => {
  it('history list renders a long list of readings with correct links', async () => {
    const rows: HistoryRow[] = Array.from({ length: 40 }, (_, index) => ({
      id: `r-${index}`,
      spreadKey: index % 2 === 0 ? 'three-card' : 'single-pull',
      lang: 'ru',
      createdAt: `2026-11-${String((index % 28) + 1).padStart(2, '0')}T10:00:00Z`,
      cards: [],
    }))
    renderApp(['/history'], { history: makeHistory({ listReadings: vi.fn().mockResolvedValue({ rows }) }) })
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(40))
    const links = within(screen.getByTestId('history')).getAllByRole('link')
    expect(links).toHaveLength(40)
    expect(links[0].getAttribute('href')).toBe('/history/r-0')
    expect(links[39].getAttribute('href')).toBe('/history/r-39')
  })

  it('favorites list renders a long list without dropping entries', async () => {
    const rows: FavoriteEntry[] = Array.from({ length: 30 }, (_, index) => ({
      targetType: 'reading',
      targetKey: `reading-${index}`,
      createdAt: '2026-12-15T10:00:00Z',
    }))
    renderApp(['/favorites'], {
      favorites: makeFavorites({ listFavorites: vi.fn().mockResolvedValue({ rows }) }),
    })
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(30))
    const links = within(screen.getByTestId('favorites')).getAllByRole('link')
    expect(links).toHaveLength(30)
    expect(links[0].getAttribute('href')).toBe('/history/reading-0')
    expect(links[29].getAttribute('href')).toBe('/history/reading-29')
  })
})
