import type { Orientation } from '../engine/draw'

export type HistoryLang = 'ru' | 'en'

export interface StoredCard {
  positionIndex: number
  cardKey: string
  orientation: Orientation
}

export interface HistoryRow {
  id: string
  spreadKey: string
  lang: HistoryLang
  createdAt: string
  cards: StoredCard[]
}

export interface SaveReadingInput {
  spreadKey: string
  lang: HistoryLang
  seed: number | null
  question: string | null
  cards: StoredCard[]
}

export interface SaveResult {
  ok: boolean
  id?: string
  error?: string
}

export interface ListResult {
  rows: HistoryRow[]
  error?: string
}

/** Storage port: HistoryService talks to this, not to Supabase directly. */
export interface HistoryDb {
  insertReading(input: { spreadKey: string; lang: HistoryLang; seed: number | null; question: string | null }): Promise<{ id: string } | { error: string }>
  insertCards(readingId: string, cards: StoredCard[]): Promise<{ error?: string }>
  selectReadings(): Promise<ListResult>
  deleteReadings(): Promise<{ error?: string }>
}

/** What the UI needs from history — easy to mock in component tests. */
export interface HistoryApi {
  saveReading(input: SaveReadingInput): Promise<SaveResult>
  listReadings(): Promise<ListResult>
  clearHistory(): Promise<{ ok: boolean; error?: string }>
}

export class HistoryService implements HistoryApi {
  constructor(private db: HistoryDb) {}

  async saveReading(input: SaveReadingInput): Promise<SaveResult> {
    const created = await this.db.insertReading({
      spreadKey: input.spreadKey,
      lang: input.lang,
      seed: input.seed,
      question: input.question,
    })
    if ('error' in created) return { ok: false, error: created.error }
    const cardsResult = await this.db.insertCards(created.id, input.cards)
    if (cardsResult.error) return { ok: false, error: cardsResult.error }
    return { ok: true, id: created.id }
  }

  async listReadings(): Promise<ListResult> {
    return this.db.selectReadings()
  }

  async clearHistory(): Promise<{ ok: boolean; error?: string }> {
    const result = await this.db.deleteReadings()
    return result.error ? { ok: false, error: result.error } : { ok: true }
  }
}
