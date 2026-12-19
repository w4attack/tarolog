import { deck, getCard, type Arcana, type Suit } from '../../content/deck'
import { getMeaning, type CardMeaning } from '../../content/meanings'
import type { Role } from '../roles'

export type MeaningOrientation = 'upright' | 'reversed'
export const MEANING_ORIENTATIONS: readonly MeaningOrientation[] = ['upright', 'reversed']

export type ContentLang = 'ru' | 'en'
export const CONTENT_LANGS: readonly ContentLang[] = ['ru', 'en']

export const CONTENT_OVERRIDES_CONFIG_KEY = 'content_overrides'
export const MAX_MEANING_LENGTH = 1000

const SAVE_ROLES: readonly Role[] = ['owner', 'admin']

export type OverrideText = Partial<Record<ContentLang, string>>
export type CardMeaningOverrides = Partial<Record<MeaningOrientation, OverrideText>>
export type ContentOverrides = Record<string, CardMeaningOverrides>

export interface ContentAdminDb {
  selectContentOverrides(): Promise<{ overrides: ContentOverrides; error?: string }>
  upsertContentOverrides(overrides: ContentOverrides): Promise<{ error?: string }>
}

export interface ContentCard {
  key: string
  nameRu: string
  nameEn: string
  arcana: Arcana
  suit: Suit | null
  number: number
  baseMeaning: CardMeaning
  effectiveMeaning: CardMeaning
  overrides: CardMeaningOverrides
}

export interface ListContentCardsResult {
  cards: ContentCard[]
  error?: string
}

export interface GetContentOverrideResult {
  override: string | null
  error?: string
}

export interface SaveContentOverrideInput {
  cardKey: string
  orientation: string
  lang: string
  text: string
}

export type SaveContentOverrideResult = { ok: true } | { ok: false; error: string }

export interface ContentAdminApi {
  listCards(): Promise<ListContentCardsResult>
  getOverride(cardKey: string, orientation: string, lang: string): Promise<GetContentOverrideResult>
  saveOverride(
    input: SaveContentOverrideInput,
    role?: Role | null,
  ): Promise<SaveContentOverrideResult>
}

const EMPTY_MEANING: CardMeaning = {
  keywordRu: '',
  keywordEn: '',
  uprightRu: '',
  uprightEn: '',
  reversedRu: '',
  reversedEn: '',
}

function isPlainObject(raw: unknown): raw is Record<string, unknown> {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw)
}

function isOrientation(raw: unknown): raw is MeaningOrientation {
  return typeof raw === 'string' && (MEANING_ORIENTATIONS as readonly string[]).includes(raw)
}

function isContentLang(raw: unknown): raw is ContentLang {
  return typeof raw === 'string' && (CONTENT_LANGS as readonly string[]).includes(raw)
}

function usableText(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim() !== '' ? raw : null
}

/**
 * Pure helper (FR-14, AC-14.1): applies stored meaning overrides onto a base
 * card meaning. Keywords are never overridden; blank/malformed stored text is
 * ignored so content can never break a reading. Returns a fresh object.
 */
export function applyMeaningOverrides(
  cardKey: string,
  baseMeaning: CardMeaning,
  overrides: ContentOverrides | null | undefined,
): CardMeaning {
  if (typeof cardKey !== 'string' || !isPlainObject(overrides)) return { ...baseMeaning }
  const cardOverrides = overrides[cardKey]
  if (!isPlainObject(cardOverrides)) return { ...baseMeaning }

  const pick = (orientation: MeaningOrientation, lang: ContentLang): string | null => {
    const orientationRaw = cardOverrides[orientation]
    if (!isPlainObject(orientationRaw)) return null
    return usableText(orientationRaw[lang])
  }

  return {
    ...baseMeaning,
    uprightRu: pick('upright', 'ru') ?? baseMeaning.uprightRu,
    uprightEn: pick('upright', 'en') ?? baseMeaning.uprightEn,
    reversedRu: pick('reversed', 'ru') ?? baseMeaning.reversedRu,
    reversedEn: pick('reversed', 'en') ?? baseMeaning.reversedEn,
  }
}

/**
 * Content management service for FR-14 card meanings. Overrides live in
 * `app_config` key `content_overrides` through the injectable ContentAdminDb
 * port; only owner/admin may save (RLS mirrors that rule server-side).
 */
export class ContentAdminService implements ContentAdminApi {
  constructor(
    private readonly db: ContentAdminDb,
    private readonly defaultRole: Role | null = null,
  ) {}

  private async loadOverrides(): Promise<{ overrides: ContentOverrides; error?: string }> {
    const res = await this.db.selectContentOverrides()
    if (res.error) return { overrides: {}, error: res.error }
    const overrides = isPlainObject(res.overrides) ? res.overrides : {}
    return { overrides }
  }

  async listCards(): Promise<ListContentCardsResult> {
    const { overrides, error } = await this.loadOverrides()
    if (error) return { cards: [], error }

    const cards: ContentCard[] = deck.map((card) => {
      const base = getMeaning(card.key) ?? EMPTY_MEANING
      const cardOverrides = isPlainObject(overrides[card.key]) ? overrides[card.key] : {}
      return {
        key: card.key,
        nameRu: card.nameRu,
        nameEn: card.nameEn,
        arcana: card.arcana,
        suit: card.suit,
        number: card.number,
        baseMeaning: { ...base },
        effectiveMeaning: applyMeaningOverrides(card.key, base, overrides),
        overrides: cardOverrides as CardMeaningOverrides,
      }
    })
    return { cards }
  }

  async getOverride(
    cardKey: string,
    orientation: string,
    lang: string,
  ): Promise<GetContentOverrideResult> {
    const card = typeof cardKey === 'string' ? getCard(cardKey.trim()) : undefined
    if (!card) return { override: null, error: 'invalid-card' }
    if (!isOrientation(orientation)) return { override: null, error: 'invalid-orientation' }
    if (!isContentLang(lang)) return { override: null, error: 'invalid-language' }

    const { overrides, error } = await this.loadOverrides()
    if (error) return { override: null, error }

    const cardOverrides = overrides[card.key]
    if (!isPlainObject(cardOverrides)) return { override: null }
    const orientationOverrides = cardOverrides[orientation]
    if (!isPlainObject(orientationOverrides)) return { override: null }
    return { override: usableText(orientationOverrides[lang]) }
  }

  async saveOverride(
    input: SaveContentOverrideInput,
    role: Role | null | undefined = this.defaultRole,
  ): Promise<SaveContentOverrideResult> {
    if (role === null || role === undefined || !SAVE_ROLES.includes(role)) {
      return { ok: false, error: 'forbidden' }
    }
    if (!isPlainObject(input)) return { ok: false, error: 'invalid-input' }

    const card =
      typeof input.cardKey === 'string' ? getCard(input.cardKey.trim()) : undefined
    if (!card) return { ok: false, error: 'invalid-card' }
    if (!isOrientation(input.orientation)) return { ok: false, error: 'invalid-orientation' }
    if (!isContentLang(input.lang)) return { ok: false, error: 'invalid-language' }
    if (typeof input.text !== 'string') return { ok: false, error: 'invalid-meaning' }

    const text = input.text.trim()
    if (text === '') return { ok: false, error: 'empty-meaning' }
    if (text.length > MAX_MEANING_LENGTH) return { ok: false, error: 'meaning-too-long' }

    const loaded = await this.loadOverrides()
    if (loaded.error) return { ok: false, error: loaded.error }

    const currentCard = isPlainObject(loaded.overrides[card.key])
      ? (loaded.overrides[card.key] as CardMeaningOverrides)
      : {}
    const currentOrientation = isPlainObject(currentCard[input.orientation])
      ? (currentCard[input.orientation] as OverrideText)
      : {}

    const next: ContentOverrides = {
      ...loaded.overrides,
      [card.key]: {
        ...currentCard,
        [input.orientation]: {
          ...currentOrientation,
          [input.lang]: text,
        },
      },
    }

    const saved = await this.db.upsertContentOverrides(next)
    if (saved.error) return { ok: false, error: saved.error }
    return { ok: true }
  }
}
