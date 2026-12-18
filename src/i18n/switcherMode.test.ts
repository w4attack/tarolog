import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  LANG_SWITCHER_MODE_KEY,
  getLangSwitcherMode,
  setLangSwitcherMode,
} from './switcherMode'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('lang switcher mode storage (T-037)', () => {
  it('defaults to menu when nothing is stored', () => {
    expect(getLangSwitcherMode()).toBe('menu')
  })

  it('persists toggle mode', () => {
    setLangSwitcherMode('toggle')
    expect(getLangSwitcherMode()).toBe('toggle')
    expect(window.localStorage.getItem(LANG_SWITCHER_MODE_KEY)).toBe('toggle')
  })

  it('persists menu mode', () => {
    setLangSwitcherMode('menu')
    expect(getLangSwitcherMode()).toBe('menu')
  })

  it('falls back to menu on an unknown stored value', () => {
    window.localStorage.setItem(LANG_SWITCHER_MODE_KEY, 'bogus')
    expect(getLangSwitcherMode()).toBe('menu')
  })
})
