import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabasePurchaseDb } from './supabase-purchase'

interface Handlers {
  insertOrder?: { data: unknown; error: { message: string; code?: string } | null }
  findOrder?: { data: unknown; error: { message: string; code?: string } | null }
  selectEntitlement?: { data: unknown; error: { message: string; code?: string } | null }
  insertEntitlement?: { data: unknown; error: { message: string; code?: string } | null }
}

const ORDER_ROW = {
  id: 'o1',
  user_id: 'u1',
  spread_key: 'celtic-cross',
  amount: 199,
  currency_code: 'RUB',
  status: 'paid',
  idempotency_key: 'u1:celtic-cross',
  created_at: '2026-12-16T10:00:00Z',
}

function makeClient(handlers: Handlers) {
  const orderSingle = vi.fn().mockResolvedValue(handlers.insertOrder ?? { data: ORDER_ROW, error: null })
  const orderInsertSelect = vi.fn().mockReturnValue({ single: orderSingle })
  const orderInsert = vi.fn().mockReturnValue({ select: orderInsertSelect })
  const findSingle = vi.fn().mockResolvedValue(handlers.findOrder ?? { data: null, error: null })
  const findEq = vi.fn().mockReturnValue({ maybeSingle: findSingle })
  const orderSelect = vi.fn().mockReturnValue({ eq: findEq })

  const entSelectSingle = vi.fn().mockResolvedValue(handlers.selectEntitlement ?? { data: null, error: null })
  const entSelectEqUser = vi.fn().mockReturnValue({ maybeSingle: entSelectSingle })
  const entSelectEq = vi.fn().mockReturnValue({ eq: entSelectEqUser })
  const entSelect = vi.fn().mockReturnValue({ eq: entSelectEq })
  const entInsertSingle = vi.fn().mockResolvedValue(handlers.insertEntitlement ?? { data: null, error: null })
  const entInsertSelect = vi.fn().mockReturnValue({ maybeSingle: entInsertSingle })
  const entInsert = vi.fn().mockReturnValue({ select: entInsertSelect })

  const from = vi.fn((table: string) => {
    if (table === 'orders') return { insert: orderInsert, select: orderSelect }
    if (table === 'entitlements') return { insert: entInsert, select: entSelect }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return {
    client,
    from,
    orderInsert,
    orderInsertSelect,
    orderSingle,
    findEq,
    findSingle,
    entSelectEq,
    entSelectEqUser,
    entSelectSingle,
    entInsert,
    entInsertSelect,
    entInsertSingle,
  }
}

describe('supabase purchase adapter (T-033)', () => {
  it('insertOrder writes snake_case columns with the idempotency key', async () => {
    const m = makeClient({})
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertOrder({
      spreadKey: 'celtic-cross',
      amount: 199,
      currency: 'RUB',
      idempotencyKey: 'u1:celtic-cross',
      status: 'paid',
    })
    expect(m.from).toHaveBeenCalledWith('orders')
    expect(m.orderInsert).toHaveBeenCalledWith({
      user_id: 'u1',
      spread_key: 'celtic-cross',
      amount: 199,
      currency_code: 'RUB',
      status: 'paid',
      idempotency_key: 'u1:celtic-cross',
    })
    expect(result.error).toBeUndefined()
    expect(result.order).toMatchObject({ id: 'o1', spreadKey: 'celtic-cross', currency: 'RUB' })
    expect(result.conflict).toBeUndefined()
  })

  it('insertOrder on a unique violation fetches the existing order (conflict)', async () => {
    const m = makeClient({
      insertOrder: { data: null, error: { message: 'duplicate key', code: '23505' } },
      findOrder: { data: ORDER_ROW, error: null },
    })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertOrder({
      spreadKey: 'celtic-cross',
      amount: 199,
      currency: 'RUB',
      idempotencyKey: 'u1:celtic-cross',
      status: 'paid',
    })
    expect(m.findEq).toHaveBeenCalledWith('idempotency_key', 'u1:celtic-cross')
    expect(result.conflict).toBe(true)
    expect(result.order).toMatchObject({ id: 'o1', idempotencyKey: 'u1:celtic-cross' })
    expect(result.error).toBeUndefined()
  })

  it('insertOrder surfaces non-conflict db errors', async () => {
    const m = makeClient({ insertOrder: { data: null, error: { message: 'denied', code: '42501' } } })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertOrder({
      spreadKey: 'x',
      amount: 1,
      currency: 'RUB',
      idempotencyKey: 'k',
      status: 'paid',
    })
    expect(result.error).toBe('denied')
    expect(result.order).toBeUndefined()
  })

  it('findOrder selects by idempotency key and maps the row', async () => {
    const m = makeClient({ findOrder: { data: ORDER_ROW, error: null } })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const order = await db.findOrder('u1:celtic-cross')
    expect(m.findEq).toHaveBeenCalledWith('idempotency_key', 'u1:celtic-cross')
    expect(order).toMatchObject({ id: 'o1', spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })
  })

  it('hasEntitlement queries entitlements by spread and maps presence', async () => {
    const m = makeClient({ selectEntitlement: { data: { spread_key: 'celtic-cross' }, error: null } })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    expect(await db.hasEntitlement('celtic-cross')).toBe(true)
    expect(m.from).toHaveBeenCalledWith('entitlements')
    expect(m.entSelectEq).toHaveBeenCalledWith('spread_key', 'celtic-cross')
    expect(m.entSelectEqUser).toHaveBeenCalledWith('user_id', 'u1')

    const empty = makeClient({ selectEntitlement: { data: null, error: null } })
    const db2 = createSupabasePurchaseDb(empty.client, 'u1')
    expect(await db2.hasEntitlement('celtic-cross')).toBe(false)
  })

  it('insertEntitlement writes the purchase grant for the user', async () => {
    const m = makeClient({})
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertEntitlement('celtic-cross')
    expect(m.entInsert).toHaveBeenCalledWith({
      user_id: 'u1',
      spread_key: 'celtic-cross',
      source: 'purchase',
    })
    expect(result.error).toBeUndefined()
  })

  it('insertEntitlement treats a duplicate grant as success', async () => {
    const m = makeClient({
      insertEntitlement: { data: null, error: { message: 'duplicate key', code: '23505' } },
    })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertEntitlement('celtic-cross')
    expect(result.error).toBeUndefined()
  })

  it('insertEntitlement surfaces non-conflict db errors', async () => {
    const m = makeClient({
      insertEntitlement: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const db = createSupabasePurchaseDb(m.client, 'u1')
    const result = await db.insertEntitlement('celtic-cross')
    expect(result.error).toBe('rls denied')
  })
})
