import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { pick, useLang, type Lang } from './lang'
import { strings } from './strings'
import { formatCardCount, formatPrice } from './format'
import { getLangSwitcherMode, setLangSwitcherMode, LANG_SWITCHER_MODE_KEY } from './switcherMode'

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('i18n edge cases (T-900)', () => {
  it('RU and EN string catalogs have identical keys and no empty values', () => {
    const ruKeys = Object.keys(strings.ru).sort()
    const enKeys = Object.keys(strings.en).sort()
    expect(enKeys).toEqual(ruKeys)
    for (const key of ruKeys as (keyof typeof strings.ru)[]) {
      expect(strings.ru[key].trim(), `ru.${key}`).not.toBe('')
      expect(strings.en[key] as string | undefined, `en.${key}`).toBeDefined()
      expect(strings.en[key].trim(), `en.${key}`).not.toBe('')
    }
  })

  it('pick returns the requested language and defaults to RU for unsupported languages', () => {
    expect(pick('ru', 'да', 'yes')).toBe('да')
    expect(pick('en', 'да', 'yes')).toBe('yes')
    expect(pick('de' as Lang, 'да', 'yes')).toBe('да')
    expect(pick('' as Lang, 'да', 'yes')).toBe('да')
  })

  it('useLang defaults to RU outside a provider and setLang is a safe no-op', () => {
    const { result } = renderHook(() => useLang())
    expect(result.current.lang).toBe('ru')
    expect(() => result.current.setLang('en')).not.toThrow()
    expect(result.current.lang).toBe('ru')
  })

  it('formatCardCount handles RU plural boundary values', () => {
    expect(formatCardCount('ru', 0)).toBe('0 карт')
    expect(formatCardCount('ru', 12)).toBe('12 карт')
    expect(formatCardCount('ru', 13)).toBe('13 карт')
    expect(formatCardCount('ru', 14)).toBe('14 карт')
    expect(formatCardCount('ru', 21)).toBe('21 карта')
    expect(formatCardCount('ru', 78)).toBe('78 карт')
    expect(formatCardCount('ru', 101)).toBe('101 карта')
    expect(formatCardCount('ru', 111)).toBe('111 карт')
    expect(formatCardCount('en', 0)).toBe('0 cards')
    expect(formatCardCount('en', 78)).toBe('78 cards')
  })

  it('formatPrice falls back to the code for an unknown currency and keeps demo amounts', () => {
    expect(formatPrice(199.99, 'GBP')).toBe('199.99 GBP')
    expect(formatPrice(1, 'RUB')).toBe('1 ₽')
  })

  it('lang switcher mode falls back to menu when storage access throws', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable')
    })
    expect(getLangSwitcherMode()).toBe('menu')
    vi.restoreAllMocks()

    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    expect(() => setLangSwitcherMode('toggle')).not.toThrow()
  })

  it('unknown stored switcher mode still defaults to menu', () => {
    window.localStorage.setItem(LANG_SWITCHER_MODE_KEY, 'TOGGLE')
    expect(getLangSwitcherMode()).toBe('menu')
  })
})
