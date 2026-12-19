import type { Role } from '../roles'

export type TransactionType =
  | 'purchase'
  | 'grant'
  | 'stars_issue'
  | 'stars_adjust'
  | 'weekly_claim'

export const TRANSACTION_TYPES: readonly TransactionType[] = [
  'purchase',
  'grant',
  'stars_issue',
  'stars_adjust',
  'weekly_claim',
]

export function isTransactionType(value: unknown): value is TransactionType {
  return typeof value === 'string' && (TRANSACTION_TYPES as readonly string[]).includes(value)
}

export type TransactionUserMatch = 'contains' | 'exact'

export const TRANSACTION_USER_MATCHES: readonly TransactionUserMatch[] = ['contains', 'exact']

/**
 * transaction_log's staff read RLS policy grants owner/admin/moderator only;
 * `support` is intentionally excluded (see supabase/migrations/0001_init.sql).
 */
export const TRANSACTIONS_VIEW_ROLES: readonly Role[] = ['owner', 'admin', 'moderator']

export function canViewTransactions(role: Role | null | undefined): boolean {
  return role != null && (TRANSACTIONS_VIEW_ROLES as readonly string[]).includes(role)
}

export const DEFAULT_PAGE = 1
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100
export const MAX_USER_FILTER_LENGTH = 128

export interface TransactionFilters {
  type?: TransactionType | null
  userId?: string
  userMatch?: TransactionUserMatch
}

export interface TransactionListQuery {
  type?: TransactionType | string | null
  userId?: string | null
  userMatch?: TransactionUserMatch | string | null
  page?: number | null
  pageSize?: number | null
}

export interface NormalizedTransactionQuery {
  type: TransactionType | null
  userId: string | null
  userMatch: TransactionUserMatch
  page: number
  pageSize: number
  from: number
  to: number
}

export type TransactionQueryValidation =
  | { ok: true; query: NormalizedTransactionQuery }
  | { ok: false; error: string }

export interface TransactionLogRow {
  id: string
  userId: string | null
  type: TransactionType
  subject: string
  amount: number | null
  currency: string | null
  staffId: string | null
  meta: Record<string, unknown>
  createdAt: string
}

/** UI-friendly transaction entry mapped from a transaction_log row. */
export interface TransactionEntry {
  id: string
  userId: string | null
  type: TransactionType
  item: string
  amount?: number
  currency?: string
  createdAt: string
  meta: Record<string, unknown>
}

export interface TransactionQueryResult {
  rows: TransactionLogRow[]
  total?: number
  error?: string
}

/** Storage port: TransactionsAdminService talks to this, not to Supabase directly. */
export interface TransactionsAdminDb {
  selectTransactions(query: NormalizedTransactionQuery): Promise<TransactionQueryResult>
}

export interface TransactionListResult {
  rows: TransactionEntry[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  error?: string
}

export interface TransactionsAdminApi {
  listTransactions(query?: TransactionListQuery): Promise<TransactionListResult>
}

export function validateTransactionQuery(
  raw: TransactionListQuery = {},
): TransactionQueryValidation {
  let type: TransactionType | null = null
  if (raw.type != null) {
    if (typeof raw.type !== 'string') return { ok: false, error: 'invalid-type' }
    const trimmed = raw.type.trim()
    if (trimmed !== '') {
      if (!isTransactionType(trimmed)) return { ok: false, error: 'invalid-type' }
      type = trimmed
    }
  }

  let userId: string | null = null
  if (raw.userId != null) {
    if (typeof raw.userId !== 'string') return { ok: false, error: 'invalid-user' }
    const trimmed = raw.userId.trim()
    if (trimmed.length > MAX_USER_FILTER_LENGTH) return { ok: false, error: 'invalid-user' }
    if (trimmed !== '') userId = trimmed
  }

  let userMatch: TransactionUserMatch = 'contains'
  if (raw.userMatch != null) {
    if (typeof raw.userMatch !== 'string') return { ok: false, error: 'invalid-user-match' }
    const trimmed = raw.userMatch.trim()
    if (trimmed !== '') {
      if (!(TRANSACTION_USER_MATCHES as readonly string[]).includes(trimmed)) {
        return { ok: false, error: 'invalid-user-match' }
      }
      userMatch = trimmed as TransactionUserMatch
    }
  }

  let page = DEFAULT_PAGE
  if (raw.page != null) {
    if (typeof raw.page !== 'number' || !Number.isSafeInteger(raw.page) || raw.page < 1) {
      return { ok: false, error: 'invalid-page' }
    }
    page = raw.page
  }

  let pageSize = DEFAULT_PAGE_SIZE
  if (raw.pageSize != null) {
    if (
      typeof raw.pageSize !== 'number' ||
      !Number.isSafeInteger(raw.pageSize) ||
      raw.pageSize < 1 ||
      raw.pageSize > MAX_PAGE_SIZE
    ) {
      return { ok: false, error: 'invalid-page-size' }
    }
    pageSize = raw.pageSize
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) {
    return { ok: false, error: 'invalid-page' }
  }

  return {
    ok: true,
    query: { type, userId, userMatch, page, pageSize, from, to },
  }
}

/** Pure filter helper: type exact, user id case-insensitive substring or exact. */
export function filterTransactions(
  rows: readonly TransactionLogRow[],
  filters: TransactionFilters = {},
): TransactionLogRow[] {
  const type = filters.type ?? null
  const userId = (filters.userId ?? '').trim().toLowerCase()
  const match = filters.userMatch ?? 'contains'
  return rows.filter((row) => {
    if (type !== null && row.type !== type) return false
    if (userId === '') return true
    const rowUser = (row.userId ?? '').toLowerCase()
    return match === 'exact' ? rowUser === userId : rowUser.includes(userId)
  })
}

function timestampOf(createdAt: string): number {
  const time = Date.parse(createdAt)
  return Number.isNaN(time) ? -Infinity : time
}

/** Pure newest-first sort; ties break by id ascending; invalid dates go last. */
export function sortTransactionsNewestFirst<T extends { id: string; createdAt: string }>(
  rows: readonly T[],
): T[] {
  return rows.slice().sort((a, b) => {
    const ta = timestampOf(a.createdAt)
    const tb = timestampOf(b.createdAt)
    if (ta !== tb) return tb > ta ? 1 : -1
    return a.id.localeCompare(b.id)
  })
}

export interface PaginatedTransactions<T> {
  rows: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function paginateTransactions<T>(
  rows: readonly T[],
  page: number,
  pageSize: number,
): PaginatedTransactions<T> {
  const total = rows.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize)
  const start = (page - 1) * pageSize
  return {
    rows: rows.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  }
}

function normalizeIso(value: unknown): string {
  const raw = typeof value === 'string' ? value : String(value ?? '')
  const time = Date.parse(raw)
  return Number.isNaN(time) ? raw : new Date(time).toISOString()
}

function normalizeMeta(value: unknown): Record<string, unknown> {
  if (value != null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

/** Maps a port row to the UI-friendly shape; amount/currency are omitted when absent. */
export function toTransactionEntry(row: TransactionLogRow): TransactionEntry {
  const entry: TransactionEntry = {
    id: String(row.id),
    userId: row.userId == null ? null : String(row.userId),
    type: row.type,
    item: row.subject == null ? '' : String(row.subject),
    createdAt: normalizeIso(row.createdAt),
    meta: normalizeMeta(row.meta),
  }
  if (typeof row.amount === 'number' && Number.isFinite(row.amount)) {
    entry.amount = row.amount
  }
  if (typeof row.currency === 'string' && row.currency.trim() !== '') {
    entry.currency = row.currency
  }
  return entry
}

function emptyResult(page: number, pageSize: number, error?: string): TransactionListResult {
  const result: TransactionListResult = {
    rows: [],
    total: 0,
    page,
    pageSize,
    totalPages: 0,
  }
  if (error !== undefined) result.error = error
  return result
}

/**
 * Transactions log service (FR-16, AC-16.1/16.2): chronological, filterable
 * (type + user id substring/exact), paginated, newest-first. Staff read is
 * restricted to owner/admin/moderator to match the transaction_log RLS policy.
 */
export class TransactionsAdminService implements TransactionsAdminApi {
  constructor(
    private readonly db: TransactionsAdminDb,
    private readonly role: Role | null | undefined,
  ) {}

  async listTransactions(query: TransactionListQuery = {}): Promise<TransactionListResult> {
    if (!canViewTransactions(this.role)) {
      return emptyResult(DEFAULT_PAGE, DEFAULT_PAGE_SIZE, 'forbidden')
    }
    const validated = validateTransactionQuery(query)
    if (!validated.ok) {
      return emptyResult(DEFAULT_PAGE, DEFAULT_PAGE_SIZE, validated.error)
    }
    const normalized = validated.query
    const result = await this.db.selectTransactions(normalized)
    if (result.error) {
      return emptyResult(normalized.page, normalized.pageSize, result.error)
    }
    const rows = sortTransactionsNewestFirst(result.rows).map(toTransactionEntry)
    const total =
      typeof result.total === 'number' && Number.isFinite(result.total) && result.total >= 0
        ? Math.floor(result.total)
        : rows.length
    return {
      rows,
      total,
      page: normalized.page,
      pageSize: normalized.pageSize,
      totalPages: total === 0 ? 0 : Math.ceil(total / normalized.pageSize),
    }
  }
}
