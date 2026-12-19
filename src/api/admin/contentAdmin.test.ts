import { describe, it, expect, vi } from 'vitest'
import { deck, getCard } from '../../content/deck'
import { getMeaning, type CardMeaning } from '../../content/meanings'
import type { Role } from '../roles'
import {
  ContentAdminService,
  MAX_MEANING_LENGTH,
  CONTENT_LANGS,
  MEANING_ORIENTATIONS,
  applyMeaningOverrides,
  type ContentAdminDb,
  type ContentOverrides,
  type SaveContentOverrideInput,
} from './contentAdmin'

const FOOL = 'major-00-fool'
const THREE = 'three-card' // not a card key

interface FakeDbOptions {
  overrides?: ContentOverrides
  selectError?: string
  upsertError?: string
}

function makeFakeDb(options: FakeDbOptions = {}) {
  let stored: ContentOverrides = structuredClone(options.overrides ?? {})
  const selectContentOverrides = vi.fn(async () => {
    if (options.selectError) return { overrides: {}, error: options.selectError }
    return { overrides: structuredClone(stored) }
  })
  const upsertContentOverrides = vi.fn(async (next: ContentOverrides) => {
    if (options.upsertError) return { error: options.upsertError }
    stored = structuredClone(next)
    return {}
  })
  const db: ContentAdminDb = { selectContentOverrides, upsertContentOverrides }
  return {
    db,
    selectContentOverrides,
    upsertContentOverrides,
    getStored: () => stored,
  }
}

function okInput(overrides: Partial<SaveContentOverrideInput> = {}): SaveContentOverrideInput {
  return { cardKey: FOOL, orientation: 'upright', lang: 'ru', text: 'Новое значение', ...overrides }
}

describe('ContentAdminService.listCards (T-054a, FR-14)', () => {
  it('lists all 78 canonical cards with effective meaning equal to base when no overrides', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const result = await service.listCards()
    expect(result.error).toBeUndefined()
    expect(result.cards).toHaveLength(78)
    expect(result.cards.map((c) => c.key)).toEqual(deck.map((c) => c.key))
    for (const card of result.cards) {
      const base = getMeaning(card.key)!
      expect(card.baseMeaning).toEqual(base)
      expect(card.effectiveMeaning).toEqual(base)
      expect(card.overrides).toEqual({})
      expect(card.nameRu).toBe(getCard(card.key)!.nameRu)
      expect(card.nameEn).toBe(getCard(card.key)!.nameEn)
    }
    expect(fake.selectContentOverrides).toHaveBeenCalledTimes(1)
  })

  it('applies stored overrides for RU/EN and upright/reversed while keeping base intact', async () => {
    const base = getMeaning(FOOL)!
    const and = {
      [FOOL]: {
        upright: { ru: 'Новое прямое RU', en: 'New upright EN' },
        reversed: { ru: 'Новое перевёрнутое RU', en: 'New reversed EN' },
      },
    }
    const fake = makeFakeDb({ overrides: and })
    const service = new ContentAdminService(fake.db)
    const result = await service.listCards()
    expect(result.error).toBeUndefined()
    const card = result.cards.find((c) => c.key === FOOL)!
    expect(card.baseMeaning).toEqual(base)
    expect(card.effectiveMeaning).toEqual({
      ...base,
      uprightRu: 'Новое прямое RU',
      uprightEn: 'New upright EN',
      reversedRu: 'Новое перевёрнутое RU',
      reversedEn: 'New reversed EN',
    })
    expect(card.overrides).toEqual(and[FOOL])
    // keywords are never overridden by meaning edits
    expect(card.effectiveMeaning.keywordRu).toBe(base.keywordRu)
    expect(card.effectiveMeaning.keywordEn).toBe(base.keywordEn)
    // other cards are untouched
    const other = result.cards.find((c) => c.key === 'major-01-magician')!
    expect(other.effectiveMeaning).toEqual(other.baseMeaning)
  })

  it('applies partial overrides only to the matching language/orientation', async () => {
    const base = getMeaning(FOOL)!
    const fake = makeFakeDb({ overrides: { [FOOL]: { upright: { ru: 'Только RU' } } } })
    const service = new ContentAdminService(fake.db)
    const { cards } = await service.listCards()
    const card = cards.find((c) => c.key === FOOL)!
    expect(card.effectiveMeaning).toEqual({
      ...base,
      uprightRu: 'Только RU',
      uprightEn: base.uprightEn,
      reversedRu: base.reversedRu,
      reversedEn: base.reversedEn,
    })
  })

  it('surfaces db errors and returns no cards on failure', async () => {
    const fake = makeFakeDb({ selectError: 'config-down' })
    const service = new ContentAdminService(fake.db)
    expect(await service.listCards()).toEqual({ cards: [], error: 'config-down' })
  })
})

describe('ContentAdminService.getOverride (T-054a)', () => {
  it('loads an override for a card + orientation + language', async () => {
    const fake = makeFakeDb({
      overrides: {
        [FOOL]: {
          upright: { ru: 'Прямое RU', en: 'Upright EN' },
          reversed: { en: 'Reversed EN' },
        },
      },
    })
    const service = new ContentAdminService(fake.db)
    expect(await service.getOverride(FOOL, 'upright', 'ru')).toEqual({ override: 'Прямое RU' })
    expect(await service.getOverride(FOOL, 'upright', 'en')).toEqual({ override: 'Upright EN' })
    expect(await service.getOverride(FOOL, 'reversed', 'en')).toEqual({
      override: 'Reversed EN',
    })
    expect(await service.getOverride(FOOL, 'reversed', 'ru')).toEqual({ override: null })
    expect(fake.selectContentOverrides).toHaveBeenCalledTimes(4)
  })

  it('returns null when the card/config has no override', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    expect(await service.getOverride(FOOL, 'upright', 'en')).toEqual({ override: null })
  })

  it('keeps a debug description of corrupt data out and surfaces adapter errors', async () => {
    const fake = makeFakeDb({ selectError: 'malformed-config' })
    const service = new ContentAdminService(fake.db)
    expect(await service.getOverride(FOOL, 'upright', 'ru')).toEqual({
      override: null,
      error: 'malformed-config',
    })
  })

  it.each([
    ['unknown card', THREE, 'upright', 'ru', 'invalid-card'],
    ['empty card', '', 'upright', 'ru', 'invalid-card'],
    ['non-string card', 42 as unknown as string, 'upright', 'ru', 'invalid-card'],
    ['bad orientation', FOOL, 'sideways', 'ru', 'invalid-orientation'],
    ['capitalized orientation', FOOL, 'Upright', 'ru', 'invalid-orientation'],
    ['bad language', FOOL, 'upright', 'de', 'invalid-language'],
    ['uppercase language', FOOL, 'upright', 'RU', 'invalid-language'],
  ])('rejects %s with %s and does not touch the db', async (_name, card, orientation, lang, error) => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const result = await service.getOverride(card, orientation, lang)
    expect(result).toEqual({ override: null, error })
    expect(fake.selectContentOverrides).not.toHaveBeenCalled()
  })

  it('treats blank stored override text as no override', async () => {
    const fake = makeFakeDb({ overrides: { [FOOL]: { upright: { ru: '   ' } } } })
    const service = new ContentAdminService(fake.db)
    expect(await service.getOverride(FOOL, 'upright', 'ru')).toEqual({ override: null })
  })
})

describe('applyMeaningOverrides (T-054a, pure helper for later engine wiring)', () => {
  it('returns an equal copy of the base meaning when no override exists', () => {
    const base = getMeaning(FOOL)!
    const result = applyMeaningOverrides(FOOL, base, undefined)
    expect(result).toEqual(base)
    expect(result).not.toBe(base)
    expect(applyMeaningOverrides(FOOL, base, {})).toEqual(base)
    expect(applyMeaningOverrides(THREE, base, { [FOOL]: { upright: { ru: 'x' } } })).toEqual(base)
  })

  it('applies all four overridden fields without mutating the base', () => {
    const base = getMeaning(FOOL)!
    const snapshot = { ...base }
    const overrides: ContentOverrides = {
      [FOOL]: {
        upright: { ru: 'u-ru', en: 'u-en' },
        reversed: { ru: 'r-ru', en: 'r-en' },
      },
    }
    const result = applyMeaningOverrides(FOOL, base, overrides)
    expect(result).toEqual({
      ...base,
      uprightRu: 'u-ru',
      uprightEn: 'u-en',
      reversedRu: 'r-ru',
      reversedEn: 'r-en',
    })
    expect(base).toEqual(snapshot)
  })

  it('applies only the present field and ignores blank or malformed stored values', () => {
    const base = getMeaning(FOOL)!
    const result = applyMeaningOverrides(FOOL, base, {
      [FOOL]: {
        upright: { ru: '  ', en: 42 as unknown as string },
        reversed: { ru: 'только это' },
      },
    })
    expect(result).toEqual({
      ...base,
      reversedRu: 'только это',
    })
  })
})

describe('ContentAdminService.saveOverride permissions (T-054a)', () => {
  it.each(['owner', 'admin'] as const)('allows %s to save', async (role) => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    expect(await service.saveOverride(okInput(), role)).toEqual({ ok: true })
    expect(fake.selectContentOverrides).toHaveBeenCalledTimes(1)
    expect(fake.upsertContentOverrides).toHaveBeenCalledTimes(1)
  })

  it.each(['moderator', 'support', 'user', null, undefined] as const)(
    'forbids role %s with zero db calls',
    async (role) => {
      const fake = makeFakeDb()
      const service = new ContentAdminService(fake.db)
      const result = await service.saveOverride(okInput(), role as Role | null | undefined)
      expect(result).toEqual({ ok: false, error: 'forbidden' })
      expect(fake.selectContentOverrides).not.toHaveBeenCalled()
      expect(fake.upsertContentOverrides).not.toHaveBeenCalled()
    },
  )

  it('uses the call role over the constructor default', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db, 'owner')
    expect(await service.saveOverride(okInput())).toEqual({ ok: true })
    const fake2 = makeFakeDb()
    const service2 = new ContentAdminService(fake2.db, 'owner')
    expect(await service2.saveOverride(okInput(), 'support')).toEqual({
      ok: false,
      error: 'forbidden',
    })
    expect(fake2.upsertContentOverrides).not.toHaveBeenCalled()
  })

  it('defaults to no role (forbidden) when no role is supplied', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    expect(await service.saveOverride(okInput())).toEqual({ ok: false, error: 'forbidden' })
    expect(fake.upsertContentOverrides).not.toHaveBeenCalled()
  })
})

describe('ContentAdminService.saveOverride validation (T-054a)', () => {
  const invalidCases: Array<[string, unknown, string]> = [
    ['null input', null, 'invalid-input'],
    ['non-object input', 'text', 'invalid-input'],
    ['array input', [], 'invalid-input'],
    ['unknown card key', okInput({ cardKey: THREE }), 'invalid-card'],
    ['empty card key', okInput({ cardKey: '   ' }), 'invalid-card'],
    ['non-string card key', okInput({ cardKey: 7 as unknown as string }), 'invalid-card'],
    ['unknown orientation', okInput({ orientation: 'sideways' }), 'invalid-orientation'],
    ['non-string orientation', okInput({ orientation: 1 as unknown as string }), 'invalid-orientation'],
    ['unknown language', okInput({ lang: 'de' }), 'invalid-language'],
    ['non-string language', okInput({ lang: null as unknown as string }), 'invalid-language'],
    ['non-string meaning', okInput({ text: 123 as unknown as string }), 'invalid-meaning'],
    ['empty meaning', okInput({ text: '' }), 'empty-meaning'],
    ['whitespace meaning', okInput({ text: '  \n\t ' }), 'empty-meaning'],
    ['too-long meaning', okInput({ text: 'x'.repeat(MAX_MEANING_LENGTH + 1) }), 'meaning-too-long'],
    [
      'too-long meaning after surrounding whitespace',
      okInput({ text: `  ${'x'.repeat(MAX_MEANING_LENGTH + 1)}  ` }),
      'meaning-too-long',
    ],
  ]

  it.each(invalidCases)('rejects %s with %s and zero db calls', async (_name, rawInput, error) => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const result = await service.saveOverride(rawInput as SaveContentOverrideInput, 'owner')
    expect(result).toEqual({ ok: false, error })
    expect(fake.selectContentOverrides).not.toHaveBeenCalled()
    expect(fake.upsertContentOverrides).not.toHaveBeenCalled()
  })

  it.each(MEANING_ORIENTATIONS.flatMap((orientation) =>
    CONTENT_LANGS.map((lang) => [orientation, lang] as const),
  ))('saves valid %s/%s text and trims surrounding whitespace', async (orientation, lang) => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const result = await service.saveOverride(
      okInput({ orientation, lang, text: '  Обновлённый текст  ' }),
      'admin',
    )
    expect(result).toEqual({ ok: true })
    expect(fake.getStored()).toEqual({ [FOOL]: { [orientation]: { [lang]: 'Обновлённый текст' } } })
  })

  it('accepts a meaning exactly at the max length', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const text = 'x'.repeat(MAX_MEANING_LENGTH)
    expect(await service.saveOverride(okInput({ text }), 'owner')).toEqual({ ok: true })
    expect(fake.getStored()[FOOL].upright!.ru).toBe(text)
  })
})

describe('ContentAdminService.saveOverride persistence (T-054a)', () => {
  it('merges with existing overrides without losing other fields or cards', async () => {
    const existing: ContentOverrides = {
      [FOOL]: { upright: { en: 'keep-en' }, reversed: { ru: 'keep-rev' } },
      'major-01-magician': { upright: { ru: 'keep-magician' } },
    }
    const fake = makeFakeDb({ overrides: existing })
    const service = new ContentAdminService(fake.db)
    expect(await service.saveOverride(okInput({ text: 'new-ru' }), 'owner')).toEqual({ ok: true })
    expect(fake.getStored()).toEqual({
      [FOOL]: {
        upright: { ru: 'new-ru', en: 'keep-en' },
        reversed: { ru: 'keep-rev' },
      },
      'major-01-magician': { upright: { ru: 'keep-magician' } },
    })
  })

  it('is idempotent: saving the same override twice yields the same stored state', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    const input = okInput({ orientation: 'reversed', lang: 'en', text: 'Same text' })
    expect(await service.saveOverride(input, 'owner')).toEqual({ ok: true })
    const first = fake.getStored()
    expect(await service.saveOverride(input, 'owner')).toEqual({ ok: true })
    expect(fake.getStored()).toEqual(first)
    expect(fake.upsertContentOverrides).toHaveBeenCalledTimes(2)
    expect(fake.upsertContentOverrides.mock.calls[0][0]).toEqual(
      fake.upsertContentOverrides.mock.calls[1][0],
    )
  })

  it('saved override is readable back through listCards and getOverride', async () => {
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    expect(
      await service.saveOverride(
        okInput({ orientation: 'reversed', lang: 'en', text: 'Edited reversed EN' }),
        'admin',
      ),
    ).toEqual({ ok: true })
    expect(await service.getOverride(FOOL, 'reversed', 'en')).toEqual({
      override: 'Edited reversed EN',
    })
    const { cards } = await service.listCards()
    expect(cards.find((c) => c.key === FOOL)!.effectiveMeaning.reversedEn).toBe(
      'Edited reversed EN',
    )
  })

  it('surfaces select errors without writing', async () => {
    const fake = makeFakeDb({ selectError: 'malformed-config' })
    const service = new ContentAdminService(fake.db)
    expect(await service.saveOverride(okInput(), 'owner')).toEqual({
      ok: false,
      error: 'malformed-config',
    })
    expect(fake.upsertContentOverrides).not.toHaveBeenCalled()
  })

  it('surfaces upsert errors', async () => {
    const fake = makeFakeDb({ upsertError: 'rls-denied' })
    const service = new ContentAdminService(fake.db)
    expect(await service.saveOverride(okInput(), 'owner')).toEqual({
      ok: false,
      error: 'rls-denied',
    })
  })

  it('does not mutate the base meaning objects or the loaded snapshot', async () => {
    const base: CardMeaning = getMeaning(FOOL)!
    const originalSnapshot = structuredClone(base)
    const fake = makeFakeDb()
    const service = new ContentAdminService(fake.db)
    await service.listCards()
    await service.saveOverride(okInput({ text: 'changed' }), 'owner')
    expect(base).toEqual(originalSnapshot)
  })
})
