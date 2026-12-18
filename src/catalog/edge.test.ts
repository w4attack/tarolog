import { describe, it, expect } from 'vitest'
import { buildCatalog } from './catalog'
import type { Spread } from '../content/spreads'
import type { Lang } from '../i18n/lang'

const fixture: Spread[] = [
  {
    key: 'three-card',
    nameRu: 'Три карты',
    nameEn: 'Three-Card',
    cardCount: 3,
    positions: [
      { index: 1, nameRu: 'Прошлое', nameEn: 'Past', meaningRu: 'Прошлое: начало.', meaningEn: 'The past: the start.' },
      { index: 2, nameRu: 'Настоящее', nameEn: 'Present', meaningRu: 'Настоящее: сейчас.', meaningEn: 'The present: now.' },
      { index: 3, nameRu: 'Будущее', nameEn: 'Near future', meaningRu: 'Будущее: далее.', meaningEn: 'The future: ahead.' },
    ],
  },
]

describe('catalog edge cases (T-900)', () => {
  it('returns an empty list for an empty catalog', () => {
    expect(buildCatalog('ru', [])).toEqual([])
  })

  it('returns an empty list when every spread is inactive', () => {
    expect(buildCatalog('en', fixture, { inactiveKeys: ['three-card'] })).toEqual([])
  })

  it('ignores unknown inactive keys and prices for unknown spreads', () => {
    const list = buildCatalog('ru', fixture, {
      inactiveKeys: ['ghost'],
      prices: { ghost: { amount: 99, currency: 'RUB' } },
    })
    expect(list).toHaveLength(1)
    expect(list[0].price).toBeNull()
  })

  it('keeps a configured zero price and ignores explicit undefined prices', () => {
    const zero = buildCatalog('ru', fixture, { prices: { 'three-card': { amount: 0, currency: 'RUB' } } })
    expect(zero[0].price).toEqual({ amount: 0, currency: 'RUB' })
    const undef = buildCatalog('ru', fixture, { prices: { 'three-card': undefined } })
    expect(undef[0].price).toBeNull()
  })

  it('falls back to RU for an unsupported language', () => {
    const list = buildCatalog('de' as Lang, fixture)
    expect(list[0].name).toBe('Три карты')
    expect(list[0].positions[0].name).toBe('Прошлое')
    expect(list[0].positions[0].meaning).toBe('Прошлое: начало.')
  })
})
