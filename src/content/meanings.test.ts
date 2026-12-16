import { describe, it, expect } from 'vitest'
import { deck } from './deck'
import { meanings, getMeaning } from './meanings'

describe('card meanings (T-011)', () => {
  it('has an entry for every one of the 78 cards', () => {
    expect(Object.keys(meanings).sort()).toEqual(deck.map((c) => c.key).sort())
  })

  it('every card has upright and reversed meanings in both languages', () => {
    for (const card of deck) {
      const m = meanings[card.key]
      expect(m, card.key).toBeDefined()
      expect(m.keywordRu.trim(), `${card.key} kwRu`).not.toBe('')
      expect(m.keywordEn.trim(), `${card.key} kwEn`).not.toBe('')
      expect(m.uprightRu.trim(), `${card.key} upRu`).not.toBe('')
      expect(m.uprightEn.trim(), `${card.key} upEn`).not.toBe('')
      expect(m.reversedRu.trim(), `${card.key} revRu`).not.toBe('')
      expect(m.reversedEn.trim(), `${card.key} revEn`).not.toBe('')
    }
  })

  it('keywords are short, meanings are paragraph-length', () => {
    for (const card of deck) {
      const m = meanings[card.key]
      expect(m.keywordRu.length, `${card.key} kwRu`).toBeLessThanOrEqual(80)
      expect(m.keywordEn.length, `${card.key} kwEn`).toBeLessThanOrEqual(80)
      for (const [field, text] of [
        ['uprightRu', m.uprightRu],
        ['uprightEn', m.uprightEn],
        ['reversedRu', m.reversedRu],
        ['reversedEn', m.reversedEn],
      ] as const) {
        expect(text.trim().length, `${card.key} ${field}`).toBeGreaterThanOrEqual(30)
      }
    }
  })

  it('upright and reversed texts differ for every card', () => {
    for (const card of deck) {
      const m = meanings[card.key]
      expect(m.uprightRu, `${card.key} ru`).not.toBe(m.reversedRu)
      expect(m.uprightEn, `${card.key} en`).not.toBe(m.reversedEn)
    }
  })

  it('getMeaning returns undefined for unknown key', () => {
    expect(getMeaning('no-such-card')).toBeUndefined()
  })
})
