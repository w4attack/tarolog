import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { HistoryApi, HistoryRow } from '../api/history'

afterEach(cleanup)

const ROWS: HistoryRow[] = [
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

function makeService(overrides: Partial<HistoryApi> = {}): HistoryApi {
  return {
    saveReading: vi.fn().mockResolvedValue({ ok: true, id: 'r1' }),
    listReadings: vi.fn().mockResolvedValue({ rows: ROWS }),
    clearHistory: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
}

function renderPage(initialEntries: string[] = ['/history'], service?: HistoryApi, signedIn = true) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LangProvider initialLang="ru">
        <AppRoutes history={service} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('reading history UI (T-032)', () => {
  it('shows a sign-in hint for guests', async () => {
    renderPage(['/history'], undefined, false)
    expect(screen.getByText('Войдите, чтобы увидеть историю раскладов.')).toBeTruthy()
  })

  it('lists past readings with spread name and date', async () => {
    renderPage(['/history'], makeService())
    await waitFor(() => expect(screen.getByText('Три карты')).toBeTruthy())
    expect(screen.getByText('Одиночный выпад')).toBeTruthy()
    expect(screen.getByText(/10 дек/)).toBeTruthy()
    expect(screen.getByText(/12 дек/)).toBeTruthy()
  })

  it('shows an empty state when there are no readings', async () => {
    renderPage(['/history'], makeService({ listReadings: vi.fn().mockResolvedValue({ rows: [] }) }))
    await waitFor(() => expect(screen.getByText('Пока нет раскладов.')).toBeTruthy())
  })

  it('clears the history and shows the empty state', async () => {
    const service = makeService()
    renderPage(['/history'], service)
    await waitFor(() => expect(screen.getByText('Три карты')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Очистить историю' }))
    await waitFor(() => expect(service.clearHistory).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText('Пока нет раскладов.')).toBeTruthy())
  })

  it('opens an old reading with its cards and interpretations', async () => {
    renderPage(['/history/r1'], makeService())
    await waitFor(() => expect(screen.getByText('Прошлое')).toBeTruthy())
    expect(screen.getByText('Шут')).toBeTruthy()
    expect(screen.getByText('Маг')).toBeTruthy()
    expect(screen.getByText('Перевёрнуто')).toBeTruthy()
    expect(screen.getByText('Верховная Жрица')).toBeTruthy()
  })

  it('shows 404 for an unknown reading id', async () => {
    renderPage(['/history/nope'], makeService())
    await waitFor(() => expect(screen.getByText('Страница не найдена')).toBeTruthy())
  })

  it('surfaces a list error from the API', async () => {
    renderPage(['/history'], makeService({ listReadings: vi.fn().mockResolvedValue({ rows: [], error: 'network down' }) }))
    await waitFor(() => expect(screen.getByText('network down')).toBeTruthy())
  })
})
