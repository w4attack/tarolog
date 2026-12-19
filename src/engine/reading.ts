import type { Card } from '../content/deck'
import { getCard } from '../content/deck'
import { getMeaning } from '../content/meanings'
import { getSpread, type SpreadPosition } from '../content/spreads'
import {
  applyMeaningOverrides,
  type ContentOverrides,
} from '../api/admin/contentAdmin'
import type { Orientation, SpreadDraw } from './draw'

export type Lang = 'ru' | 'en'

export interface ReadingEntry {
  index: number
  positionIndex: number
  positionName: string
  positionMeaning: string
  cardKey: string
  cardName: string
  orientation: Orientation
  keyword: string
  interpretation: string
}

export interface Reading {
  spreadKey: string
  spreadName: string
  lang: Lang
  entries: ReadingEntry[]
}

function pick<T>(lang: Lang, ru: T, en: T): T {
  return lang === 'en' ? en : ru
}

function buildEntry(
  spreadPos: SpreadPosition,
  card: Card,
  orientation: Orientation,
  lang: Lang,
  overrides?: ContentOverrides | null,
): ReadingEntry {
  const baseMeaning = getMeaning(card.key)
  if (!baseMeaning) throw new Error(`Missing meaning for card: ${card.key}`)
  const meaning = overrides
    ? applyMeaningOverrides(card.key, baseMeaning, overrides)
    : baseMeaning
  return {
    index: spreadPos.index,
    positionIndex: spreadPos.index,
    positionName: pick(lang, spreadPos.nameRu, spreadPos.nameEn),
    positionMeaning: pick(lang, spreadPos.meaningRu, spreadPos.meaningEn),
    cardKey: card.key,
    cardName: pick(lang, card.nameRu, card.nameEn),
    orientation,
    keyword: pick(lang, meaning.keywordRu, meaning.keywordEn),
    interpretation: orientation === 'reversed'
      ? pick(lang, meaning.reversedRu, meaning.reversedEn)
      : pick(lang, meaning.uprightRu, meaning.uprightEn),
  }
}

/**
 * Combine a draw into a structured reading: every position keeps its own
 * card, orientation and texts — positions are never mixed.
 */
export function buildReading(
  draw: SpreadDraw,
  lang: Lang,
  options?: { overrides?: ContentOverrides | null },
): Reading {
  const overrides = options?.overrides
  const spread = getSpread(draw.spreadKey)
  if (!spread) throw new Error(`Unknown spread: ${draw.spreadKey}`)
  if (draw.cards.length !== spread.positions.length) {
    throw new Error(`Draw size mismatch for spread: ${draw.spreadKey}`)
  }

  const entries = draw.cards.map((drawn, i) => {
    const card = getCard(drawn.cardKey)
    if (!card) throw new Error(`Unknown card in draw: ${drawn.cardKey}`)
    return buildEntry(spread.positions[i], card, drawn.orientation, lang, overrides)
  })

  return {
    spreadKey: spread.key,
    spreadName: pick(lang, spread.nameRu, spread.nameEn),
    lang,
    entries,
  }
}
