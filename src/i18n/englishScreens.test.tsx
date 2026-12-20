import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from './lang'
import { AppRoutes } from '../App'
import type { SpreadDraw } from '../engine/draw'

afterEach(cleanup)

const CYRILLIC = /[А-Яа-яЁё]/

function renderEn(path: string, extra: { drawFn?: () => SpreadDraw } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang="en">
        <AppRoutes signedIn={false} drawFn={extra.drawFn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('English screens have no mixed-language UI (T-062, AC-19.1)', () => {
  it.each([
    ['catalog', '/'],
    ['spread detail', '/spread/single-pull'],
    ['consultant', '/consultant'],
    ['profile', '/profile'],
    ['history', '/history'],
    ['favorites', '/favorites'],
    ['admin forbidden', '/admin'],
    ['not found', '/unknown-route'],
  ])('%s renders in English only', (_name, path) => {
    renderEn(path)
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(CYRILLIC)
    expect(text.trim()).not.toBe('')
  })

  it('a drawn reading is English only', () => {
    const draw: SpreadDraw = {
      spreadKey: 'three-card',
      cards: [
        { cardKey: 'major-00-fool', orientation: 'upright' },
        { cardKey: 'major-01-magician', orientation: 'reversed' },
        { cardKey: 'major-02-high-priestess', orientation: 'upright' },
      ],
    }
    renderEn('/consultant', { drawFn: () => draw })
    fireEvent.click(screen.getByRole('button', { name: 'Draw cards' }))
    expect(screen.getByTestId('reading-entries').textContent).not.toMatch(CYRILLIC)
  })
})
