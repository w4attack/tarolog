import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AppRoutes } from '../App'
import type { HistoryApi } from '../api/history'

afterEach(cleanup)

function makeHistory(overrides: Partial<HistoryApi> = {}): HistoryApi {
  return {
    saveReading: vi.fn().mockResolvedValue({ ok: true, id: 'r1' }),
    listReadings: vi.fn().mockResolvedValue({ rows: [] }),
    clearHistory: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
}

function renderSpread(history: HistoryApi, signedIn = true) {
  return render(
    <MemoryRouter initialEntries={['/spread/single-pull']}>
      <LangProvider initialLang="ru">
        <AppRoutes history={history} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('spread reading auto-save to history (T-922, S-3/FR-2)', () => {
  it('saves the drawn reading when signed in and confirms', async () => {
    const history = makeHistory()
    renderSpread(history)
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    await waitFor(() =>
      expect(history.saveReading).toHaveBeenCalledWith(
        expect.objectContaining({
          spreadKey: 'single-pull',
          lang: 'ru',
          question: null,
          cards: [expect.objectContaining({ positionIndex: 1 })],
        }),
      ),
    )
    expect(await screen.findByTestId('reading-saved')).toBeTruthy()
  })

  it('does not save when signed out', async () => {
    const history = makeHistory()
    renderSpread(history, false)
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    await screen.findByTestId('reading-flow')
    expect(history.saveReading).not.toHaveBeenCalled()
  })

  it('shows an alert when saving fails', async () => {
    const history = makeHistory({
      saveReading: vi.fn().mockResolvedValue({ ok: false, error: 'boom' }),
    })
    renderSpread(history)
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('boom')
  })
})
