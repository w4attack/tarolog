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

const NETWORK_ERROR_RU = 'Не удалось подключиться. Проверьте соединение и попробуйте ещё раз.'
const NETWORK_ERROR_EN = 'Could not connect. Check your connection and try again.'
const READING_UNAVAILABLE_RU = 'Расклад больше недоступен — прочтение не удалось восстановить.'
const READING_UNAVAILABLE_EN = 'This spread is no longer available — the reading could not be restored.'

describe('T-916: empty states need an action', () => {
  it('empty catalog offers a link to the Consultant tab', async () => {
    renderApp(['/'], { source: () => [] })
    expect(await screen.findByText('Расклады скоро появятся — загляните позже.')).toBeTruthy()
    const action = screen.getByRole('link', { name: 'Открыть Консультанта' })
    expect(action.getAttribute('href')).toBe('/consultant')
  })

  it('empty history keeps its text and links to the catalog', async () => {
    renderApp(['/history'], {
      history: makeHistory({ listReadings: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('Пока нет раскладов.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'К каталогу' }).getAttribute('href')).toBe('/')
  })

  it('empty favorites keeps its text and links to the catalog', async () => {
    renderApp(['/favorites'], {
      favorites: makeFavorites({ listFavorites: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('В избранном пока пусто.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'К каталогу' }).getAttribute('href')).toBe('/')
  })

  it('empty profile ledger keeps its text and shows a hint plus catalog link', async () => {
    renderApp(['/profile'], {
      stars: makeStars({ getLedger: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('Движений пока нет.')).toBeTruthy()
    expect(screen.getByText('Звёзды появятся здесь после первых начислений.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'К каталогу' }).getAttribute('href')).toBe('/')
  })
})

describe('T-916: retry on API error re-runs the failed load or action', () => {
  it('history list error offers retry and recovers the list', async () => {
    const listReadings = vi
      .fn()
      .mockResolvedValueOnce({ rows: [], error: 'offline' })
      .mockResolvedValueOnce({ rows: HISTORY_ROWS })
    renderApp(['/history'], { history: makeHistory({ listReadings }) })
    expect(await screen.findByText('offline')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listReadings).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('link', { name: 'Три карты' })).toBeTruthy()
    expect(screen.queryByText('offline')).toBeNull()
  })

  it('history reading error offers retry and recovers the reading', async () => {
    const listReadings = vi
      .fn()
      .mockResolvedValueOnce({ rows: [], error: 'reading-offline' })
      .mockResolvedValueOnce({ rows: HISTORY_ROWS })
    renderApp(['/history/r1'], { history: makeHistory({ listReadings }) })
    expect(await screen.findByText('reading-offline')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listReadings).toHaveBeenCalledTimes(2))
    expect(await screen.findByTestId('history-reading')).toBeTruthy()
    expect(screen.queryByText('reading-offline')).toBeNull()
  })

  it('favorites list error offers retry and recovers the list', async () => {
    const listFavorites = vi
      .fn()
      .mockResolvedValueOnce({ rows: [], error: 'fav-offline' })
      .mockResolvedValueOnce({ rows: FAVORITE_ENTRIES })
    renderApp(['/favorites'], { favorites: makeFavorites({ listFavorites }) })
    expect(await screen.findByText('fav-offline')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listFavorites).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('link', { name: 'Три карты' })).toBeTruthy()
    expect(screen.queryByText('fav-offline')).toBeNull()
  })

  it('favorites remove error offers retry that repeats the removal', async () => {
    const removeFavorite = vi
      .fn()
      .mockResolvedValueOnce({ favorited: true, error: 'remove-denied' })
      .mockResolvedValueOnce({ favorited: false })
    renderApp(['/favorites'], { favorites: makeFavorites({ removeFavorite }) })
    await screen.findByRole('link', { name: 'Три карты' })
    fireEvent.click(screen.getAllByRole('button', { name: 'Убрать' })[0])
    expect(await screen.findByText('remove-denied')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(removeFavorite).toHaveBeenCalledTimes(2))
    expect(removeFavorite).toHaveBeenLastCalledWith('spread', 'three-card')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Три карты' })).toBeNull())
    expect(screen.queryByText('remove-denied')).toBeNull()
  })

  it('profile ledger error offers retry and recovers the ledger', async () => {
    const getLedger = vi
      .fn()
      .mockResolvedValueOnce({ rows: [], error: 'ledger-down' })
      .mockResolvedValueOnce({ rows: LEDGER })
    renderApp(['/profile'], { stars: makeStars({ getLedger }) })
    expect(await screen.findByText(/ledger-down/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(getLedger).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('listitem')).toBeTruthy()
    expect(screen.getByRole('listitem').textContent).toContain('+10')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('spread purchase error offers retry that repeats the purchase and unlocks', async () => {
    const purchase = makePurchase({
      purchase: vi
        .fn()
        .mockResolvedValueOnce({ status: 'error', error: 'gateway-down' })
        .mockResolvedValueOnce({ status: 'unlocked', order: null }),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase,
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Купить — 199 ₽' }))
    expect(await screen.findByText('gateway-down')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(purchase.purchase).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByText('gateway-down')).toBeNull()
  })

  it('weekly claim error offers retry that repeats the claim and unlocks', async () => {
    const weekly = makeWeekly({
      claim: vi
        .fn()
        .mockResolvedValueOnce({ status: 'error', error: 'claim-down' })
        .mockResolvedValueOnce(CLAIMED),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly,
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Бесплатно на этой неделе' }))
    expect(await screen.findByText('claim-down')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(weekly.claim).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByText('claim-down')).toBeNull()
  })

  it('favorite toggle error offers retry that repeats the toggle', async () => {
    const favorites = makeFavorites({
      toggleFavorite: vi
        .fn()
        .mockResolvedValueOnce({ favorited: false, error: 'toggle-down' })
        .mockResolvedValueOnce({ favorited: true }),
    })
    renderApp(['/spread/three-card'], { favorites })
    fireEvent.click(await screen.findByRole('button', { name: 'В избранное' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('toggle-down'))
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(favorites.toggleFavorite).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Убрать из избранного' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('T-916: HistoryReadingPage crash guard for removed spread / broken row', () => {
  const OLD_ROW: HistoryRow = {
    id: 'r-old',
    spreadKey: 'retired-spread',
    lang: 'ru',
    createdAt: '2026-12-11T10:00:00Z',
    cards: [],
  }

  it('a reading whose spread was removed renders the unavailable state, not a crash', async () => {
    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({ rows: [OLD_ROW] }),
    })
    renderApp(['/history/r-old'], { history })
    expect(await screen.findByText(READING_UNAVAILABLE_RU)).toBeTruthy()
    expect(screen.queryByTestId('history-reading')).toBeNull()
    const section = screen.getByTestId('history-reading-unavailable')
    expect(within(section).getByRole('link', { name: 'История' }).getAttribute('href')).toBe('/history')
  })

  it('a reading with an unknown card still renders the unavailable state', async () => {
    const broken: HistoryRow = {
      ...HISTORY_ROWS[0],
      id: 'r-broken',
      cards: [
        { positionIndex: 1, cardKey: 'missing-card-a', orientation: 'upright' },
        { positionIndex: 2, cardKey: 'missing-card-b', orientation: 'upright' },
        { positionIndex: 3, cardKey: 'missing-card-c', orientation: 'upright' },
      ],
    }
    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({ rows: [broken] }),
    })
    renderApp(['/history/r-broken'], { history })
    expect(await screen.findByText(READING_UNAVAILABLE_RU)).toBeTruthy()
    expect(screen.getByTestId('history-reading-unavailable')).toBeTruthy()
  })

  it('EN unavailable reading state is English only with a history link', async () => {
    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({ rows: [OLD_ROW] }),
    })
    const view = renderApp(['/history/r-old'], { lang: 'en', history })
    expect(await screen.findByText(READING_UNAVAILABLE_EN)).toBeTruthy()
    const section = screen.getByTestId('history-reading-unavailable')
    expect(within(section).getByRole('link', { name: 'History' }).getAttribute('href')).toBe('/history')
    expectNoCyrillic(view.container)
  })
})

describe('T-916: rejected API promises become error states with retry', () => {
  it('history list rejection shows the localized network error and retry recovers', async () => {
    const listReadings = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ rows: HISTORY_ROWS })
    renderApp(['/history'], { history: makeHistory({ listReadings }) })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(NETWORK_ERROR_RU)
    expect(screen.queryByText('Загрузка…')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listReadings).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('link', { name: 'Три карты' })).toBeTruthy()
  })

  it('history reading rejection shows the localized network error and retry recovers', async () => {
    const listReadings = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ rows: HISTORY_ROWS })
    renderApp(['/history/r1'], { history: makeHistory({ listReadings }) })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(NETWORK_ERROR_RU)
    expect(screen.queryByTestId('history-reading')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listReadings).toHaveBeenCalledTimes(2))
    expect(await screen.findByTestId('history-reading')).toBeTruthy()
  })

  it('favorites list rejection shows the localized network error and retry recovers', async () => {
    const listFavorites = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ rows: FAVORITE_ENTRIES })
    renderApp(['/favorites'], { favorites: makeFavorites({ listFavorites }) })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    expect(screen.queryByText('Загрузка…')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(listFavorites).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('link', { name: 'Три карты' })).toBeTruthy()
  })

  it('favorites remove rejection keeps the row, shows the error and retry removes it', async () => {
    const removeFavorite = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ favorited: false })
    renderApp(['/favorites'], { favorites: makeFavorites({ removeFavorite }) })
    await screen.findByRole('link', { name: 'Три карты' })
    const removeBtn = screen.getAllByRole('button', { name: 'Убрать' })[0]
    fireEvent.click(removeBtn)
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect((removeBtn as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(removeFavorite).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Три карты' })).toBeNull())
  })

  it('profile rejected balance shows the localized error and retry recovers', async () => {
    const getBalance = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ balance: 9 })
    renderApp(['/profile'], { stars: makeStars({ getBalance }) })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByTestId('stars-balance').textContent).toContain('9'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('profile rejected ledger shows the localized error and retry recovers', async () => {
    const getLedger = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ rows: LEDGER })
    renderApp(['/profile'], { stars: makeStars({ getLedger }) })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(getLedger).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('listitem')).toBeTruthy()
  })

  it('rejected purchase shows the localized error, resets pending and retry succeeds', async () => {
    const purchase = makePurchase({
      purchase: vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ status: 'unlocked', order: null }),
    })
    renderApp(['/spread/three-card'], { source: sourceWith({ prices: PRICES }), purchase })
    const buy = await screen.findByRole('button', { name: 'Купить — 199 ₽' })
    fireEvent.click(buy)
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    expect((screen.getByRole('button', { name: 'Купить — 199 ₽' }) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(purchase.purchase).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
  })

  it('rejected weekly claim shows the localized error, resets pending and retry succeeds', async () => {
    const weekly = makeWeekly({
      claim: vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(CLAIMED),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly,
    })
    const claimBtn = await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })
    fireEvent.click(claimBtn)
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    expect((screen.getByRole('button', { name: 'Бесплатно на этой неделе' }) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(weekly.claim).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
  })

  it('rejected isUnlocked check shows the localized error and retry recovers', async () => {
    const purchase = makePurchase({
      isUnlocked: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(true),
    })
    renderApp(['/spread/three-card'], { source: sourceWith({ prices: PRICES }), purchase })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(purchase.isUnlocked).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('rejected weekly state check shows the localized error and retry recovers', async () => {
    const weekly = makeWeekly({
      getFreeState: vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ status: 'available' } satisfies WeeklyState),
    })
    renderApp(['/spread/three-card'], {
      source: sourceWith({ prices: PRICES }),
      purchase: makePurchase(),
      weekly,
    })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(weekly.getFreeState).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Бесплатно на этой неделе' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('favorite initial check rejection shows the localized error and retry recovers', async () => {
    const favorites = makeFavorites({
      isFavorite: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(true),
    })
    renderApp(['/spread/three-card'], { favorites })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(favorites.isFavorite).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Убрать из избранного' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('favorite toggle rejection resets pending and retry completes the toggle', async () => {
    const favorites = makeFavorites({
      toggleFavorite: vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ favorited: true }),
    })
    renderApp(['/spread/three-card'], { favorites })
    fireEvent.click(await screen.findByRole('button', { name: 'В избранное' }))
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_RU)
    const addBtn = screen.getByRole('button', { name: 'В избранное' }) as HTMLButtonElement
    expect(addBtn.disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => expect(favorites.toggleFavorite).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Убрать из избранного' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('T-916: double-tap guards for clear history and remove favorite', () => {
  it('double-tap clear history triggers a single clear call and disables while pending', async () => {
    let resolveClear!: (result: { ok: boolean }) => void
    const clearHistory = vi.fn().mockReturnValue(
      new Promise<{ ok: boolean }>((resolve) => {
        resolveClear = resolve
      }),
    )
    renderApp(['/history'], { history: makeHistory({ clearHistory }) })
    await screen.findByText('Три карты')
    const clearBtn = screen.getByRole('button', { name: 'Очистить историю' })
    fireEvent.click(clearBtn)
    fireEvent.click(clearBtn)
    expect(clearHistory).toHaveBeenCalledTimes(1)
    await waitFor(() => expect((clearBtn as HTMLButtonElement).disabled).toBe(true))
    resolveClear({ ok: true })
    await waitFor(() => expect(screen.getByText('Пока нет раскладов.')).toBeTruthy())
    expect((screen.getByRole('link', { name: 'К каталогу' }))).toBeTruthy()
  })

  it('double-tap row remove triggers a single remove call and disables that row while pending', async () => {
    let resolveRemove!: (result: { favorited: boolean }) => void
    const removeFavorite = vi.fn().mockReturnValue(
      new Promise<{ favorited: boolean }>((resolve) => {
        resolveRemove = resolve
      }),
    )
    renderApp(['/favorites'], { favorites: makeFavorites({ removeFavorite }) })
    await screen.findByRole('link', { name: 'Три карты' })
    const buttons = screen.getAllByRole('button', { name: 'Убрать' })
    fireEvent.click(buttons[0])
    fireEvent.click(buttons[0])
    expect(removeFavorite).toHaveBeenCalledTimes(1)
    await waitFor(() => expect((buttons[0] as HTMLButtonElement).disabled).toBe(true))
    resolveRemove({ favorited: false })
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(screen.queryByRole('link', { name: 'Три карты' })).toBeNull()
  })
})

describe('T-916: EN touched screens have no Russian leakage', () => {
  it('EN empty states, retry alerts and unavailable reading are English only', async () => {
    let view = renderApp(['/'], { lang: 'en', source: () => [] })
    expect(await screen.findByText('Spreads coming soon — check back later.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open the Consultant' }).getAttribute('href')).toBe('/consultant')
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/history'], {
      lang: 'en',
      history: makeHistory({ listReadings: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('No readings yet.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to catalog' }).getAttribute('href')).toBe('/')
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/favorites'], {
      lang: 'en',
      favorites: makeFavorites({ listFavorites: vi.fn().mockResolvedValue({ rows: [], error: 'offline' }) }),
    })
    expect((await screen.findByRole('alert')).textContent).toContain('offline')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()

    view = renderApp(['/profile'], {
      lang: 'en',
      stars: makeStars({ getLedger: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('No entries yet.')).toBeTruthy()
    expect(screen.getByText('Stars will appear here once issued.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to catalog' }).getAttribute('href')).toBe('/')
    expectNoCyrillic(view.container)
    view.unmount()

    const history = makeHistory({
      listReadings: vi.fn().mockResolvedValue({
        rows: [{ id: 'r-old', spreadKey: 'retired-spread', lang: 'en', createdAt: '2026-12-11T10:00:00Z', cards: [] }],
      }),
    })
    view = renderApp(['/history/r-old'], { lang: 'en', history })
    expect(await screen.findByText(READING_UNAVAILABLE_EN)).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()

    const failed = makeHistory({ listReadings: vi.fn().mockRejectedValue(new Error('offline')) })
    view = renderApp(['/history'], { lang: 'en', history: failed })
    expect((await screen.findByRole('alert')).textContent).toContain(NETWORK_ERROR_EN)
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
    expectNoCyrillic(view.container)
    view.unmount()
  })
})
