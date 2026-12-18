import { describe, it, expect } from 'vitest'
import { drawSpread } from './draw'
import { buildReading, type Lang } from './reading'
import { deck } from '../content/deck'
import { spreads, getSpread, type Spread } from '../content/spreads'
import { getMeaning } from '../content/meanings'

function withTempSpread<T>(spread: Spread, fn: () => T): T {
  spreads.push(spread)
  try {
    return fn()
  } finally {
    const idx = spreads.indexOf(spread)
    if (idx >= 0) spreads.splice(idx, 1)
  }
}

function tempSpread(key: string, cardCount: number): Spread {
  return {
    key,
    nameRu: 'Тест',
    nameEn: 'Test',
    cardCount,
    positions: [],
  }
}

describe('drawing engine edge cases (T-900)', () => {
  it('can draw all 78 cards at once without duplicates', () => {
    const full = tempSpread('__full-deck__', deck.length)
    const draw = withTempSpread(full, () => drawSpread(full.key, 2024))
    expect(draw.cards).toHaveLength(78)
    const keys = draw.cards.map((c) => c.cardKey)
    expect(new Set(keys).size).toBe(78)
    expect([...keys].sort()).toEqual(deck.map((c) => c.key).sort())
    for (const c of draw.cards) {
      expect(['upright', 'reversed']).toContain(c.orientation)
    }
  })

  it('rejects invalid card counts: zero, negative, over deck size and non-integer', () => {
    const badCounts = [0, -3, deck.length + 1, 2.5]
    for (const count of badCounts) {
      const bad = tempSpread(`__bad-${count}__`, count)
      expect(
        () => withTempSpread(bad, () => drawSpread(bad.key, 1)),
        `count ${count}`,
      ).toThrow()
    }
  })

  it('unknown spread error names the bad key', () => {
    expect(() => drawSpread('ghost-spread', 1)).toThrow(/ghost-spread/)
  })

  it('repeated draws stay independent, unique and do not mutate the deck', () => {
    const before = deck.map((c) => c.key)
    for (let seed = 0; seed < 50; seed++) {
      const draw = drawSpread('horseshoe', seed)
      const keys = draw.cards.map((c) => c.cardKey)
      expect(new Set(keys).size, `seed ${seed}`).toBe(7)
    }
    expect(deck).toHaveLength(78)
    expect(deck.map((c) => c.key)).toEqual(before)
    expect(drawSpread('three-card', 0)).toEqual(drawSpread('three-card', 0))
  })
})

describe('reading builder edge cases (T-900)', () => {
  it('assembles all 10 celtic-cross positions in order in both languages', () => {
    const draw = drawSpread('celtic-cross', 77)
    const spread = getSpread('celtic-cross')!
    for (const lang of ['ru', 'en'] as const) {
      const reading = buildReading(draw, lang)
      expect(reading.entries, lang).toHaveLength(10)
      expect(new Set(reading.entries.map((e) => e.cardKey)).size, lang).toBe(10)
      reading.entries.forEach((entry, i) => {
        const pos = spread.positions[i]
        const meaning = getMeaning(draw.cards[i].cardKey)!
        expect(entry.index, `${lang}#${i}`).toBe(i + 1)
        expect(entry.positionIndex, `${lang}#${i}`).toBe(pos.index)
        expect(entry.cardKey, `${lang}#${i}`).toBe(draw.cards[i].cardKey)
        expect(entry.orientation, `${lang}#${i}`).toBe(draw.cards[i].orientation)
        expect(entry.positionName, `${lang}#${i}`).toBe(lang === 'ru' ? pos.nameRu : pos.nameEn)
        expect(entry.cardName, `${lang}#${i}`).toBe(
          lang === 'ru' ? deck.find((c) => c.key === entry.cardKey)!.nameRu : deck.find((c) => c.key === entry.cardKey)!.nameEn,
        )
        expect(entry.interpretation, `${lang}#${i}`).toBe(
          entry.orientation === 'reversed'
            ? (lang === 'ru' ? meaning.reversedRu : meaning.reversedEn)
            : (lang === 'ru' ? meaning.uprightRu : meaning.uprightEn),
        )
      })
      expect(reading.spreadName).toBe(lang === 'ru' ? spread.nameRu : spread.nameEn)
    }
  })

  it('rejects a draw whose card count does not match the spread positions', () => {
    const tooFew = { spreadKey: 'three-card', cards: [{ cardKey: deck[0].key, orientation: 'upright' as const }] }
    const tooMany = {
      spreadKey: 'single-pull',
      cards: [
        { cardKey: deck[0].key, orientation: 'upright' as const },
        { cardKey: deck[1].key, orientation: 'reversed' as const },
      ],
    }
    expect(() => buildReading(tooFew, 'ru')).toThrow()
    expect(() => buildReading(tooMany, 'ru')).toThrow()
  })

  it('falls back to default RU for an unsupported language', () => {
    const draw = drawSpread('single-pull', 11)
    const reading = buildReading(draw, 'de' as Lang)
    const entry = reading.entries[0]
    const card = deck.find((c) => c.key === entry.cardKey)!
    const meaning = getMeaning(entry.cardKey)!
    expect(reading.lang).toBe('de')
    expect(reading.spreadName).toBe(getSpread('single-pull')!.nameRu)
    expect(entry.positionName).toBe(getSpread('single-pull')!.positions[0].nameRu)
    expect(entry.cardName).toBe(card.nameRu)
    expect(entry.keyword).toBe(meaning.keywordRu)
    expect(entry.interpretation).toBe(
      entry.orientation === 'reversed' ? meaning.reversedRu : meaning.uprightRu,
    )
  })
})
