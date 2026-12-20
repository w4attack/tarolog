import type { SupabaseClient } from '@supabase/supabase-js'
import type { HistoryDb, HistoryLang, HistoryRow, ListResult, StoredCard } from './history'

interface RawReading {
  id: string
  spread_key: string
  lang: HistoryLang
  created_at: string
  reading_cards: { position_index: number; card_key: string; orientation: StoredCard['orientation'] }[] | null
}

/** Supabase adapter for HistoryDb: maps our shapes onto tables + snake_case columns. */
export function createSupabaseHistoryDb(client: SupabaseClient, userId: string): HistoryDb {
  return {
    async insertReading({ spreadKey, lang, seed, question }) {
      const { data, error } = await client
        .from('readings')
        .insert({ user_id: userId, spread_key: spreadKey, lang, seed, question })
        .select('id')
        .single()
      if (error) return { error: error.message }
      return { id: (data as { id: string }).id }
    },

    async insertCards(readingId, cards) {
      const rows = cards.map((card) => ({
        reading_id: readingId,
        position_index: card.positionIndex,
        card_key: card.cardKey,
        orientation: card.orientation,
      }))
      const { error } = await client.from('reading_cards').insert(rows)
      return error ? { error: error.message } : {}
    },

    async selectReadings(): Promise<ListResult> {
      const { data, error } = await client
        .from('readings')
        .select('id, spread_key, lang, created_at, reading_cards(position_index, card_key, orientation)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
      if (error) return { rows: [], error: error.message }
      const rows: HistoryRow[] = ((data as RawReading[] | null) ?? []).map((raw) => ({
        id: raw.id,
        spreadKey: raw.spread_key,
        lang: raw.lang,
        createdAt: raw.created_at,
        cards: (raw.reading_cards ?? [])
          .map((card) => ({
            positionIndex: card.position_index,
            cardKey: card.card_key,
            orientation: card.orientation,
          }))
          .sort((a, b) => a.positionIndex - b.positionIndex),
      }))
      return { rows }
    },

    async deleteReadings() {
      const { error } = await client.from('readings').delete()
      return error ? { error: error.message } : {}
    },
  }
}
