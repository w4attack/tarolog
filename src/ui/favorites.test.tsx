import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { FavoritesApi, FavoriteEntry } from '../api/favorites'
import type { HistoryApi, HistoryRow } from '../api/history'

afterEach(cleanup)

const ENTRIES: FavoriteEntry[] = [
  { targetType: 'spread', targetKey: 'three-card', createdAt: '2026-12-15T10:00:00Z' },
  { targetType: 'reading', targetKey: 'r1', createdAt: '2026-12-14T10:00:00Z' },
]

function makeFavorites(overrides: Partial<FavoritesApi> = {}): FavoritesApi {
  return {
    listFavorites: vi.fn().mockResolvedValue({ rows: ENTRIES }),
    isFavorite: vi.fn().mockResolvedValue(false),
    addFavorite: vi.fn().mockResolvedValue({ favorited: true }),
    removeFavorite: vi.fn().mockResolvedValue({ favorited: false }),
    toggleFavorite: vi.fn().mockResolvedValue({ favorited: true }),
    ...overrides,
  }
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
]

function makeHistory(overrides: Partial<HistoryApi> = {}): HistoryApi {
  return {
    saveReading: vi.fn().mockResolvedValue({ ok: true, id: 'r1' }),
    listReadings: vi.fn().mockResolvedValue({ rows: HISTORY_ROWS }),
    clearHistory: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
}

function renderPage(
  initialEntries: string[],
  options: { favorites?: FavoritesApi; history?: HistoryApi; signedIn?: boolean } = {},
) {
  const { favorites, history, signedIn = true } = options
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LangProvider initialLang="ru">
        <AppRoutes favorites={favorites} history={history} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('favorites UI (T-035)', () => {
  it('guest tapping the favorite button gets a sign-in prompt without calling the API (AC-1.4)', async () => {
    const favorites = makeFavorites()
    renderPage(['/spread/three-card'], { favorites, signedIn: false })
    fireEvent.click(await screen.findByRole('button', { name: 'В избранное' }))
    expect(screen.getByTestId('favorite-signin').textContent).toContain('Войдите, чтобы добавлять в избранное.')
    expect(favorites.isFavorite).not.toHaveBeenCalled()
    expect(favorites.toggleFavorite).not.toHaveBeenCalled()
  })

  it('a signed-in user favorites a spread and the button reflects the new state (AC-9.1)', async () => {
    const favorites = makeFavorites()
    renderPage(['/spread/three-card'], { favorites })
    fireEvent.click(await screen.findByRole('button', { name: 'В избранное' }))
    await waitFor(() => expect(favorites.toggleFavorite).toHaveBeenCalledWith('spread', 'three-card'))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Убрать из избранного' })).toBeTruthy(),
    )
  })

  it('a spread already in favorites offers removal and toggles back', async () => {
    const favorites = makeFavorites({
      isFavorite: vi.fn().mockResolvedValue(true),
      toggleFavorite: vi.fn().mockResolvedValue({ favorited: false }),
    })
    renderPage(['/spread/three-card'], { favorites })
    fireEvent.click(await screen.findByRole('button', { name: 'Убрать из избранного' }))
    await waitFor(() => expect(favorites.toggleFavorite).toHaveBeenCalledWith('spread', 'three-card'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'В избранное' })).toBeTruthy())
  })

  it('double-tap favorite triggers a single toggle call', async () => {
    let resolveToggle!: (result: { favorited: boolean }) => void
    const favorites = makeFavorites({
      toggleFavorite: vi.fn().mockReturnValue(
        new Promise<{ favorited: boolean }>((resolve) => {
          resolveToggle = resolve
        }),
      ),
    })
    renderPage(['/spread/three-card'], { favorites })
    const button = await screen.findByRole('button', { name: 'В избранное' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(favorites.toggleFavorite).toHaveBeenCalledTimes(1)
    resolveToggle({ favorited: true })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Убрать из избранного' })).toBeTruthy(),
    )
  })

  it('a failed toggle shows the error and keeps the current state', async () => {
    const favorites = makeFavorites({
      toggleFavorite: vi.fn().mockResolvedValue({ favorited: false, error: 'network down' }),
    })
    renderPage(['/spread/three-card'], { favorites })
    fireEvent.click(await screen.findByRole('button', { name: 'В избранное' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('network down'))
    expect(screen.getByRole('button', { name: 'В избранное' })).toBeTruthy()
  })

  it('the favorites list shows spreads and readings with links (AC-9.1/9.2)', async () => {
    renderPage(['/favorites'], { favorites: makeFavorites() })
    const spreadLink = await screen.findByRole('link', { name: 'Три карты' })
    expect(spreadLink.getAttribute('href')).toBe('/spread/three-card')
    const readingLink = screen.getByRole('link', { name: 'Сохранённый расклад' })
    expect(readingLink.getAttribute('href')).toBe('/history/r1')
  })

  it('removing an entry from the list drops it immediately', async () => {
    const favorites = makeFavorites()
    renderPage(['/favorites'], { favorites })
    await screen.findByRole('link', { name: 'Три карты' })
    const rows = screen.getAllByRole('listitem')
    fireEvent.click(screen.getAllByRole('button', { name: 'Убрать' })[0])
    await waitFor(() =>
      expect(favorites.removeFavorite).toHaveBeenCalledWith('spread', 'three-card'),
    )
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(rows.length - 1))
    expect(screen.queryByRole('link', { name: 'Три карты' })).toBeNull()
  })

  it('an empty favorites list shows the empty state', async () => {
    renderPage(['/favorites'], {
      favorites: makeFavorites({ listFavorites: vi.fn().mockResolvedValue({ rows: [] }) }),
    })
    expect(await screen.findByText('В избранном пока пусто.')).toBeTruthy()
  })

  it('a guest on the favorites page sees the sign-in hint', async () => {
    renderPage(['/favorites'], { favorites: makeFavorites(), signedIn: false })
    expect(screen.getByText('Войдите, чтобы добавлять в избранное.')).toBeTruthy()
  })

  it('a reading page shows the favorite toggle for the reading', async () => {
    const favorites = makeFavorites({
      isFavorite: vi.fn().mockResolvedValue(true),
      toggleFavorite: vi.fn().mockResolvedValue({ favorited: false }),
    })
    renderPage(['/history/r1'], { favorites, history: makeHistory() })
    fireEvent.click(await screen.findByRole('button', { name: 'Убрать из избранного' }))
    await waitFor(() => expect(favorites.toggleFavorite).toHaveBeenCalledWith('reading', 'r1'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'В избранное' })).toBeTruthy())
  })
})
