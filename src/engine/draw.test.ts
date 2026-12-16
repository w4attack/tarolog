import { describe, it, expect } from 'vitest'
import { drawSpread } from './draw'
import { deck } from '../content/deck'
import { spreads, getSpread } from '../content/spreads'

const DECK_KEYS = new Set(deck.map((c) => c.key))

describe('drawing engine (T-013)', () => {
  it('draws exactly the spread card count', () => {
    for (const spread of spreads) {
      const draw = drawSpread(spread.key, 42)
      expect(draw.spreadKey, spread.key).toBe(spread.key)
      expect(draw.cards, spread.key).toHaveLength(spread.cardCount)
    }
  })

  it('never repeats a card within one draw (draw without replacement)', () => {
    for (const spread of spreads) {
      const draw = drawSpread(spread.key, 7)
      const keys = draw.cards.map((c) => c.cardKey)
      expect(new Set(keys).size, spread.key).toBe(keys.length)
    }
  })

  it('only draws real deck cards with a valid orientation', () => {
    const draw = drawSpread('celtic-cross', 99)
    for (const c of draw.cards) {
      expect(DECK_KEYS.has(c.cardKey), c.cardKey).toBe(true)
      expect(['upright', 'reversed']).toContain(c.orientation)
    }
  })

  it('assigns cards to positions in order (position 1 first)', () => {
    const draw = drawSpread('three-card', 5)
    expect(draw.cards).toHaveLength(3)
    expect(getSpread('three-card')!.positions.map((p) => p.index)).toEqual([1, 2, 3])
  })

  it('orientation ratio stays within the canon tolerance band (~1/3 reversed)', () => {
    const TOTAL = 1000 // 100 draws x 10 cards
    let reversed = 0
    for (let seed = 0; seed < 100; seed++) {
      for (const c of drawSpread('celtic-cross', seed).cards) {
        if (c.orientation === 'reversed') reversed++
      }
    }
    const ratio = reversed / TOTAL
    expect(ratio).toBeGreaterThanOrEqual(0.25)
    expect(ratio).toBeLessThanOrEqual(0.42)
  })

  it('same seed produces the identical draw (idempotent)', () => {
    const a = drawSpread('horseshoe', 12345)
    const b = drawSpread('horseshoe', 12345)
    expect(a).toEqual(b)
  })

  it('different seeds produce different draws (random)', () => {
    const a = drawSpread('celtic-cross', 1)
    const b = drawSpread('celtic-cross', 2)
    expect(a.cards.map((c) => c.cardKey)).not.toEqual(b.cards.map((c) => c.cardKey))
  })

  it('throws on an unknown spread key', () => {
    expect(() => drawSpread('no-such-spread', 1)).toThrow()
  })
})
