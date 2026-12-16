import { describe, it, expect } from 'vitest'
import { deck } from './deck'

const MAJOR_KEYS = [
  'major-00-fool', 'major-01-magician', 'major-02-high-priestess',
  'major-03-empress', 'major-04-emperor', 'major-05-hierophant',
  'major-06-lovers', 'major-07-chariot', 'major-08-strength',
  'major-09-hermit', 'major-10-wheel', 'major-11-justice',
  'major-12-hanged-man', 'major-13-death', 'major-14-temperance',
  'major-15-devil', 'major-16-tower', 'major-17-star',
  'major-18-moon', 'major-19-sun', 'major-20-judgement',
  'major-21-world',
]

const SUITS = ['wands', 'cups', 'swords', 'pents'] as const
const RANKS = [
  '01-ace', '02-two', '03-three', '04-four', '05-five', '06-six',
  '07-seven', '08-eight', '09-nine', '10-ten', '11-page',
  '12-knight', '13-queen', '14-king',
]

const EXPECTED_KEYS = [
  ...MAJOR_KEYS,
  ...SUITS.flatMap((s) => RANKS.map((r) => `${s}-${r}`)),
]

describe('deck data (T-010)', () => {
  it('contains exactly 78 cards', () => {
    expect(deck).toHaveLength(78)
  })

  it('has exactly the canonical set of unique keys', () => {
    const keys = deck.map((c) => c.key)
    expect(new Set(keys).size).toBe(78)
    expect([...keys].sort()).toEqual([...EXPECTED_KEYS].sort())
  })

  it('every card has non-empty RU/EN names', () => {
    for (const c of deck) {
      expect(c.nameRu.trim(), c.key).not.toBe('')
      expect(c.nameEn.trim(), c.key).not.toBe('')
    }
  })

  it('has exactly 22 major arcana numbered 0..21 with no suit', () => {
    const majors = deck.filter((c) => c.arcana === 'major')
    expect(majors).toHaveLength(22)
    expect(majors.map((c) => c.number).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      Array.from({ length: 22 }, (_, i) => i),
    )
    for (const c of majors) expect(c.suit, c.key).toBeNull()
  })

  it('has exactly 56 minor arcana: 4 suits x ranks 1..14', () => {
    const minors = deck.filter((c) => c.arcana === 'minor')
    expect(minors).toHaveLength(56)
    for (const suit of SUITS) {
      const inSuit = minors.filter((c) => c.suit === suit)
      expect(inSuit, suit).toHaveLength(14)
      expect(inSuit.map((c) => c.number).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
        Array.from({ length: 14 }, (_, i) => i + 1),
      )
    }
  })

  it('arcana/suit/number fields are consistent', () => {
    for (const c of deck) {
      if (c.arcana === 'major') {
        expect(c.suit, c.key).toBeNull()
        expect(c.number, c.key).toBeGreaterThanOrEqual(0)
        expect(c.number, c.key).toBeLessThanOrEqual(21)
      } else {
        expect(c.arcana, c.key).toBe('minor')
        expect(c.suit, c.key).not.toBeNull()
        expect(c.number, c.key).toBeGreaterThanOrEqual(1)
        expect(c.number, c.key).toBeLessThanOrEqual(14)
      }
      expect(c.key).toMatch(/^(major-\d{2}-[a-z-]+|(wands|cups|swords|pents)-\d{2}-[a-z-]+)$/)
    }
  })
})
