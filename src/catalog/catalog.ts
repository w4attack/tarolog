import type { Spread } from '../content/spreads'
import { pick, type Lang } from '../i18n/lang'

export interface Price {
  amount: number
  currency: string
}

export interface CatalogPosition {
  index: number
  name: string
  meaning: string
}

export interface CatalogSpread {
  key: string
  name: string
  cardCount: number
  positions: CatalogPosition[]
  price: Price | null
}

export interface CatalogConfig {
  /** Spreads hidden from the user catalog (admin `active = false`). */
  inactiveKeys?: string[]
  /** Per-spread price; missing key = no price shown. */
  prices?: Record<string, Price | undefined>
}

export function buildCatalog(lang: Lang, spreads: Spread[], config: CatalogConfig = {}): CatalogSpread[] {
  const inactive = new Set(config.inactiveKeys ?? [])
  return spreads
    .filter((spread) => !inactive.has(spread.key))
    .map((spread) => ({
      key: spread.key,
      name: pick(lang, spread.nameRu, spread.nameEn),
      cardCount: spread.cardCount,
      positions: spread.positions.map((position) => ({
        index: position.index,
        name: pick(lang, position.nameRu, position.nameEn),
        meaning: pick(lang, position.meaningRu, position.meaningEn),
      })),
      price: config.prices?.[spread.key] ?? null,
    }))
}
