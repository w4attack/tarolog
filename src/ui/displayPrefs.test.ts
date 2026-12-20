import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  HOME_LABEL_MODE_KEY,
  READING_REVEAL_MODE_KEY,
  getHomeLabelMode,
  getReadingRevealMode,
  setHomeLabelMode,
  setReadingRevealMode,
} from './displayPrefs'

beforeEach(() => window.localStorage.clear())
afterEach(() => window.localStorage.clear())

describe('display preferences', () => {
  it('defaults to the Home label and showing all cards at once', () => {
    expect(getHomeLabelMode()).toBe('home')
    expect(getReadingRevealMode()).toBe('all')
  })

  it('persists the home label choice and reads it back', () => {
    setHomeLabelMode('brand')
    expect(window.localStorage.getItem(HOME_LABEL_MODE_KEY)).toBe('brand')
    expect(getHomeLabelMode()).toBe('brand')
    setHomeLabelMode('home')
    expect(getHomeLabelMode()).toBe('home')
  })

  it('persists the reading reveal choice and reads it back', () => {
    setReadingRevealMode('step')
    expect(window.localStorage.getItem(READING_REVEAL_MODE_KEY)).toBe('step')
    expect(getReadingRevealMode()).toBe('step')
  })

  it('falls back to defaults for unknown stored values', () => {
    window.localStorage.setItem(HOME_LABEL_MODE_KEY, 'weird')
    window.localStorage.setItem(READING_REVEAL_MODE_KEY, 'weird')
    expect(getHomeLabelMode()).toBe('home')
    expect(getReadingRevealMode()).toBe('all')
  })
})
