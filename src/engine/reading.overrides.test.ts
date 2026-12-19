import { describe, it, expect } from 'vitest'
import { buildReading } from './reading'
import { getMeaning } from '../content/meanings'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import type { SpreadDraw } from './draw'

const FOOL = 'major-00-fool'
const MAGICIAN = 'major-01-magician'

function draw(orientation: 'upright' | 'reversed' = 'upright'): SpreadDraw {
  return {
    spreadKey: 'single-pull',
    cards: [{ cardKey: FOOL, orientation }],
  }
}

describe('buildReading meaning overrides (AC-14.1)', () => {
  const base = getMeaning(FOOL)!

  it('uses the base meaning when no overrides are given', () => {
    const reading = buildReading(draw(), 'ru')
    expect(reading.entries[0].interpretation).toBe(base.uprightRu)
    expect(reading.entries[0].keyword).toBe(base.keywordRu)
  })

  it('applies a stored upright RU override and keeps the keyword', () => {
    const overrides: ContentOverrides = {
      [FOOL]: { upright: { ru: 'Новое значение' } },
    }
    const reading = buildReading(draw('upright'), 'ru', { overrides })
    expect(reading.entries[0].interpretation).toBe('Новое значение')
    expect(reading.entries[0].keyword).toBe(base.keywordRu)
    expect(base.uprightRu).not.toBe('Новое значение')
  })

  it('applies the override for the matching orientation and language only', () => {
    const overrides: ContentOverrides = {
      [FOOL]: {
        upright: { ru: 'RU прямое', en: 'EN upright' },
        reversed: { ru: 'RU перевёрнутое' },
      },
    }
    expect(buildReading(draw('reversed'), 'ru', { overrides }).entries[0].interpretation).toBe(
      'RU перевёрнутое',
    )
    expect(buildReading(draw('upright'), 'en', { overrides }).entries[0].interpretation).toBe(
      'EN upright',
    )
    expect(buildReading(draw('reversed'), 'en', { overrides }).entries[0].interpretation).toBe(
      base.reversedEn,
    )
  })

  it('ignores blank, malformed and other-card overrides', () => {
    const overrides = {
      [FOOL]: { upright: { ru: '   ', en: 42 }, reversed: 'broken' },
      [MAGICIAN]: { upright: { ru: 'Чужая карта' } },
    } as unknown as ContentOverrides
    const reading = buildReading(draw('upright'), 'ru', { overrides })
    expect(reading.entries[0].interpretation).toBe(base.uprightRu)
    expect(reading.entries[0].keyword).toBe(base.keywordRu)
  })

  it('still rejects an unknown spread or card', () => {
    expect(() =>
      buildReading({ spreadKey: 'nope', cards: [] }, 'ru', { overrides: {} }),
    ).toThrow()
    expect(() =>
      buildReading(
        { spreadKey: 'single-pull', cards: [{ cardKey: 'nope', orientation: 'upright' }] },
        'ru',
        { overrides: {} },
      ),
    ).toThrow()
  })
})
