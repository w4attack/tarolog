import { describe, it, expect } from 'vitest'
import { buildReading } from './reading'
import { drawSpread } from './draw'
import { getSpread } from '../content/spreads'
import { getCard } from '../content/deck'
import { getMeaning } from '../content/meanings'

describe('interpretation builder (T-014)', () => {
  const draw = drawSpread('three-card', 42)
  const reading = buildReading(draw, 'ru')

  it('produces one entry per drawn card, in draw order', () => {
    expect(reading.entries).toHaveLength(draw.cards.length)
    reading.entries.forEach((entry, i) => {
      expect(entry.cardKey, `entry ${i}`).toBe(draw.cards[i].cardKey)
      expect(entry.orientation, `entry ${i}`).toBe(draw.cards[i].orientation)
      expect(entry.index, `entry ${i}`).toBe(i + 1)
    })
  })

  it('never mixes positions: each entry keeps its own position name and meaning', () => {
    const spread = getSpread(draw.spreadKey)!
    reading.entries.forEach((entry, i) => {
      const pos = spread.positions[i]
      expect(entry.positionName, `entry ${i}`).toBe(pos.nameRu)
      expect(entry.positionMeaning, `entry ${i}`).toBe(pos.meaningRu)
      expect(entry.positionIndex, `entry ${i}`).toBe(pos.index)
    })
  })

  it('picks the upright or reversed card text matching the orientation', () => {
    for (const entry of reading.entries) {
      const m = getMeaning(entry.cardKey)!
      const expected = entry.orientation === 'reversed' ? m.reversedRu : m.uprightRu
      expect(entry.interpretation, entry.cardKey).toBe(expected)
      expect(entry.keyword, entry.cardKey).toBe(m.keywordRu)
    }
  })

  it('uses RU or EN card names and position texts per language', () => {
    const en = buildReading(draw, 'en')
    en.entries.forEach((entry, i) => {
      const card = getCard(entry.cardKey)!
      const pos = getSpread(draw.spreadKey)!.positions[i]
      expect(entry.cardName, entry.cardKey).toBe(card.nameEn)
      expect(entry.positionName, entry.cardKey).toBe(pos.nameEn)
      expect(entry.positionMeaning, entry.cardKey).toBe(pos.meaningEn)
      expect(entry.interpretation, entry.cardKey).toBe(
        getMeaning(entry.cardKey)![entry.orientation === 'reversed' ? 'reversedEn' : 'uprightEn'],
      )
    })
    expect(reading.spreadName).toBe(getSpread(draw.spreadKey)!.nameRu)
    expect(en.spreadName).toBe(getSpread(draw.spreadKey)!.nameEn)
    expect(en.lang).toBe('en')
  })

  it('keeps spread metadata', () => {
    expect(reading.spreadKey).toBe(draw.spreadKey)
    expect(reading.lang).toBe('ru')
    expect(reading.spreadName).toBe('Три карты')
  })

  it('throws on unknown spread or card in the draw', () => {
    expect(() => buildReading({ spreadKey: 'nope', cards: [] }, 'ru')).toThrow()
    expect(() =>
      buildReading({ spreadKey: 'three-card', cards: [
        { cardKey: 'not-a-card', orientation: 'upright' },
        { cardKey: 'not-a-card', orientation: 'upright' },
        { cardKey: 'not-a-card', orientation: 'upright' },
      ] }, 'ru'),
    ).toThrow()
  })
})
