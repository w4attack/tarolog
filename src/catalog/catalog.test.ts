import { describe, it, expect } from 'vitest'
import { buildCatalog } from './catalog'
import type { Spread } from '../content/spreads'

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

describe('buildCatalog', () => {
  it('returns all spreads localized in RU by default', () => {
    const list = buildCatalog('ru', fixtures)
    expect(list).toHaveLength(3)
    expect(list[0].name).toBe('Три карты')
    expect(list[0].positions[0].name).toBe('Прошлое')
  })

  it('localizes names, positions and meanings in EN', () => {
    const list = buildCatalog('en', fixtures)
    expect(list[0].name).toBe('Three-Card')
    expect(list[0].positions[2]).toEqual({
      index: 3,
      name: 'Near future',
      meaning: 'The near future: ahead.',
    })
  })

  it('hides inactive spreads', () => {
    const list = buildCatalog('ru', fixtures, { inactiveKeys: ['hidden'] })
    expect(list.map((s) => s.key)).toEqual(['three-card', 'single'])
  })

  it('attaches a price when configured, null otherwise', () => {
    const list = buildCatalog('ru', fixtures, {
      prices: { 'three-card': { amount: 199, currency: 'RUB' } },
    })
    expect(list[0].price).toEqual({ amount: 199, currency: 'RUB' })
    expect(list[1].price).toBeNull()
    expect(list[0].cardCount).toBe(3)
  })

  it('defaults to no prices and all active', () => {
    const list = buildCatalog('en', fixtures)
    expect(list.every((s) => s.price === null)).toBe(true)
  })
})
