import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import type { SpreadDraw } from '../engine/draw'
import type { HistoryApi } from '../api/history'
import { getSpread } from '../content/spreads'

afterEach(cleanup)

const FOOL = 'major-00-fool'

const DRAW: SpreadDraw = {
  spreadKey: 'three-card',
  cards: [
    { cardKey: FOOL, orientation: 'upright' },
    { cardKey: 'major-01-magician', orientation: 'reversed' },
    { cardKey: 'major-02-high-priestess', orientation: 'upright' },
  ],
}

function renderAt(
  path: string,
  options: {
    overrides?: ContentOverrides
    inactiveSpreads?: string[]
    drawFn?: (cardCount: number) => SpreadDraw
    history?: HistoryApi
    lang?: Lang
  } = {},
) {
  const { overrides, inactiveSpreads, drawFn, history, lang = 'ru' } = options
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang={lang}>
        <AppRoutes
          overrides={overrides}
          inactiveSpreads={inactiveSpreads}
          drawFn={drawFn}
          history={history}
          signedIn
        />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('content overrides reach user readings (AC-14.1)', () => {
  it('uses the overridden meaning in a fresh consultant reading', () => {
    renderAt('/consultant', {
      overrides: { [FOOL]: { upright: { ru: 'Особое значение из админки' } } },
      drawFn: () => DRAW,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByTestId('reading-entries').textContent).toContain(
      'Особое значение из админки',
    )
  })

  it('uses the overridden meaning in a saved history reading', async () => {
    const history: HistoryApi = {
      saveReading: vi.fn(),
      clearHistory: vi.fn(),
      listReadings: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 'r1',
            spreadKey: 'single-pull',
            lang: 'ru',
            createdAt: '2026-12-20T10:00:00Z',
            cards: [{ cardKey: FOOL, orientation: 'upright' }],
          },
        ],
      }),
    }
    renderAt('/history/r1', {
      history,
      overrides: { [FOOL]: { upright: { ru: 'Переопределённый текст' } } },
    })
    const entries = await screen.findByTestId('reading-entries')
    expect(entries.textContent).toContain('Переопределённый текст')
  })
})

describe('inactive spreads are hidden from users (AC-14.2)', () => {
  it('omits an inactive spread from the catalog', () => {
    const hidden = getSpread('single-pull')!
    const visible = getSpread('three-card')!
    renderAt('/', { inactiveSpreads: [hidden.key] })
    expect(screen.queryByText(hidden.nameRu)).toBeNull()
    expect(screen.getByText(visible.nameRu)).toBeTruthy()
  })

  it('treats a direct link to an inactive spread as not found', () => {
    renderAt('/spread/single-pull', { inactiveSpreads: ['single-pull'] })
    expect(screen.getByTestId('not-found')).toBeTruthy()
  })

  it('keeps an active spread reachable', () => {
    const visible = getSpread('three-card')!
    renderAt('/spread/three-card', { inactiveSpreads: ['single-pull'] })
    expect(screen.getByRole('heading', { name: visible.nameRu })).toBeTruthy()
  })
})
