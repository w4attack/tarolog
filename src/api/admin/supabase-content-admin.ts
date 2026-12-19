import type { SupabaseClient } from '@supabase/supabase-js'
import {
  CONTENT_LANGS,
  CONTENT_OVERRIDES_CONFIG_KEY,
  MEANING_ORIENTATIONS,
  type CardMeaningOverrides,
  type ContentAdminDb,
  type ContentOverrides,
  type OverrideText,
} from './contentAdmin'

interface RawAppConfigRow {
  value: unknown
}

function isPlainObject(raw: unknown): raw is Record<string, unknown> {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw)
}

function parseStoredOverrides(raw: unknown): { overrides: ContentOverrides; error?: string } {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return { overrides: {}, error: 'malformed-config' }
    }
  }
  if (!isPlainObject(value)) return { overrides: {}, error: 'malformed-config' }

  const overrides: ContentOverrides = {}
  for (const [cardKey, cardRaw] of Object.entries(value)) {
    if (!isPlainObject(cardRaw)) return { overrides: {}, error: 'malformed-config' }
    const cardOverrides: CardMeaningOverrides = {}
    for (const orientation of MEANING_ORIENTATIONS) {
      const orientationRaw = cardRaw[orientation]
      if (orientationRaw === undefined) continue
      if (!isPlainObject(orientationRaw)) return { overrides: {}, error: 'malformed-config' }
      const text: OverrideText = {}
      for (const lang of CONTENT_LANGS) {
        const langRaw = orientationRaw[lang]
        if (langRaw === undefined) continue
        if (typeof langRaw !== 'string') return { overrides: {}, error: 'malformed-config' }
        text[lang] = langRaw
      }
      if (Object.keys(text).length > 0) cardOverrides[orientation] = text
    }
    if (Object.keys(cardOverrides).length > 0) overrides[cardKey] = cardOverrides
  }
  return { overrides }
}

function toStoredOverrides(overrides: ContentOverrides): Record<string, unknown> {
  const stored: Record<string, unknown> = {}
  if (!isPlainObject(overrides)) return stored
  for (const [cardKey, cardOverrides] of Object.entries(overrides)) {
    if (!isPlainObject(cardOverrides)) continue
    const storedCard: Record<string, unknown> = {}
    for (const orientation of MEANING_ORIENTATIONS) {
      const text = cardOverrides[orientation]
      if (!isPlainObject(text)) continue
      const storedText: Record<string, unknown> = {}
      for (const lang of CONTENT_LANGS) {
        if (typeof text[lang] === 'string') storedText[lang] = text[lang]
      }
      if (Object.keys(storedText).length > 0) storedCard[orientation] = storedText
    }
    if (Object.keys(storedCard).length > 0) stored[cardKey] = storedCard
  }
  return stored
}

/**
 * Supabase adapter for ContentAdminDb over `app_config` key `content_overrides`
 * (jsonb). `app_config` is publicly readable and writable by owner/admin via
 * RLS, so the DB is the admin shield. Missing rows mean "no overrides";
 * malformed stored JSON/shape returns the stable `malformed-config` error.
 */
export function createSupabaseContentAdminDb(client: SupabaseClient): ContentAdminDb {
  return {
    async selectContentOverrides() {
      const { data, error } = await client
        .from('app_config')
        .select('value')
        .eq('key', CONTENT_OVERRIDES_CONFIG_KEY)
        .maybeSingle()
      if (error) return { overrides: {}, error: error.message }
      if (!data) return { overrides: {} }
      return parseStoredOverrides((data as RawAppConfigRow).value)
    },

    async upsertContentOverrides(overrides) {
      const { error } = await client
        .from('app_config')
        .upsert(
          { key: CONTENT_OVERRIDES_CONFIG_KEY, value: toStoredOverrides(overrides) },
          { onConflict: 'key' },
        )
      return error ? { error: error.message } : {}
    },
  }
}
