import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthService, type AuthClient } from './auth'
import { FavoritesService, type FavoriteEntry, type FavoritesDb } from './favorites'
import { HistoryService, type HistoryDb, type StoredCard } from './history'
import { PurchaseService, type Order, type PurchaseDb } from './purchase'
import type { PaymentGateway, PlaceOrderRequest } from './gateway'
import { WeeklyService, type WeeklyClaim, type WeeklyConfig, type WeeklyDb } from './weekly'
import { weekStartIso, nextWeekResetIso } from './week'
import { StarsService, type StarsDb, type StarLedgerEntry } from './stars'
import {
  ALL_ROLES,
  STAFF_ROLES,
  RoleService,
  guestRoleApi,
  isStaff,
  normalizeRole,
  type Role,
  type RoleDb,
} from './roles'
import { createSupabaseThemeApi } from './theme'

// ---------------------------------------------------------------------------
// auth
// ---------------------------------------------------------------------------

function makeAuthClient(overrides: Partial<AuthClient> = {}): AuthClient {
  return {
    signUp: vi.fn(async () => ({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    })),
    signInWithPassword: vi.fn(async () => ({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    })),
    signOut: vi.fn(async () => ({ error: null })),
    getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
    ...overrides,
  }
}

describe('auth service edge cases (T-900b)', () => {
  it('rejects malformed emails on signUp and signIn without calling Supabase', async () => {
    for (const email of [
      'plainaddress',
      'missing-dot@example',
      'a b@example.com',
      '@example.com',
      'user@',
    ]) {
      const client = makeAuthClient()
      const auth = new AuthService(client)
      expect(await auth.signUp(email, 'secret123')).toEqual({
        ok: false,
        error: 'Enter a valid email address',
      })
      expect(await auth.signIn(email, 'secret123')).toEqual({
        ok: false,
        error: 'Enter a valid email address',
      })
      expect(client.signUp).not.toHaveBeenCalled()
      expect(client.signInWithPassword).not.toHaveBeenCalled()
    }
  })

  it('rejects empty password/email fields without calling Supabase', async () => {
    const client = makeAuthClient()
    const auth = new AuthService(client)
    const cases: [string, string][] = [
      ['user@example.com', ''],
      ['', 'secret123'],
      ['   ', 'secret123'],
    ]
    for (const [email, password] of cases) {
      expect(await auth.signUp(email, password)).toEqual({
        ok: false,
        error: 'Email and password are required',
      })
      expect(await auth.signIn(email, password)).toEqual({
        ok: false,
        error: 'Email and password are required',
      })
    }
    expect(client.signUp).not.toHaveBeenCalled()
    expect(client.signInWithPassword).not.toHaveBeenCalled()
  })

  it('trims surrounding whitespace from a valid email before calling Supabase', async () => {
    const client = makeAuthClient()
    const auth = new AuthService(client)
    const result = await auth.signIn('  user@example.com  ', 'secret123')
    expect(result).toEqual({ ok: true })
    expect(client.signInWithPassword).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'secret123',
    })
  })

  it('offline: a rejected signIn/signUp returns a readable error instead of throwing', async () => {
    const client = makeAuthClient({
      signInWithPassword: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
      signUp: vi.fn().mockRejectedValue(new Error('NetworkError when attempting to fetch')),
    })
    const auth = new AuthService(client)

    expect(await auth.signIn('user@example.com', 'secret123')).toEqual({
      ok: false,
      error: 'Failed to fetch',
    })
    expect(auth.getStatus()).toBe('signedOut')

    expect(await auth.signUp('user@example.com', 'secret123')).toEqual({
      ok: false,
      error: 'NetworkError when attempting to fetch',
    })
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('offline: a rejected signOut keeps the session signed in and reports an error', async () => {
    const client = makeAuthClient()
    const auth = new AuthService(client)
    await auth.signIn('user@example.com', 'secret123')

    client.signOut = vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    expect(await auth.signOut()).toEqual({ ok: false, error: 'Failed to fetch' })
    expect(auth.getStatus()).toBe('signedIn')
  })

  it('offline: a rejected restore() fails closed to signedOut without throwing', async () => {
    const client = makeAuthClient({
      getSession: vi.fn().mockRejectedValue(new Error('offline')),
    })
    const auth = new AuthService(client)
    await expect(auth.restore()).resolves.toBeUndefined()
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('a restore error result fails closed to signedOut', async () => {
    const client = makeAuthClient({
      getSession: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { message: 'offline' },
      }),
    })
    const auth = new AuthService(client)
    await auth.restore()
    expect(auth.getStatus()).toBe('signedOut')
  })

  it('stale session mid-flow: after signOut a failed signIn stays signedOut', async () => {
    const client = makeAuthClient()
    const auth = new AuthService(client)
    await auth.signIn('user@example.com', 'secret123')
    await auth.signOut()
    expect(auth.getStatus()).toBe('signedOut')

    client.signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    })
    expect(await auth.signIn('user@example.com', 'wrong')).toEqual({
      ok: false,
      error: 'Invalid login credentials',
    })
    expect(auth.getStatus()).toBe('signedOut')
  })
})

// ---------------------------------------------------------------------------
// favorites
// ---------------------------------------------------------------------------

function makeFavoritesDb(): FavoritesDb & { rows: FavoriteEntry[] } {
  const rows: FavoriteEntry[] = []
  const db: FavoritesDb = {
    async selectFavorites() {
      return { rows: [...rows] }
    },
    async insertFavorite({ targetType, targetKey, createdAt }) {
      if (rows.some((row) => row.targetType === targetType && row.targetKey === targetKey)) {
        return { conflict: true }
      }
      rows.push({ targetType, targetKey, createdAt })
      return {}
    },
    async deleteFavorite({ targetType, targetKey }) {
      const index = rows.findIndex(
        (row) => row.targetType === targetType && row.targetKey === targetKey,
      )
      if (index >= 0) rows.splice(index, 1)
      return {}
    },
  }
  return Object.assign(db, { rows })
}

const FAV_NOW = () => '2026-12-18T12:00:00.000Z'

describe('favorites service edge cases (T-900b)', () => {
  it('empty favorites list returns empty rows and no favorite matches', async () => {
    const service = new FavoritesService(makeFavoritesDb(), FAV_NOW)
    expect(await service.listFavorites()).toEqual({ rows: [] })
    expect(await service.isFavorite('spread', 'three-card')).toBe(false)
  })

  it('concurrent double-tap add yields one row and both calls report favorited', async () => {
    const db = makeFavoritesDb()
    const service = new FavoritesService(db, FAV_NOW)
    const results = await Promise.all([
      service.addFavorite('spread', 'three-card'),
      service.addFavorite('spread', 'three-card'),
    ])
    expect(results).toEqual([{ favorited: true }, { favorited: true }])
    expect(db.rows).toHaveLength(1)
  })

  it('the same key for different target types is independent', async () => {
    const db = makeFavoritesDb()
    const service = new FavoritesService(db, FAV_NOW)
    await service.addFavorite('spread', 'shared-key')
    await service.addFavorite('reading', 'shared-key')
    expect(db.rows).toHaveLength(2)

    await service.removeFavorite('spread', 'shared-key')
    expect(await service.isFavorite('spread', 'shared-key')).toBe(false)
    expect(await service.isFavorite('reading', 'shared-key')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// history
// ---------------------------------------------------------------------------

function makeHistoryDb(overrides: Partial<HistoryDb> = {}): HistoryDb {
  return {
    insertReading: vi.fn().mockResolvedValue({ id: 'r1' }),
    insertCards: vi.fn().mockResolvedValue({}),
    selectReadings: vi.fn().mockResolvedValue({ rows: [] }),
    deleteReadings: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

describe('history service edge cases (T-900b)', () => {
  it('empty history lists no rows', async () => {
    const history = new HistoryService(makeHistoryDb())
    expect(await history.listReadings()).toEqual({ rows: [] })
  })

  it('saves a 300-char question with a full 78-card deck in one card batch', async () => {
    const db = makeHistoryDb()
    const history = new HistoryService(db)
    const cards: StoredCard[] = Array.from({ length: 78 }, (_, i) => ({
      positionIndex: i + 1,
      cardKey: `card-${i}`,
      orientation: i % 2 === 0 ? 'upright' : 'reversed',
    }))
    const question = 'q'.repeat(300)

    const result = await history.saveReading({
      spreadKey: 'celtic-cross',
      lang: 'ru',
      seed: null,
      question,
      cards,
    })

    expect(result).toEqual({ ok: true, id: 'r1' })
    expect(db.insertReading).toHaveBeenCalledWith({
      spreadKey: 'celtic-cross',
      lang: 'ru',
      seed: null,
      question,
    })
    expect(db.insertCards).toHaveBeenCalledTimes(1)
    expect(db.insertCards).toHaveBeenCalledWith('r1', cards)
  })

  it('lists a large history (500 rows) without truncating', async () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({
      id: `r${i}`,
      spreadKey: 'three-card',
      lang: 'en' as const,
      createdAt: `2026-12-18T12:${String(i % 60).padStart(2, '0')}:00Z`,
      cards: [{ positionIndex: 1, cardKey: 'major-00-fool', orientation: 'upright' as const }],
    }))
    const db = makeHistoryDb({ selectReadings: vi.fn().mockResolvedValue({ rows }) })
    const history = new HistoryService(db)

    const result = await history.listReadings()
    expect(result.error).toBeUndefined()
    expect(result.rows).toHaveLength(500)
    expect(result.rows[0].id).toBe('r0')
    expect(result.rows[499].id).toBe('r499')
  })

  it('clearing an empty history twice stays successful and idempotent', async () => {
    const db = makeHistoryDb()
    const history = new HistoryService(db)
    expect(await history.clearHistory()).toEqual({ ok: true })
    expect(await history.clearHistory()).toEqual({ ok: true })
    expect(db.deleteReadings).toHaveBeenCalledTimes(2)
  })
})

// ---------------------------------------------------------------------------
// purchase
// ---------------------------------------------------------------------------

function makePurchaseDb() {
  const orders: Order[] = []
  const entitlements = new Set<string>()
  const db: PurchaseDb = {
    async findOrder(idempotencyKey) {
      return orders.find((order) => order.idempotencyKey === idempotencyKey) ?? null
    },
    async insertOrder(input) {
      const existing = orders.find((order) => order.idempotencyKey === input.idempotencyKey)
      if (existing) return { order: existing, conflict: true }
      const order: Order = {
        id: `o${orders.length + 1}`,
        spreadKey: input.spreadKey,
        amount: input.amount,
        currency: input.currency,
        status: input.status,
        idempotencyKey: input.idempotencyKey,
        createdAt: '2026-12-18T10:00:00Z',
      }
      orders.push(order)
      return { order }
    },
    async hasEntitlement(spreadKey) {
      return entitlements.has(spreadKey)
    },
    async insertEntitlement(spreadKey) {
      entitlements.add(spreadKey)
      return {}
    },
  }
  return { db, orders, entitlements }
}

function makeGateway(overrides: Partial<PaymentGateway> = {}): PaymentGateway {
  return {
    placeOrder: vi.fn().mockResolvedValue({ ok: true, reference: 'demo-ref' }),
    ...overrides,
  }
}

const CELTIC = { spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' }

describe('purchase service edge cases (T-900b)', () => {
  it('concurrent double-tap purchase creates one order and unlocks once', async () => {
    const fake = makePurchaseDb()
    const keys: string[] = []
    const gateway = makeGateway({
      placeOrder: vi.fn(async (request: PlaceOrderRequest) => {
        keys.push(request.idempotencyKey)
        return { ok: true, reference: 'demo' }
      }),
    })
    const service = new PurchaseService(fake.db, gateway, 'u1')

    const results = await Promise.all([service.purchase(CELTIC), service.purchase(CELTIC)])

    expect(results.map((r) => r.status)).toEqual(['unlocked', 'unlocked'])
    expect(fake.orders).toHaveLength(1)
    expect(fake.entitlements.has('celtic-cross')).toBe(true)
    expect(keys).toEqual(['u1:celtic-cross', 'u1:celtic-cross'])
  })

  it('offline: a rejected gateway returns a readable error, no order and no entitlement', async () => {
    const fake = makePurchaseDb()
    const gateway = makeGateway({
      placeOrder: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
    })
    const service = new PurchaseService(fake.db, gateway, 'u1')

    expect(await service.purchase(CELTIC)).toEqual({ status: 'error', error: 'Failed to fetch' })
    expect(fake.orders).toHaveLength(0)
    expect(fake.entitlements.size).toBe(0)
  })

  it('gateway failure without a message uses a readable fallback and writes nothing', async () => {
    const fake = makePurchaseDb()
    const gateway = makeGateway({
      placeOrder: vi.fn().mockResolvedValue({ ok: false, reference: '' }),
    })
    const service = new PurchaseService(fake.db, gateway, 'u1')

    expect(await service.purchase(CELTIC)).toEqual({ status: 'error', error: 'payment-failed' })
    expect(fake.orders).toHaveLength(0)
    expect(fake.entitlements.size).toBe(0)
  })

  it('an unknown spread key unlocks only that key (no over-grant)', async () => {
    const fake = makePurchaseDb()
    const service = new PurchaseService(fake.db, makeGateway(), 'u1')

    const result = await service.purchase({
      spreadKey: 'mystery-spread',
      amount: 10,
      currency: 'RUB',
    })

    expect(result.status).toBe('unlocked')
    expect(await service.isUnlocked('mystery-spread')).toBe(true)
    expect(await service.isUnlocked('celtic-cross')).toBe(false)
  })

  it('a large decimal amount is passed to gateway and stored unchanged', async () => {
    const fake = makePurchaseDb()
    const amounts: number[] = []
    const gateway = makeGateway({
      placeOrder: vi.fn(async (request: PlaceOrderRequest) => {
        amounts.push(request.amount)
        return { ok: true, reference: 'demo' }
      }),
    })
    const service = new PurchaseService(fake.db, gateway, 'u1')

    const result = await service.purchase({
      spreadKey: 'celtic-cross',
      amount: 999999.99,
      currency: 'RUB',
    })

    expect(result.status).toBe('unlocked')
    expect(amounts).toEqual([999999.99])
    expect(fake.orders[0].amount).toBe(999999.99)
    expect(fake.orders[0].currency).toBe('RUB')
  })

  it('idempotency keys are deterministic per user+spread and differ across users/spreads', async () => {
    const fakeU1 = makePurchaseDb()
    const fakeU2 = makePurchaseDb()
    const serviceU1 = new PurchaseService(fakeU1.db, makeGateway(), 'u1')
    const serviceU2 = new PurchaseService(fakeU2.db, makeGateway(), 'u2')

    await serviceU1.purchase(CELTIC)
    await serviceU2.purchase(CELTIC)

    expect(fakeU1.orders[0].idempotencyKey).toBe('u1:celtic-cross')
    expect(fakeU2.orders[0].idempotencyKey).toBe('u2:celtic-cross')
    expect(serviceU1.idempotencyKey('celtic-cross')).toBe('u1:celtic-cross')
    expect(serviceU1.idempotencyKey('three-card')).toBe('u1:three-card')
    expect(serviceU1.idempotencyKey('celtic-cross')).not.toBe(
      serviceU2.idempotencyKey('celtic-cross'),
    )
  })
})

// ---------------------------------------------------------------------------
// weekly
// ---------------------------------------------------------------------------

function makeWeeklyDb() {
  const claims: WeeklyClaim[] = []
  const state = { insertCalls: 0 }
  const db: WeeklyDb = {
    async findClaim(weekStart) {
      return claims.find((claim) => claim.weekStart === weekStart) ?? null
    },
    async insertClaim(input) {
      state.insertCalls += 1
      const existing = claims.find((claim) => claim.weekStart === input.weekStart)
      if (existing) return { claim: existing, conflict: true }
      const claim: WeeklyClaim = { weekStart: input.weekStart, spreadKey: input.spreadKey }
      claims.push(claim)
      return { claim }
    },
  }
  return { db, claims, state }
}

const MODE_A: WeeklyConfig = { mode: 'spread_of_week', spreadOfWeek: 'celtic-cross' }
const WED = new Date('2026-12-16T10:00:00Z')

describe('weekly service edge cases (T-900b)', () => {
  it('two concurrent claims for the same week yield one claimed and one blocked', async () => {
    const { db, claims, state } = makeWeeklyDb()
    const service = new WeeklyService(db, MODE_A, () => WED)

    const results = await Promise.all([service.claim('celtic-cross'), service.claim('celtic-cross')])

    expect(results.map((r) => r.status).sort()).toEqual(['blocked', 'claimed'])
    const blocked = results.find((r) => r.status === 'blocked')
    expect(blocked).toMatchObject({
      reason: 'already-claimed',
      nextResetAt: '2026-12-21T00:00:00.000Z',
    })
    expect(claims).toEqual([{ weekStart: '2026-12-14', spreadKey: 'celtic-cross' }])
    expect(state.insertCalls).toBe(2)
  })

  it('a configured week boundary (Sunday 03:00 UTC) is applied by the service', async () => {
    const { db } = makeWeeklyDb()
    const boundary = { weekday: 0, hour: 3 }
    const service = new WeeklyService(
      db,
      { ...MODE_A, boundary },
      () => new Date('2026-12-20T02:00:00Z'),
    )

    expect(await service.claim('celtic-cross')).toEqual({
      status: 'claimed',
      weekStart: '2026-12-13',
      nextResetAt: '2026-12-20T03:00:00.000Z',
    })
  })

  it('an empty spread key is not eligible in spread-of-the-week mode', async () => {
    const { db, state } = makeWeeklyDb()
    const service = new WeeklyService(db, MODE_A, () => WED)

    expect(await service.getFreeState('')).toEqual({ status: 'not-eligible' })
    expect(await service.claim('')).toMatchObject({ status: 'blocked', reason: 'not-eligible' })
    expect(state.insertCalls).toBe(0)
  })

  it('a spent week becomes available again at the exact boundary instant', async () => {
    const { db, claims } = makeWeeklyDb()
    claims.push({ weekStart: '2026-12-14', spreadKey: 'three-card' })
    let now = new Date('2026-12-20T23:59:59.999Z')
    const service = new WeeklyService(
      db,
      { mode: 'any_spread', spreadOfWeek: null },
      () => now,
    )

    expect(await service.getFreeState('single-pull')).toEqual({
      status: 'spent',
      nextResetAt: '2026-12-21T00:00:00.000Z',
    })

    now = new Date('2026-12-21T00:00:00.000Z')
    expect(await service.getFreeState('single-pull')).toEqual({ status: 'available' })
    expect(await service.claim('single-pull')).toMatchObject({
      status: 'claimed',
      weekStart: '2026-12-21',
    })
  })
})

// ---------------------------------------------------------------------------
// week boundary math
// ---------------------------------------------------------------------------

describe('week boundary math edge cases (T-900b)', () => {
  it('crosses a year boundary correctly', () => {
    const newYear = new Date('2027-01-01T12:00:00Z')
    expect(weekStartIso(newYear)).toBe('2026-12-28')
    expect(nextWeekResetIso(newYear)).toBe('2027-01-04T00:00:00.000Z')
  })

  it('one millisecond before Monday 00:00 UTC stays in the old week', () => {
    const before = new Date('2026-12-20T23:59:59.999Z')
    expect(weekStartIso(before)).toBe('2026-12-14')
    expect(nextWeekResetIso(before)).toBe('2026-12-21T00:00:00.000Z')

    const at = new Date('2026-12-21T00:00:00.000Z')
    expect(weekStartIso(at)).toBe('2026-12-21')
    expect(nextWeekResetIso(at)).toBe('2026-12-28T00:00:00.000Z')
  })

  it('handles a leap-day week (2028-02-29) and month rollover', () => {
    const leapDay = new Date('2028-02-29T10:00:00Z')
    expect(weekStartIso(leapDay)).toBe('2028-02-28')
    expect(nextWeekResetIso(leapDay)).toBe('2028-03-06T00:00:00.000Z')
  })
})

// ---------------------------------------------------------------------------
// stars
// ---------------------------------------------------------------------------

function makeStarsDb(startBalance = 0) {
  let balance = startBalance
  const ledger: StarLedgerEntry[] = []
  const state = { applyCalls: 0 }
  const db: StarsDb = {
    async selectBalance() {
      return { balance }
    },
    async selectLedger() {
      return { rows: [...ledger] }
    },
    async applyChange(change) {
      state.applyCalls += 1
      balance = change.balanceAfter
      ledger.push({
        delta: change.delta,
        balanceAfter: change.balanceAfter,
        reason: change.reason,
        createdAt: change.createdAt,
      })
      return {}
    },
  }
  return { db, ledger, state }
}

describe('stars service edge cases (T-900b)', () => {
  it('adjust rejects fractional, NaN, Infinity and non-number values without writing', async () => {
    const bad: unknown[] = [0.5, -0.5, 1.5, NaN, Infinity, -Infinity, '5', null, undefined]
    for (const delta of bad) {
      const { db, ledger, state } = makeStarsDb(10)
      const service = new StarsService(db)
      expect(await service.adjust(delta as number)).toEqual({ error: 'invalid-amount' })
      expect(state.applyCalls).toBe(0)
      expect(ledger).toHaveLength(0)
    }
  })

  it('issue rejects NaN, Infinity and non-number values without writing', async () => {
    const bad: unknown[] = [NaN, Infinity, -Infinity, '5', null, undefined, {}]
    for (const amount of bad) {
      const { db, state } = makeStarsDb(10)
      const service = new StarsService(db)
      expect(await service.issue(amount as number)).toEqual({ error: 'invalid-amount' })
      expect(state.applyCalls).toBe(0)
    }
  })

  it('handles a large balance without rounding drift', async () => {
    const { db, ledger } = makeStarsDb(2_000_000_000)
    const service = new StarsService(db, () => '2026-12-18T12:00:00Z')

    expect(await service.adjust(-1, 'correction')).toEqual({ balance: 1_999_999_999 })
    expect(ledger).toHaveLength(1)
    expect(ledger[0]).toMatchObject({ delta: -1, balanceAfter: 1_999_999_999 })
  })

  it('an empty ledger returns an empty list (empty state)', async () => {
    const { db } = makeStarsDb(0)
    expect(await new StarsService(db).getLedger()).toEqual({ rows: [] })
  })

  it('a rejected adjustment writes no negative entry; later changes still apply', async () => {
    const { db, ledger } = makeStarsDb(2)
    const service = new StarsService(db, () => '2026-12-18T12:00:00Z')

    expect(await service.adjust(-5)).toEqual({ error: 'insufficient-stars', balance: 2 })
    expect(ledger).toHaveLength(0)
    expect(await service.issue(3)).toEqual({ balance: 5 })
    expect(ledger).toEqual([
      { delta: 3, balanceAfter: 5, reason: '', createdAt: '2026-12-18T12:00:00Z' },
    ])
  })

  it('a balance read error during adjust writes nothing', async () => {
    const { db, state } = makeStarsDb(10)
    const broken: StarsDb = {
      ...db,
      selectBalance: async () => ({ balance: 0, error: 'offline' }),
    }
    const service = new StarsService(broken)

    expect(await service.adjust(-1)).toEqual({ error: 'offline' })
    expect(state.applyCalls).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// roles / guest defaults
// ---------------------------------------------------------------------------

describe('roles and guest-role edge cases (T-900b)', () => {
  it('role catalog has no duplicates and staff roles are a subset', () => {
    expect(new Set(ALL_ROLES).size).toBe(ALL_ROLES.length)
    for (const role of STAFF_ROLES) expect(ALL_ROLES).toContain(role)
  })

  it('normalizeRole rejects null, blanks, wrong case, whitespace, non-strings and huge strings', () => {
    const bad: unknown[] = [
      null,
      '',
      '   ',
      'OWNER',
      ' owner',
      'owner ',
      'owner\n',
      'x'.repeat(10_000),
      true,
      false,
      0,
      1,
      {},
      [],
      ['owner'],
    ]
    for (const raw of bad) expect(normalizeRole(raw)).toBeNull()
  })

  it('isStaff fails closed for unknown, wrong-case and malformed values', () => {
    const bad: unknown[] = [
      'user',
      'OWNER',
      'Admin',
      'admin ',
      '',
      'guest',
      null,
      undefined,
      1,
      {},
      [],
    ]
    for (const value of bad) expect(isStaff(value as Role)).toBe(false)
  })

  it('guestRoleApi and a failed lookup both fail closed as non-staff', async () => {
    const first = await guestRoleApi.getRole()
    const second = await guestRoleApi.getRole()
    expect(first).toEqual({ role: null })
    expect(second).toEqual({ role: null })
    expect(isStaff(first.role)).toBe(false)

    const db: RoleDb = { selectRole: async () => ({ role: null, error: 'offline' }) }
    const result = await new RoleService(db).getRole()
    expect(result).toEqual({ role: null, error: 'offline' })
    expect(isStaff(result.role)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// theme api (adapter used by the theme provider)
// ---------------------------------------------------------------------------

interface ThemeHandlers {
  user?: { id?: string } | null
  userThrows?: Error
  select?: () => Promise<{ data: unknown; error: { message: string } | null }>
  update?: () => Promise<{ data: unknown; error: { message: string } | null }>
}

function makeThemeClient(handlers: ThemeHandlers = {}) {
  const getUser = vi.fn(async () => {
    if (handlers.userThrows) throw handlers.userThrows
    return {
      data: { user: 'user' in handlers ? handlers.user : { id: 'u1' } },
      error: null,
    }
  })
  const maybeSingle = vi.fn(
    handlers.select ?? (async () => ({ data: { theme: 'dark' }, error: null })),
  )
  const eqSelect = vi.fn().mockReturnValue({ maybeSingle })
  const select = vi.fn().mockReturnValue({ eq: eqSelect })
  const eqUpdate = vi.fn(handlers.update ?? (async () => ({ data: null, error: null })))
  const update = vi.fn().mockReturnValue({ eq: eqUpdate })
  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select, update }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { auth: { getUser }, from } as unknown as SupabaseClient
  return { client, getUser, from, update, eqUpdate }
}

describe('theme api edge cases (T-900b)', () => {
  it('setTheme rejects wrong input types without touching auth or db', async () => {
    const bad: unknown[] = [null, undefined, '', 'DARK', 'blue', 0, {}, []]
    for (const theme of bad) {
      const m = makeThemeClient()
      const api = createSupabaseThemeApi(m.client)
      expect(await api.setTheme(theme as never)).toEqual({ error: 'invalid-theme' })
      expect(m.getUser).not.toHaveBeenCalled()
      expect(m.from).not.toHaveBeenCalled()
    }
  })

  it('getTheme treats an incomplete user (missing id) as not signed in', async () => {
    const m = makeThemeClient({ user: {} })
    const result = await createSupabaseThemeApi(m.client).getTheme()
    expect(result.error).toBeTruthy()
    expect(m.from).not.toHaveBeenCalled()
  })

  it('offline: a rejected getUser returns readable errors instead of throwing', async () => {
    const m = makeThemeClient({ userThrows: new Error('Failed to fetch') })
    const api = createSupabaseThemeApi(m.client)
    expect(await api.getTheme()).toEqual({ error: 'Failed to fetch' })
    expect(await api.setTheme('dark')).toEqual({ error: 'Failed to fetch' })
    expect(m.update).not.toHaveBeenCalled()
  })

  it('offline: rejected profile select/update calls return readable errors', async () => {
    const read = makeThemeClient({
      select: async () => {
        throw new Error('socket closed')
      },
    })
    expect(await createSupabaseThemeApi(read.client).getTheme()).toEqual({
      error: 'socket closed',
    })

    const write = makeThemeClient({
      update: async () => {
        throw new Error('socket closed')
      },
    })
    expect(await createSupabaseThemeApi(write.client).setTheme('light')).toEqual({
      error: 'socket closed',
    })
  })

  it('getTheme maps null/empty stored themes to no theme', async () => {
    for (const stored of [null, undefined, '']) {
      const m = makeThemeClient({
        select: async () => ({ data: { theme: stored }, error: null }),
      })
      expect(await createSupabaseThemeApi(m.client).getTheme()).toEqual({})
    }
  })
})
