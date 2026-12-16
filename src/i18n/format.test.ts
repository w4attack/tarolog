import { describe, it, expect } from 'vitest'
import { formatCardCount, formatPrice } from './format'

describe('formatCardCount', () => {
  it('RU plurals follow canon: 1 карта, 3 карты, 5 карт', () => {
    expect(formatCardCount('ru', 1)).toBe('1 карта')
    expect(formatCardCount('ru', 3)).toBe('3 карты')
    expect(formatCardCount('ru', 5)).toBe('5 карт')
    expect(formatCardCount('ru', 11)).toBe('11 карт')
    expect(formatCardCount('ru', 22)).toBe('22 карты')
  })

  it('EN uses card/cards', () => {
    expect(formatCardCount('en', 1)).toBe('1 card')
    expect(formatCardCount('en', 3)).toBe('3 cards')
  })
})

describe('formatPrice', () => {
  it('RUB uses the ₽ symbol', () => {
    expect(formatPrice(199, 'RUB')).toBe('199 ₽')
    expect(formatPrice(0, 'RUB')).toBe('0 ₽')
  })

  it('unknown currency falls back to the code', () => {
    expect(formatPrice(199, 'XYZ')).toBe('199 XYZ')
  })

  it('keeps decimals as-is', () => {
    expect(formatPrice(199.5, 'RUB')).toBe('199.5 ₽')
  })
})
