import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { ReadingFlow } from './ReadingFlow'
import { strings } from '../i18n/strings'
import type { SpreadDraw } from '../engine/draw'
import { READING_REVEAL_MODE_KEY, setReadingRevealMode } from './displayPrefs'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

const DRAW: SpreadDraw = {
  spreadKey: 'three-card',
  cards: [
    { cardKey: 'major-00-fool', orientation: 'upright' },
    { cardKey: 'major-01-magician', orientation: 'reversed' },
    { cardKey: 'major-02-high-priestess', orientation: 'upright' },
  ],
}

function renderFlow(lang: 'ru' | 'en' = 'ru') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <ReadingFlow spreadKey="three-card" drawFn={() => DRAW} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('reading reveal mode (T-951)', () => {
  it('shows all cards at once by default', () => {
    renderFlow()
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
    expect(screen.queryByTestId('reading-next-card')).toBeNull()
  })

  it('reveals cards one by one with a Next card button in step mode', () => {
    setReadingRevealMode('step')
    expect(window.localStorage.getItem(READING_REVEAL_MODE_KEY)).toBe('step')
    renderFlow()
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(1)
    expect(screen.getByTestId('reading-progress').textContent).toContain('1 / 3')

    fireEvent.click(screen.getByTestId('reading-next-card'))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(2)

    fireEvent.click(screen.getByTestId('reading-next-card'))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
    expect(screen.queryByTestId('reading-next-card')).toBeNull()
  })

  it('restarts from the first card on redraw in step mode', () => {
    setReadingRevealMode('step')
    renderFlow()
    fireEvent.click(screen.getByRole('button', { name: strings.ru.drawButton }))
    fireEvent.click(screen.getByTestId('reading-next-card'))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: strings.ru.redrawButton }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(1)
    expect(screen.getByTestId('reading-next-card')).toBeTruthy()
  })

  it('localizes the Next card button in English', () => {
    setReadingRevealMode('step')
    renderFlow('en')
    fireEvent.click(screen.getByRole('button', { name: strings.en.drawButton }))
    expect(screen.getByTestId('reading-next-card').textContent).toBe(strings.en.readingNextCard)
  })
})
