import { describe, it, expect } from 'vitest'
import { ALL_ROLES, STAFF_ROLES, type Role } from '../roles'
import {
  GrantsAdminService,
  type GrantEntitlementInput,
  type GrantTransactionInput,
  type GrantsAdminDb,
} from './grantsAdmin'

const NOW = '2026-12-18T10:00:00.000Z'

interface FakeDb {
  db: GrantsAdminDb
  entitlements: Map<string, GrantEntitlementInput>
  rows: GrantEntitlementInput[]
  txns: GrantTransactionInput[]
  hasCalls: string[]
  insertCalls: GrantEntitlementInput[]
  appendCalls: GrantTransactionInput[]
}

function makeFakeDb(
  options: {
    unlocked?: Array<{ userId: string; spreadKey: string }>
    hasError?: string
    insertError?: string
    appendError?: string
    forceExistingOnInsert?: boolean
  } = {},
): FakeDb {
  const { unlocked = [], hasError, insertError, appendError, forceExistingOnInsert } = options
  const entitlements = new Map<string, GrantEntitlementInput>()
  for (const item of unlocked) {
    entitlements.set(`${item.userId}:${item.spreadKey}`, {
      userId: item.userId,
      spreadKey: item.spreadKey,
      staffId: 'seed',
      createdAt: NOW,
    })
  }
  const rows: GrantEntitlementInput[] = []
  const txns: GrantTransactionInput[] = []
  const hasCalls: string[] = []
  const insertCalls: GrantEntitlementInput[] = []
  const appendCalls: GrantTransactionInput[] = []

  const db: GrantsAdminDb = {
    async hasEntitlement(userId, spreadKey) {
      const key = `${userId}:${spreadKey}`
      hasCalls.push(key)
      if (hasError) return { has: false, error: hasError }
      return { has: entitlements.has(key) }
    },
    async insertGrantEntitlement(input) {
      insertCalls.push(input)
      if (insertError) return { created: false, error: insertError }
      const key = `${input.userId}:${input.spreadKey}`
      if (forceExistingOnInsert || entitlements.has(key)) return { created: false }
      entitlements.set(key, input)
      rows.push(input)
      return { created: true }
    },
    async appendTransaction(input) {
      appendCalls.push(input)
      if (appendError) return { error: appendError }
      txns.push(input)
      return {}
    },
  }
  return { db, entitlements, rows, txns, hasCalls, insertCalls, appendCalls }
}

describe('grantsAdmin service (T-053, FR-12, FR-16)', () => {
  it('grants a spread: entitlement + one transaction_log entry with staff and timestamp', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'support', () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
    })
    expect(result).toEqual({ status: 'granted' })
    expect(fake.rows).toHaveLength(1)
    expect(fake.rows[0]).toEqual({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      createdAt: NOW,
    })
    expect(fake.txns).toHaveLength(1)
    expect(fake.txns[0]).toEqual({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      type: 'grant',
      subject: 'celtic-cross',
      createdAt: NOW,
    })
  })

  it('records meta on the transaction when provided', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'three-card',
      staffId: 'staff-2',
      meta: { reason: 'support-case' },
    })
    expect(result).toEqual({ status: 'granted' })
    expect(fake.txns[0].meta).toEqual({ reason: 'support-case' })
  })

  it('is idempotent when the user already has the entitlement (any source)', async () => {
    const fake = makeFakeDb({ unlocked: [{ userId: 'user-1', spreadKey: 'celtic-cross' }] })
    const service = new GrantsAdminService(fake.db, 'owner', () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'owner-1',
    })
    expect(result).toEqual({ status: 'already-unlocked' })
    expect(fake.insertCalls).toHaveLength(0)
    expect(fake.rows).toHaveLength(0)
    expect(fake.txns).toHaveLength(0)
  })

  it('returns already-unlocked and logs nothing when insert reports an existing row', async () => {
    const fake = makeFakeDb({ forceExistingOnInsert: true })
    const service = new GrantsAdminService(fake.db, 'owner', () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'owner-1',
    })
    expect(result).toEqual({ status: 'already-unlocked' })
    expect(fake.rows).toHaveLength(0)
    expect(fake.txns).toHaveLength(0)
  })

  it('concurrent double-tap yields one entitlement row and one transaction row', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'moderator', () => NOW)
    const input = { userId: 'user-1', spreadKey: 'horseshoe', staffId: 'mod-1' }
    const results = await Promise.all([service.grantSpread(input), service.grantSpread(input)])
    const statuses = results.map((r) => r.status).sort()
    expect(statuses).toEqual(['already-unlocked', 'granted'])
    expect(fake.rows).toHaveLength(1)
    expect(fake.txns).toHaveLength(1)
    expect(fake.insertCalls).toHaveLength(2)
  })

  it('refuses guests and plain users without touching the DB', async () => {
    const fake = makeFakeDb()
    const guestService = new GrantsAdminService(fake.db, null, () => NOW)
    const userService = new GrantsAdminService(fake.db, 'user', () => NOW)
    const input = { userId: 'user-1', spreadKey: 'celtic-cross', staffId: 'x' }
    expect(await guestService.grantSpread(input)).toEqual({ status: 'error', error: 'forbidden' })
    expect(await userService.grantSpread(input)).toEqual({ status: 'error', error: 'forbidden' })
    expect(fake.hasCalls).toHaveLength(0)
    expect(fake.insertCalls).toHaveLength(0)
    expect(fake.appendCalls).toHaveLength(0)
  })

  it.each(STAFF_ROLES)('allows staff role %s to grant', async (role: Role) => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, role, () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'single-pull',
      staffId: 'staff-1',
    })
    expect(result).toEqual({ status: 'granted' })
    expect(fake.rows).toHaveLength(1)
    expect(fake.txns).toHaveLength(1)
  })

  it('all roles list contains non-staff user role', () => {
    expect(ALL_ROLES).toContain('user')
    expect(STAFF_ROLES).not.toContain('user')
  })

  it('rejects empty or whitespace userId', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
    for (const userId of ['', '   ']) {
      const result = await service.grantSpread({
        userId,
        spreadKey: 'celtic-cross',
        staffId: 'staff-1',
      })
      expect(result).toEqual({ status: 'error', error: 'invalid-user' })
    }
    expect(fake.hasCalls).toHaveLength(0)
  })

  it('rejects empty or unknown spreadKey', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
    for (const spreadKey of ['', '   ', 'unknown-spread']) {
      const result = await service.grantSpread({
        userId: 'user-1',
        spreadKey,
        staffId: 'staff-1',
      })
      expect(result).toEqual({ status: 'error', error: 'invalid-spread' })
    }
    expect(fake.hasCalls).toHaveLength(0)
  })

  it('rejects a missing staffId', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
    const result = await service.grantSpread({ userId: 'user-1', spreadKey: 'celtic-cross', staffId: '  ' })
    expect(result).toEqual({ status: 'error', error: 'missing-staff' })
    expect(fake.hasCalls).toHaveLength(0)
  })

  it('trims input values before storing', async () => {
    const fake = makeFakeDb()
    const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
    const result = await service.grantSpread({
      userId: ' user-1 ',
      spreadKey: ' celtic-cross ',
      staffId: ' staff-1 ',
    })
    expect(result).toEqual({ status: 'granted' })
    expect(fake.rows[0]).toMatchObject({ userId: 'user-1', spreadKey: 'celtic-cross', staffId: 'staff-1' })
  })

  it.each(['card-of-the-day', 'single-pull', 'three-card', 'horseshoe', 'celtic-cross'])(
    'accepts known spread key %s',
    async (spreadKey) => {
      const fake = makeFakeDb()
      const service = new GrantsAdminService(fake.db, 'admin', () => NOW)
      expect(
        await service.grantSpread({ userId: 'user-1', spreadKey, staffId: 'staff-1' }),
      ).toEqual({ status: 'granted' })
    },
  )

  it('surfaces entitlement lookup, insert and log errors', async () => {
    const lookupFake = makeFakeDb({ hasError: 'lookup-failed' })
    expect(
      await new GrantsAdminService(lookupFake.db, 'admin', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'celtic-cross',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'lookup-failed' })
    expect(lookupFake.insertCalls).toHaveLength(0)

    const insertFake = makeFakeDb({ insertError: 'insert-failed' })
    expect(
      await new GrantsAdminService(insertFake.db, 'admin', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'celtic-cross',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'insert-failed' })
    expect(insertFake.appendCalls).toHaveLength(0)

    const appendFake = makeFakeDb({ appendError: 'log-failed' })
    expect(
      await new GrantsAdminService(appendFake.db, 'admin', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'celtic-cross',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'log-failed' })
  })
})
