import { describe, it, expect } from 'vitest'
import type { Role } from '../roles'
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_USER_FILTER_LENGTH,
  TRANSACTION_TYPES,
  TRANSACTIONS_VIEW_ROLES,
  TransactionsAdminService,
  canViewTransactions,
  filterTransactions,
  isTransactionType,
  paginateTransactions,
  sortTransactionsNewestFirst,
  validateTransactionQuery,
  type NormalizedTransactionQuery,
  type TransactionListQuery,
  type TransactionLogRow,
  type TransactionsAdminDb,
  type TransactionType,
} from './transactionsAdmin'

function row(overrides: Partial<TransactionLogRow> = {}): TransactionLogRow {
  return {
    id: 'tx-1',
    userId: 'user-1',
    type: 'purchase',
    subject: 'three-card',
    amount: 100,
    currency: 'RUB',
    staffId: null,
    meta: {},
    createdAt: '2026-12-18T10:00:00.000Z',
    ...overrides,
  }
}

interface FakeDb {
  db: TransactionsAdminDb
  queries: NormalizedTransactionQuery[]
}

function makeDb(
  options: {
    rows?: TransactionLogRow[]
    total?: number
    error?: string
  } = {},
): FakeDb {
  const queries: NormalizedTransactionQuery[] = []
  const db: TransactionsAdminDb = {
    async selectTransactions(query) {
      queries.push(query)
      if (options.error) return { rows: [], total: 0, error: options.error }
      const rows = [...(options.rows ?? [])]
      return {
        rows,
        total: options.total ?? rows.length,
      }
    },
  }
  return { db, queries }
}

function service(
  options: Parameters<typeof makeDb>[0] = {},
  role: Role | null = 'admin',
): { service: TransactionsAdminService; fake: FakeDb } {
  const fake = makeDb(options)
  return { service: new TransactionsAdminService(fake.db, role), fake }
}

describe('transactionsAdmin helpers (T-057, FR-16)', () => {
  it('exposes the transaction log types from the schema', () => {
    expect([...TRANSACTION_TYPES].sort()).toEqual(
      ['grant', 'purchase', 'stars_adjust', 'stars_issue', 'weekly_claim'].sort(),
    )
    for (const type of TRANSACTION_TYPES) expect(isTransactionType(type)).toBe(true)
    expect(isTransactionType('refund')).toBe(false)
    expect(isTransactionType('')).toBe(false)
    expect(isTransactionType(null)).toBe(false)
  })

  it('grants view access to owner/admin/moderator only (matches RLS)', () => {
    expect([...TRANSACTIONS_VIEW_ROLES].sort()).toEqual(['admin', 'moderator', 'owner'])
    expect(canViewTransactions('owner')).toBe(true)
    expect(canViewTransactions('admin')).toBe(true)
    expect(canViewTransactions('moderator')).toBe(true)
    expect(canViewTransactions('support')).toBe(false)
    expect(canViewTransactions('user')).toBe(false)
    expect(canViewTransactions(null)).toBe(false)
    expect(canViewTransactions(undefined)).toBe(false)
  })

  it('validates defaults: all types, contains match, page 1, pageSize 20', () => {
    expect(validateTransactionQuery()).toEqual({
      ok: true,
      query: {
        type: null,
        userId: null,
        userMatch: 'contains',
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PAGE_SIZE,
        from: 0,
        to: DEFAULT_PAGE_SIZE - 1,
      },
    })
    expect(validateTransactionQuery({})).toEqual(validateTransactionQuery())
  })

  it('normalizes empty strings to "no filter" and trims input', () => {
    const result = validateTransactionQuery({
      type: ' purchase ' as TransactionType,
      userId: '  User-1  ',
      userMatch: '',
    })
    expect(result).toEqual({
      ok: true,
      query: {
        type: 'purchase',
        userId: 'User-1',
        userMatch: 'contains',
        page: 1,
        pageSize: 20,
        from: 0,
        to: 19,
      },
    })
    expect(validateTransactionQuery({ type: '', userId: '   ' })).toEqual(validateTransactionQuery())
  })

  it.each(['purchase', 'grant', 'stars_issue', 'stars_adjust', 'weekly_claim'])(
    'accepts filter type %s',
    (type) => {
      const result = validateTransactionQuery({ type })
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.query.type).toBe(type)
    },
  )

  it('rejects unknown or non-string type with a stable code', () => {
    for (const type of ['refund', 'PURCHASE', 123, {}]) {
      expect(validateTransactionQuery({ type: type as never })).toEqual({
        ok: false,
        error: 'invalid-type',
      })
    }
  })

  it('accepts exact user matching and rejects unknown match modes', () => {
    const exact = validateTransactionQuery({ userId: 'user-1', userMatch: 'exact' })
    expect(exact.ok && exact.query.userMatch).toBe('exact')
    for (const userMatch of ['partial', 'prefix', 1]) {
      expect(
        validateTransactionQuery({ userId: 'user-1', userMatch: userMatch as never }),
      ).toEqual({ ok: false, error: 'invalid-user-match' })
    }
  })

  it('rejects non-string or overly long user filters', () => {
    for (const userId of [123, {}, [], true]) {
      expect(validateTransactionQuery({ userId: userId as never })).toEqual({
        ok: false,
        error: 'invalid-user',
      })
    }
    const tooLong = 'a'.repeat(MAX_USER_FILTER_LENGTH + 1)
    expect(validateTransactionQuery({ userId: tooLong })).toEqual({
      ok: false,
      error: 'invalid-user',
    })
    const atLimit = 'a'.repeat(MAX_USER_FILTER_LENGTH)
    expect(validateTransactionQuery({ userId: atLimit }).ok).toBe(true)
  })

  it('rejects invalid page values with a stable code', () => {
    for (const page of [0, -1, 1.5, NaN, Infinity, '2', {}]) {
      expect(validateTransactionQuery({ page: page as never })).toEqual({
        ok: false,
        error: 'invalid-page',
      })
    }
  })

  it('rejects invalid pageSize values and accepts the sane max', () => {
    for (const pageSize of [0, -5, MAX_PAGE_SIZE + 1, 2.5, NaN, '10', {}]) {
      expect(validateTransactionQuery({ pageSize: pageSize as never })).toEqual({
        ok: false,
        error: 'invalid-page-size',
      })
    }
    const max = validateTransactionQuery({ pageSize: MAX_PAGE_SIZE })
    expect(max.ok).toBe(true)
    if (max.ok) {
      expect(max.query.pageSize).toBe(MAX_PAGE_SIZE)
      expect(max.query.from).toBe(0)
      expect(max.query.to).toBe(MAX_PAGE_SIZE - 1)
    }
  })

  it('computes the range for later pages', () => {
    const result = validateTransactionQuery({ page: 3, pageSize: 10 })
    expect(result).toEqual({
      ok: true,
      query: {
        type: null,
        userId: null,
        userMatch: 'contains',
        page: 3,
        pageSize: 10,
        from: 20,
        to: 29,
      },
    })
  })
})

describe('pure filterTransactions / pagination / sorting', () => {
  it('filters by type', () => {
    const rows = [row({ id: 'a', type: 'purchase' }), row({ id: 'b', type: 'grant' })]
    expect(filterTransactions(rows, { type: 'grant' }).map((r) => r.id)).toEqual(['b'])
    expect(filterTransactions(rows, { type: null }).map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('filters by user id substring case-insensitively', () => {
    const rows = [
      row({ id: 'a', userId: 'AAAA-1111' }),
      row({ id: 'b', userId: 'bbbb-2222' }),
      row({ id: 'c', userId: null }),
    ]
    expect(filterTransactions(rows, { userId: 'aaaa' }).map((r) => r.id)).toEqual(['a'])
    expect(filterTransactions(rows, { userId: '2222' }).map((r) => r.id)).toEqual(['b'])
    expect(filterTransactions(rows, { userId: '  ' }).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })

  it('filters by exact user id and excludes partial/null matches', () => {
    const rows = [
      row({ id: 'a', userId: 'user-1' }),
      row({ id: 'b', userId: 'user-10' }),
      row({ id: 'c', userId: null }),
    ]
    expect(
      filterTransactions(rows, { userId: 'USER-1', userMatch: 'exact' }).map((r) => r.id),
    ).toEqual(['a'])
    expect(filterTransactions(rows, { userId: 'user-1', userMatch: 'contains' }).map((r) => r.id)).toEqual([
      'a',
      'b',
    ])
  })

  it('combines type and user filters and returns an empty list for empty data', () => {
    const rows = [
      row({ id: 'a', userId: 'user-1', type: 'purchase' }),
      row({ id: 'b', userId: 'user-1', type: 'grant' }),
      row({ id: 'c', userId: 'user-2', type: 'purchase' }),
    ]
    expect(
      filterTransactions(rows, { type: 'purchase', userId: 'user-1' }).map((r) => r.id),
    ).toEqual(['a'])
    expect(filterTransactions([], { type: 'grant' })).toEqual([])
  })

  it('paginates with totals and handles pages past the end', () => {
    const rows = Array.from({ length: 25 }, (_, i) => row({ id: `r${i}` }))
    expect(paginateTransactions(rows, 1, 10)).toEqual({
      rows: rows.slice(0, 10),
      total: 25,
      page: 1,
      pageSize: 10,
      totalPages: 3,
    })
    const last = paginateTransactions(rows, 3, 10)
    expect(last.rows.map((r) => r.id)).toEqual(['r20', 'r21', 'r22', 'r23', 'r24'])
    expect(last.totalPages).toBe(3)
    const past = paginateTransactions(rows, 4, 10)
    expect(past.rows).toEqual([])
    expect(past.total).toBe(25)
    expect(paginateTransactions([], 1, 20)).toEqual({
      rows: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    })
  })

  it('sorts newest-first without mutating input and breaks ties by id', () => {
    const rows = [
      row({ id: 'old', createdAt: '2026-12-17T10:00:00.000Z' }),
      row({ id: 'tie-b', createdAt: '2026-12-18T10:00:00.000Z' }),
      row({ id: 'new', createdAt: '2026-12-19T10:00:00.000Z' }),
      row({ id: 'tie-a', createdAt: '2026-12-18T10:00:00.000Z' }),
      row({ id: 'bad', createdAt: 'not-a-date' }),
    ]
    const sorted = sortTransactionsNewestFirst(rows)
    expect(sorted.map((r) => r.id)).toEqual(['new', 'tie-a', 'tie-b', 'old', 'bad'])
    expect(rows.map((r) => r.id)).toEqual(['old', 'tie-b', 'new', 'tie-a', 'bad'])
  })
})

describe('TransactionsAdminService (T-057, FR-16)', () => {
  it.each<Role>(['owner', 'admin', 'moderator'])(
    'allows staff role %s to read the log',
    async (role) => {
      const { service: svc, fake } = service({ rows: [row()] }, role)
      const result = await svc.listTransactions()
      expect(result.error).toBeUndefined()
      expect(result.rows).toHaveLength(1)
      expect(fake.queries).toHaveLength(1)
    },
  )

  it.each<Role | null>([null, 'user', 'support'])(
    'denies role %s with forbidden and does not touch the db',
    async (role) => {
      const { service: svc, fake } = service({ rows: [row()] }, role)
      const result = await svc.listTransactions()
      expect(result).toEqual({
        rows: [],
        total: 0,
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PAGE_SIZE,
        totalPages: 0,
        error: 'forbidden',
      })
      expect(fake.queries).toHaveLength(0)
    },
  )

  it('validates filters and pagination before touching the db', async () => {
    const cases: Array<[TransactionListQuery, string]> = [
      [{ type: 'refund' }, 'invalid-type'],
      [{ userId: 42 as never }, 'invalid-user'],
      [{ userMatch: 'prefix' as never }, 'invalid-user-match'],
      [{ page: 0 }, 'invalid-page'],
      [{ pageSize: MAX_PAGE_SIZE + 1 }, 'invalid-page-size'],
    ]
    for (const [query, error] of cases) {
      const { service: svc, fake } = service()
      const result = await svc.listTransactions(query)
      expect(result.error).toBe(error)
      expect(result.rows).toEqual([])
      expect(result.total).toBe(0)
      expect(result.totalPages).toBe(0)
      expect(fake.queries).toHaveLength(0)
    }
  })

  it('passes the normalized query (filters, page, range) to the db', async () => {
    const { service: svc, fake } = service()
    await svc.listTransactions({
      type: 'stars_adjust',
      userId: ' 1234 ',
      userMatch: 'exact',
      page: 2,
      pageSize: 5,
    })
    expect(fake.queries).toEqual([
      {
        type: 'stars_adjust',
        userId: '1234',
        userMatch: 'exact',
        page: 2,
        pageSize: 5,
        from: 5,
        to: 9,
      },
    ])
  })

  it('maps rows to the UI-friendly shape with optional amount/currency', async () => {
    const { service: svc } = service({
      rows: [
        row({
          id: 'tx-1',
          userId: 'user-1',
          type: 'purchase',
          subject: 'three-card',
          amount: 100.5,
          currency: 'RUB',
          meta: { orderId: 'o-1' },
          createdAt: '2026-12-18T10:00:00+00:00',
        }),
        row({
          id: 'tx-2',
          userId: null,
          type: 'stars_issue',
          subject: '',
          amount: null,
          currency: null,
          meta: {},
          createdAt: '2026-12-18T09:00:00.000Z',
        }),
        row({
          id: 'tx-3',
          userId: 'user-3',
          type: 'grant',
          subject: 'celtic-cross',
          amount: 0,
          currency: 'USD',
          createdAt: '2026-12-18T08:00:00.000Z',
        }),
      ],
    })
    const result = await svc.listTransactions()
    expect(result).toEqual({
      rows: [
        {
          id: 'tx-1',
          userId: 'user-1',
          type: 'purchase',
          item: 'three-card',
          amount: 100.5,
          currency: 'RUB',
          createdAt: '2026-12-18T10:00:00.000Z',
          meta: { orderId: 'o-1' },
        },
        {
          id: 'tx-2',
          userId: null,
          type: 'stars_issue',
          item: '',
          createdAt: '2026-12-18T09:00:00.000Z',
          meta: {},
        },
        {
          id: 'tx-3',
          userId: 'user-3',
          type: 'grant',
          item: 'celtic-cross',
          amount: 0,
          currency: 'USD',
          createdAt: '2026-12-18T08:00:00.000Z',
          meta: {},
        },
      ],
      total: 3,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    })
  })

  it('sorts returned rows newest-first', async () => {
    const { service: svc } = service({
      rows: [
        row({ id: 'old', createdAt: '2026-12-17T10:00:00.000Z' }),
        row({ id: 'new', createdAt: '2026-12-19T10:00:00.000Z' }),
        row({ id: 'mid', createdAt: '2026-12-18T10:00:00.000Z' }),
      ],
    })
    const result = await svc.listTransactions()
    expect(result.rows.map((r) => r.id)).toEqual(['new', 'mid', 'old'])
  })

  it('returns an empty state for empty data (no error)', async () => {
    const { service: svc } = service({ rows: [] })
    expect(await svc.listTransactions()).toEqual({
      rows: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    })
  })

  it('computes totalPages from the filtered total for pagination', async () => {
    const { service: svc } = service({ rows: [row()], total: 45 })
    const result = await svc.listTransactions({ page: 2, pageSize: 20 })
    expect(result.total).toBe(45)
    expect(result.page).toBe(2)
    expect(result.pageSize).toBe(20)
    expect(result.totalPages).toBe(3)
    expect(result.rows).toHaveLength(1)
  })

  it('keeps an empty page when the requested page is past the end', async () => {
    const { service: svc } = service({ rows: [], total: 7 })
    const result = await svc.listTransactions({ page: 5, pageSize: 20 })
    expect(result).toMatchObject({ rows: [], total: 7, page: 5, pageSize: 20, totalPages: 1 })
    expect(result.error).toBeUndefined()
  })

  it('surfaces db errors as an empty result with the error code', async () => {
    const { service: svc } = service({ error: 'rls-denied' })
    expect(await svc.listTransactions({ page: 2, pageSize: 10 })).toEqual({
      rows: [],
      total: 0,
      page: 2,
      pageSize: 10,
      totalPages: 0,
      error: 'rls-denied',
    })
  })
})
