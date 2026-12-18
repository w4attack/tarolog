import { describe, it, expect } from 'vitest'
import { getCard, deck } from './deck'
import { getMeaning } from './meanings'
import { getSpread, spreads } from './spreads'

describe('content lookup edge cases (T-900)', () => {
  it('getCard returns undefined for unknown keys and the exact card for real keys', () => {
    expect(getCard('no-such-card')).toBeUndefined()
    expect(getCard('')).toBeUndefined()
    expect(getCard('MAJOR-00-FOOL')).toBeUndefined()
    expect(getCard('major-00-fool')).toEqual(deck[0])
  })

  it('getMeaning returns undefined for unknown and prototype-inherited keys', () => {
    expect(getMeaning('no-such-card')).toBeUndefined()
    expect(getMeaning('')).toBeUndefined()
    expect(getMeaning('toString')).toBeUndefined()
    expect(getMeaning('constructor')).toBeUndefined()
    expect(getMeaning('__proto__')).toBeUndefined()
  })

  it('getSpread returns undefined for unknown keys', () => {
    expect(getSpread('toString')).toBeUndefined()
    expect(getSpread('')).toBeUndefined()
  })

  it('spread definitions stay self-consistent at the 10-position maximum', () => {
    const max = getSpread('celtic-cross')!
    expect(max.cardCount).toBe(10)
    expect(max.positions).toHaveLength(10)
    expect(spreads.every((s) => s.positions.length === s.cardCount)).toBe(true)
    expect(new Set(spreads.map((s) => s.key)).size).toBe(spreads.length)
  })
})
