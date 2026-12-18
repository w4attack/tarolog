import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseGrantsAdminDb } from './supabase-grants-admin'
import { GrantsAdminService } from './grantsAdmin'

interface DbError {
  message: string
  code?: string
}

interface Handlers {
  selectEntitlement?: { data: unknown; error: DbError | null }
  insertEntitlement?: { data: unknown; error: DbError | null }
  insertTransaction?: { data: unknown; error: DbError | null }
}

const NOW = '2026-12-18T10:00:00.000Z'

function makeClient(handlers: Handlers) {
  const entLimit = vi
    .fn()
    .mockResolvedValue(handlers.selectEntitlement ?? { data: [], error: null })
  const entEqSpread = vi.fn().mockReturnValue({ limit: entLimit })
  const entEqUser = vi.fn().mockReturnValue({ eq: entEqSpread })
  const entSelect = vi.fn().mockReturnValue({ eq: entEqUser })

  const entInsertSingle = vi.fn().mockResolvedValue(
    handlers.insertEntitlement ?? { data: { spread_key: 'celtic-cross' }, error: null },
  )
  const entInsertSelect = vi.fn().mockReturnValue({ maybeSingle: entInsertSingle })
  const entInsert = vi.fn().mockReturnValue({ select: entInsertSelect })

  const txnInsert = vi
    .fn()
    .mockResolvedValue(handlers.insertTransaction ?? { data: null, error: null })

  const from = vi.fn((table: string) => {
    if (table === 'entitlements') return { select: entSelect, insert: entInsert }
    if (table === 'transaction_log') return { insert: txnInsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return {
    client,
    from,
    entSelect,
    entEqUser,
    entEqSpread,
    entLimit,
    entInsert,
    entInsertSelect,
    entInsertSingle,
    txnInsert,
  }
}

describe('supabase grants admin adapter (T-053)', () => {
  it('hasEntitlement reads any existing entitlement for the user+spread', async () => {
    const m = makeClient({
      selectEntitlement: { data: [{ spread_key: 'celtic-cross' }], error: null },
    })
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.hasEntitlement('user-1', 'celtic-cross')
    expect(m.from).toHaveBeenCalledWith('entitlements')
    expect(m.entSelect).toHaveBeenCalledWith('spread_key')
    expect(m.entEqUser).toHaveBeenCalledWith('user_id', 'user-1')
    expect(m.entEqSpread).toHaveBeenCalledWith('spread_key', 'celtic-cross')
    expect(m.entLimit).toHaveBeenCalledWith(1)
    expect(result).toEqual({ has: true })
  })

  it('hasEntitlement returns false when no row is found', async () => {
    const m = makeClient({ selectEntitlement: { data: [], error: null } })
    const db = createSupabaseGrantsAdminDb(m.client)
    expect(await db.hasEntitlement('user-1', 'celtic-cross')).toEqual({ has: false })
  })

  it('hasEntitlement maps db errors to a readable result', async () => {
    const m = makeClient({
      selectEntitlement: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const db = createSupabaseGrantsAdminDb(m.client)
    expect(await db.hasEntitlement('user-1', 'celtic-cross')).toEqual({
      has: false,
      error: 'permission-denied',
    })
  })

  it('insertGrantEntitlement writes snake_case grant columns with staff as granted_by', async () => {
    const m = makeClient({})
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.insertGrantEntitlement({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      createdAt: NOW,
    })
    expect(m.from).toHaveBeenCalledWith('entitlements')
    expect(m.entInsert).toHaveBeenCalledWith({
      user_id: 'user-1',
      spread_key: 'celtic-cross',
      source: 'grant',
      granted_by: 'staff-1',
      created_at: NOW,
    })
    expect(result).toEqual({ created: true })
  })

  it('insertGrantEntitlement maps a unique violation (23505) to existing, not an error', async () => {
    const m = makeClient({
      insertEntitlement: { data: null, error: { message: 'duplicate key', code: '23505' } },
    })
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.insertGrantEntitlement({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      createdAt: NOW,
    })
    expect(result).toEqual({ created: false })
    expect(result.error).toBeUndefined()
  })

  it('insertGrantEntitlement maps other db errors to readable results', async () => {
    const m = makeClient({
      insertEntitlement: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.insertGrantEntitlement({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      createdAt: NOW,
    })
    expect(result).toEqual({ created: false, error: 'permission-denied' })
  })

  it('insertGrantEntitlement reports a failure when no row is returned', async () => {
    const m = makeClient({ insertEntitlement: { data: null, error: null } })
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.insertGrantEntitlement({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      createdAt: NOW,
    })
    expect(result).toEqual({ created: false, error: 'grant-insert-failed' })
  })

  it('appendTransaction writes the grant log row with subject and staff', async () => {
    const m = makeClient({})
    const db = createSupabaseGrantsAdminDb(m.client)
    const result = await db.appendTransaction({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      type: 'grant',
      subject: 'celtic-cross',
      createdAt: NOW,
    })
    expect(m.from).toHaveBeenCalledWith('transaction_log')
    expect(m.txnInsert).toHaveBeenCalledWith({
      user_id: 'user-1',
      type: 'grant',
      subject: 'celtic-cross',
      staff_id: 'staff-1',
      meta: {},
      created_at: NOW,
    })
    expect(result).toEqual({})
  })

  it('appendTransaction passes custom meta and maps db errors', async () => {
    const ok = makeClient({})
    const db = createSupabaseGrantsAdminDb(ok.client)
    await db.appendTransaction({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      type: 'grant',
      subject: 'celtic-cross',
      createdAt: NOW,
      meta: { reason: 'support-case' },
    })
    expect(ok.txnInsert).toHaveBeenCalledWith(
      expect.objectContaining({ meta: { reason: 'support-case' } }),
    )

    const failing = makeClient({
      insertTransaction: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const db2 = createSupabaseGrantsAdminDb(failing.client)
    expect(
      await db2.appendTransaction({
        userId: 'user-1',
        spreadKey: 'celtic-cross',
        staffId: 'staff-1',
        type: 'grant',
        subject: 'celtic-cross',
        createdAt: NOW,
      }),
    ).toEqual({ error: 'permission-denied' })
  })

  it('service over the adapter grants once and logs once end-to-end', async () => {
    const m = makeClient({})
    const db = createSupabaseGrantsAdminDb(m.client)
    const service = new GrantsAdminService(db, 'support', () => NOW)
    const result = await service.grantSpread({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
    })
    expect(result).toEqual({ status: 'granted' })
    expect(m.entInsert).toHaveBeenCalledTimes(1)
    expect(m.txnInsert).toHaveBeenCalledTimes(1)
  })
})
