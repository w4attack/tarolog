import type { SupabaseClient } from '@supabase/supabase-js'
import {
  isTransactionType,
  type NormalizedTransactionQuery,
  type TransactionLogRow,
  type TransactionsAdminDb,
} from './transactionsAdmin'

interface RawTransaction {
  id: string
  user_id?: string | null
  type?: string | null
  subject?: string | null
  amount?: number | string | null
  currency_code?: string | null
  staff_id?: string | null
  meta?: unknown
  created_at?: string | null
}

interface PostgrestErrorLike {
  message?: string
  code?: string
}

/**
 * Maps Postgres/RLS errors to short readable codes. Note: transaction_log has
 * a staff read policy for owner/admin/moderator only (support is excluded);
 * rows stay protected server-side by RLS.
 */
function mapDbError(error: PostgrestErrorLike): string {
  if (error.code === '42501') return 'permission-denied'
  return error.message ?? 'db-error'
}

function mapAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const amount = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(amount) ? amount : null
}

function mapMeta(value: unknown): Record<string, unknown> {
  if (value != null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

function mapRow(raw: RawTransaction): TransactionLogRow {
  const rawType = String(raw.type ?? '')
  return {
    id: String(raw.id),
    userId: raw.user_id == null ? null : String(raw.user_id),
    type: (isTransactionType(rawType) ? rawType : rawType) as TransactionLogRow['type'],
    subject: raw.subject == null ? '' : String(raw.subject),
    amount: mapAmount(raw.amount),
    currency:
      raw.currency_code == null || raw.currency_code === '' ? null : String(raw.currency_code),
    staffId: raw.staff_id == null ? null : String(raw.staff_id),
    meta: mapMeta(raw.meta),
    createdAt: String(raw.created_at ?? ''),
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

/**
 * Supabase adapter for TransactionsAdminDb: selects transaction_log rows with
 * eq/ilike filters, newest-first order and a range-based page.
 */
export function createSupabaseTransactionsAdminDb(client: SupabaseClient): TransactionsAdminDb {
  return {
    async selectTransactions(query: NormalizedTransactionQuery) {
      let request = client
        .from('transaction_log')
        .select('id, user_id, type, subject, amount, currency_code, staff_id, meta, created_at', {
          count: 'exact',
        })
      if (query.type !== null) {
        request = request.eq('type', query.type)
      }
      if (query.userId !== null) {
        if (query.userMatch === 'exact') {
          request = request.eq('user_id', query.userId)
        } else {
          request = request.ilike('user_id', `%${escapeLike(query.userId)}%`)
        }
      }
      const { data, error, count } = await request
        .order('created_at', { ascending: false })
        .range(query.from, query.to)
      if (error) return { rows: [], total: 0, error: mapDbError(error) }
      const rows = ((data as RawTransaction[] | null) ?? []).map(mapRow)
      return { rows, total: typeof count === 'number' ? count : rows.length }
    },
  }
}
