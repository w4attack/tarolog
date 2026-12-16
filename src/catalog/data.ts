import { spreads } from '../content/spreads'
import { buildCatalog, type CatalogConfig, type CatalogSpread } from './catalog'
import type { Lang } from '../i18n/lang'

export type CatalogSource = (lang: Lang) => CatalogSpread[]

export function makeCatalogSource(config: CatalogConfig = {}): CatalogSource {
  return (lang) => buildCatalog(lang, spreads, config)
}

/** v1 source: local M1 content. Swapped for a Supabase fetch when the live DB lands. */
export const loadCatalog: CatalogSource = makeCatalogSource()
