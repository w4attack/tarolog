import { describe, it, expect } from 'vitest'
import { resolveStrings, strings, type Strings } from './strings'

const RU: Partial<Strings> = {
  appTitle: 'Таролог',
  catalogTitle: 'Каталог раскладов',
  empty: 'Пусто',
}

describe('translation fallback (T-061, FR-19 edge)', () => {
  it('falls back to RU when a translation is missing', () => {
    const resolved = resolveStrings('en', {
      ru: RU,
      en: { appTitle: 'Tarolog' },
    })
    expect(resolved.appTitle).toBe('Tarolog')
    expect(resolved.catalogTitle).toBe('Каталог раскладов')
    expect(resolved.empty).toBe('Пусто')
  })

  it('never shows a blank string: whitespace falls back to RU', () => {
    const resolved = resolveStrings('en', {
      ru: RU,
      en: { appTitle: '   ', catalogTitle: '' },
    })
    expect(resolved.appTitle).toBe('Таролог')
    expect(resolved.catalogTitle).toBe('Каталог раскладов')
  })

  it('falls back to RU for an unsupported language', () => {
    const resolved = resolveStrings('de' as never, { ru: RU, en: { appTitle: 'Tarolog' } })
    expect(resolved).toMatchObject(RU)
  })

  it('uses a complete EN translation when present', () => {
    const resolved = resolveStrings('en', {
      ru: RU,
      en: { appTitle: 'Tarolog', catalogTitle: 'Spread catalog', empty: 'Empty' },
    })
    expect(resolved.appTitle).toBe('Tarolog')
    expect(resolved.catalogTitle).toBe('Spread catalog')
    expect(resolved.empty).toBe('Empty')
  })

  it('both shipped catalogs are complete and non-empty', () => {
    for (const lang of ['ru', 'en'] as const) {
      for (const [key, value] of Object.entries(strings[lang])) {
        expect(typeof value, `${lang}.${key}`).toBe('string')
        expect(value.trim(), `${lang}.${key}`).not.toBe('')
      }
    }
  })
})
