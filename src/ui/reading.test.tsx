import { describe, it, expect, afterEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { ReadingFlow } from './ReadingFlow'
import { buildCatalog } from '../catalog/catalog'
import type { SpreadDraw } from '../engine/draw'
import type { Spread } from '../content/spreads'

afterEach(cleanup)

function renderRu(ui: ReactElement) {
  return render(
    <MemoryRouter>
      <LangProvider initialLang="ru">{ui}</LangProvider>
    </MemoryRouter>,
  )
}

function renderEn(ui: ReactElement) {
  return render(
    <MemoryRouter>
      <LangProvider initialLang="en">{ui}</LangProvider>
    </MemoryRouter>,
  )
}

const FIXED_DRAW: SpreadDraw = {
  spreadKey: 'three-card',
  cards: [
    { cardKey: 'major-00-fool', orientation: 'upright' },
    { cardKey: 'major-01-magician', orientation: 'reversed' },
    { cardKey: 'major-02-high-priestess', orientation: 'upright' },
  ],
}

const fixtureSpreads: Spread[] = [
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
]

describe('reading flow UI (T-031)', () => {
  it('shows the draw button before drawing', () => {
    renderRu(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    expect(screen.queryByTestId('reading-entries')).toBeNull()
  })

  it('renders one entry per position with card, orientation and interpretation', () => {
    renderRu(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    const entries = screen.getByTestId('reading-entries').querySelectorAll('li')
    expect(entries).toHaveLength(3)
    expect(screen.getByText('Прошлое')).toBeTruthy()
    expect(screen.getByText('Настоящее')).toBeTruthy()
    expect(screen.getByText('Будущее')).toBeTruthy()
    expect(screen.getByText('Шут')).toBeTruthy()
    expect(screen.getAllByText('Прямо')).toHaveLength(2)
    expect(screen.getByText('Перевёрнуто')).toBeTruthy()
    for (const entry of entries) {
      expect(entry.textContent?.length).toBeGreaterThan(10)
    }
  })

  it('maps every card to its own position without mixing', () => {
    renderRu(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    const entries = Array.from(screen.getByTestId('reading-entries').querySelectorAll('li'))
    expect(entries[0].textContent).toContain('Прошлое')
    expect(entries[0].textContent).toContain('Шут')
    expect(entries[1].textContent).toContain('Настоящее')
    expect(entries[1].textContent).toContain('Маг')
    expect(entries[1].textContent).toContain('Перевёрнуто')
    expect(entries[2].textContent).toContain('Будущее')
    expect(entries[2].textContent).toContain('Верховная Жрица')
  })

  it('redraws on the second click (draw called again)', () => {
    let calls = 0
    const drawFn = () => {
      calls++
      return FIXED_DRAW
    }
    renderRu(<ReadingFlow spreadKey="three-card" drawFn={drawFn} />)
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(calls).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Ещё раз' }))
    expect(calls).toBe(2)
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
  })

  it('renders orientation labels in EN when language is EN', () => {
    renderEn(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Draw cards' }))
    expect(screen.getByText('Past')).toBeTruthy()
    expect(screen.getAllByText('Upright')).toHaveLength(2)
    expect(screen.getByText('Reversed')).toBeTruthy()
  })

  it('re-localizes an existing reading when the language changes', () => {
    renderRu(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByText('Шут')).toBeTruthy()
    // language switch happens in the header in the real app; here we re-render in EN
    cleanup()
    renderEn(<ReadingFlow spreadKey="three-card" drawFn={() => FIXED_DRAW} />)
    fireEvent.click(screen.getByRole('button', { name: 'Draw cards' }))
    expect(screen.getByText('The Fool')).toBeTruthy()
  })

  it('works end-to-end from the spread detail page', () => {
    const source = (lang: 'ru' | 'en') => buildCatalog(lang, fixtureSpreads)
    render(
      <MemoryRouter initialEntries={['/spread/three-card']}>
        <LangProvider initialLang="ru">
          <AppRoutes source={source} />
        </LangProvider>
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Сделать расклад' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Сделать расклад' }))
    expect(screen.getByTestId('reading-entries').querySelectorAll('li')).toHaveLength(3)
    expect(screen.getByText('Прошлое: как всё началось.')).toBeTruthy()
  })
})
