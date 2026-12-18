import { describe, it, expect, afterEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { buildCatalog } from '../catalog/catalog'
import type { Spread } from '../content/spreads'
import { SpreadCatalog } from './SpreadCatalog'
import { NotFound } from './NotFound'

afterEach(cleanup)

const fixtures: Spread[] = [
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
    key: 'single',
    nameRu: 'Одна карта',
    nameEn: 'Single Pull',
    cardCount: 1,
    positions: [
      { index: 1, nameRu: 'Ответ', nameEn: 'Answer', meaningRu: 'Краткий ответ.', meaningEn: 'A short answer.' },
    ],
  },
  {
    key: 'hidden',
    nameRu: 'Скрытый расклад',
    nameEn: 'Hidden Spread',
    cardCount: 2,
    positions: [
      { index: 1, nameRu: 'А', nameEn: 'A', meaningRu: 'А.', meaningEn: 'A.' },
      { index: 2, nameRu: 'Б', nameEn: 'B', meaningRu: 'Б.', meaningEn: 'B.' },
    ],
  },
]

function renderWith(ui: ReactElement, initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LangProvider initialLang="ru">{ui}</LangProvider>
    </MemoryRouter>,
  )
}

function sourceWith(config?: Parameters<typeof buildCatalog>[2]) {
  return (lang: 'ru' | 'en') => buildCatalog(lang, fixtures, config)
}

describe('spread catalog UI (T-030)', () => {
  it('lists spreads with name and card count', () => {
    const list = buildCatalog('ru', fixtures)
    renderWith(<SpreadCatalog spreads={list} />)
    expect(screen.getByText('Каталог раскладов')).toBeTruthy()
    expect(screen.getByText('Три карты')).toBeTruthy()
    expect(screen.getByText('3 карты')).toBeTruthy()
    expect(screen.getByText('Одна карта')).toBeTruthy()
  })

  it('hides inactive spreads from the list', () => {
    const list = buildCatalog('ru', fixtures, { inactiveKeys: ['hidden'] })
    renderWith(<SpreadCatalog spreads={list} />)
    expect(screen.getByText('Три карты')).toBeTruthy()
    expect(screen.queryByText('Скрытый расклад')).toBeNull()
  })

  it('shows a friendly empty state for an empty catalog', () => {
    renderWith(<SpreadCatalog spreads={[]} />)
    expect(screen.getByText('Расклады скоро появятся — загляните позже.')).toBeTruthy()
    expect(screen.queryByText('Три карты')).toBeNull()
  })

  it('shows price when configured and hides it when unset', () => {
    const list = buildCatalog('ru', fixtures, {
      prices: { 'three-card': { amount: 199, currency: 'RUB' } },
    })
    renderWith(<SpreadCatalog spreads={list} />)
    const priced = screen.getByText('Три карты').closest('li')
    const unpriced = screen.getByText('Одна карта').closest('li')
    expect(priced?.textContent).toContain('199 ₽')
    expect(unpriced?.textContent).not.toContain('₽')
  })

  it('opens the detail page with positions and meanings in current language', () => {
    renderWith(<AppRoutes source={sourceWith()} />)
    fireEvent.click(screen.getByText('Три карты'))
    expect(screen.getByText('Позиции')).toBeTruthy()
    expect(screen.getByText('Прошлое')).toBeTruthy()
    expect(screen.getByText('Прошлое: как всё началось.')).toBeTruthy()
    expect(screen.getByText('Настоящее: сейчас.')).toBeTruthy()
    expect(screen.getByText('Будущее: куда всё идёт.')).toBeTruthy()
  })

  it('renders the detail page in EN when the language is EN', () => {
    render(
      <MemoryRouter initialEntries={['/spread/three-card']}>
        <LangProvider initialLang="en">
          <AppRoutes source={sourceWith()} />
        </LangProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('Positions')).toBeTruthy()
    expect(screen.getByText('The past: how it began.')).toBeTruthy()
  })

  it('shows 404 for an unknown spread id', () => {
    renderWith(<AppRoutes source={sourceWith()} />, ['/spread/nope'])
    expect(screen.getByText('Страница не найдена')).toBeTruthy()
    expect(screen.getByText('На главную')).toBeTruthy()
  })

  it('shows 404 for an unknown route', () => {
    renderWith(<AppRoutes source={sourceWith()} />, ['/whatever'])
    expect(screen.getByText('Страница не найдена')).toBeTruthy()
  })

  it('shows 404 when the spread is inactive (hidden = not found for users)', () => {
    renderWith(<AppRoutes source={sourceWith({ inactiveKeys: ['hidden'] })} />, ['/spread/hidden'])
    expect(screen.getByText('Страница не найдена')).toBeTruthy()
  })

  it('navigates back home from 404', () => {
    renderWith(<AppRoutes source={sourceWith()} />, ['/spread/nope'])
    fireEvent.click(screen.getByText('На главную'))
    expect(screen.getByText('Каталог раскладов')).toBeTruthy()
    expect(screen.getByText('Три карты')).toBeTruthy()
  })

  it('NotFound renders standalone', () => {
    render(
      <MemoryRouter>
        <LangProvider initialLang="ru">
          <NotFound />
        </LangProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('Страница не найдена')).toBeTruthy()
  })

  it('switches language via the header menu (T-037 default mode)', () => {
    renderWith(<AppRoutes source={sourceWith()} />)
    expect(screen.getByText('Три карты')).toBeTruthy()
    fireEvent.click(screen.getByTestId('lang-switcher'))
    fireEvent.click(screen.getByTestId('lang-option-en'))
    expect(screen.getByText('Three-Card')).toBeTruthy()
    expect(screen.queryByText('Три карты')).toBeNull()
  })
})
