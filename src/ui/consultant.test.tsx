import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { HistoryApi } from '../api/history'
import type { SpreadDraw } from '../engine/draw'

afterEach(cleanup)

const DRAW_A: SpreadDraw = {
  spreadKey: 'three-card',
  cards: [
    { cardKey: 'major-00-fool', orientation: 'upright' },
    { cardKey: 'major-01-magician', orientation: 'reversed' },
    { cardKey: 'major-02-high-priestess', orientation: 'upright' },
  ],
}

const DRAW_B: SpreadDraw = {
  spreadKey: 'three-card',
  cards: [
    { cardKey: 'major-03-empress', orientation: 'upright' },
    { cardKey: 'major-04-emperor', orientation: 'upright' },
    { cardKey: 'major-05-hierophant', orientation: 'reversed' },
  ],
}

function makeHistory(overrides: Partial<HistoryApi> = {}): HistoryApi {
  return {
    saveReading: vi.fn().mockResolvedValue({ ok: true, id: 'r1' }),
    listReadings: vi.fn().mockResolvedValue({ rows: [] }),
    clearHistory: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
}

function renderConsultant(
  options: { history?: HistoryApi; signedIn?: boolean; drawFn?: (cardCount: number) => SpreadDraw; entry?: string } = {},
) {
  const { history, signedIn = true, drawFn, entry = '/consultant' } = options
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <LangProvider initialLang="ru">
        <AppRoutes history={history} signedIn={signedIn} drawFn={drawFn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('consultant UI (T-040)', () => {
  it('renders the flow: question input, card count choice and draw button', () => {
    renderConsultant()
    expect(screen.getByTestId('consultant')).toBeTruthy()
    expect(screen.getByLabelText('Ваш вопрос')).toBeTruthy()
    const count = screen.getByRole('combobox', { name: 'Количество карт' }) as HTMLSelectElement
    expect(count.value).toBe('3')
    expect(Array.from(count.options).map((o) => o.value)).toEqual(['1', '3', '7', '10'])
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByTestId('reading-entries')).toBeNull()
  })

  it('is reachable from the header navigation link', () => {
    renderConsultant({ entry: '/' })
    fireEvent.click(screen.getByRole('link', { name: 'Консультант' }))
    expect(screen.getByTestId('consultant')).toBeTruthy()
  })

  it('draws exactly the chosen number of cards (AC-6.1)', () => {
    renderConsultant()
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
    fireEvent.change(screen.getByRole('combobox', { name: 'Количество карт' }), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ещё раз' }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(10)
  })

  it('passes the selected card count to the draw function', () => {
    const drawFn = vi.fn(() => DRAW_A)
    renderConsultant({ drawFn })
    fireEvent.change(screen.getByRole('combobox', { name: 'Количество карт' }), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(drawFn).toHaveBeenCalledWith(1)
  })

  it('shows the typed question together with the cards and positions', () => {
    renderConsultant({ drawFn: () => DRAW_A })
    fireEvent.change(screen.getByLabelText('Ваш вопрос'), { target: { value: 'Что мне важно увидеть?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByTestId('consultant-question').textContent).toContain('Что мне важно увидеть?')
    const entries = screen.getByTestId('reading-entries').querySelectorAll('li')
    expect(entries).toHaveLength(3)
    expect(screen.getByText('Прошлое')).toBeTruthy()
    expect(screen.getByText('Шут')).toBeTruthy()
  })

  it('saves the reading to history when signed in (AC-6.2)', async () => {
    const history = makeHistory()
    renderConsultant({ history, drawFn: () => DRAW_A })
    fireEvent.change(screen.getByLabelText('Ваш вопрос'), { target: { value: 'Что мне важно увидеть?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить в историю' }))
    await waitFor(() => expect(history.saveReading).toHaveBeenCalledTimes(1))
    const input = (history.saveReading as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(input.spreadKey).toBe('three-card')
    expect(input.lang).toBe('ru')
    expect(input.question).toBe('Что мне важно увидеть?')
    expect(input.cards).toHaveLength(3)
    expect(input.cards[0]).toEqual({ positionIndex: 1, cardKey: 'major-00-fool', orientation: 'upright' })
    expect(await screen.findByTestId('consultant-saved')).toBeTruthy()
  })
})

describe('consultant edge cases (T-041)', () => {
  it('shows an empty-question hint and still allows drawing (AC-6.3)', () => {
    renderConsultant({ drawFn: () => DRAW_A })
    expect(screen.getByTestId('consultant-empty-hint').textContent).toContain('Вопрос необязателен')
    fireEvent.change(screen.getByLabelText('Ваш вопрос'), { target: { value: 'Мой вопрос' } })
    expect(screen.queryByTestId('consultant-empty-hint')).toBeNull()
    fireEvent.change(screen.getByLabelText('Ваш вопрос'), { target: { value: '' } })
    expect(screen.getByTestId('consultant-empty-hint')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
    expect(screen.queryByTestId('consultant-question')).toBeNull()
  })

  it('limits the question to 300 characters (schema readings.question)', () => {
    renderConsultant()
    const input = screen.getByLabelText('Ваш вопрос') as HTMLTextAreaElement
    expect(input.getAttribute('maxlength')).toBe('300')
    fireEvent.change(input, { target: { value: 'а'.repeat(301) } })
    expect((screen.getByLabelText('Ваш вопрос') as HTMLTextAreaElement).value).toHaveLength(300)
  })

  it('repeated draws redraw with new cards and reset the saved state', async () => {
    const drawFn = vi.fn().mockReturnValueOnce(DRAW_A).mockReturnValueOnce(DRAW_B)
    const history = makeHistory()
    renderConsultant({ history, drawFn })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByText('Шут')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить в историю' }))
    await screen.findByTestId('consultant-saved')
    fireEvent.click(screen.getByRole('button', { name: 'Ещё раз' }))
    expect(drawFn).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Императрица')).toBeTruthy()
    expect(screen.queryByText('Шут')).toBeNull()
    expect(screen.queryByTestId('consultant-saved')).toBeNull()
    expect(history.saveReading).toHaveBeenCalledTimes(1)
  })

  it('a guest clicking save sees a sign-in hint without any API call', () => {
    const history = makeHistory()
    renderConsultant({ history, signedIn: false, drawFn: () => DRAW_A })
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить в историю' }))
    expect(screen.getByTestId('consultant-signin').textContent).toContain('Войдите, чтобы сохранять расклады.')
    expect(history.saveReading).not.toHaveBeenCalled()
    expect(screen.queryByTestId('consultant-saved')).toBeNull()
  })
})
