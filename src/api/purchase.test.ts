import { describe, it, expect, vi } from 'vitest'
import { PurchaseService, type Order, type PurchaseDb } from './purchase'
import type { PaymentGateway } from './gateway'

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    spreadKey: 'celtic-cross',
    amount: 199,
    currency: 'RUB',
    status: 'paid',
    idempotencyKey: 'u1:celtic-cross',
    createdAt: '2026-12-16T10:00:00Z',
    ...overrides,
  }
}

interface FakeDbOptions {
  entitled?: boolean
  orderConflict?: Order
  insertOrderError?: string
  insertEntitlementError?: string
}

function makeFakeDb(options: FakeDbOptions = {}) {
  const orders: Order[] = []
  let entitlements = options.entitled ? new Set(['celtic-cross']) : new Set<string>()
  const db: PurchaseDb = {
    async findOrder(key) {
      return orders.find((o) => o.idempotencyKey === key) ?? null
    },
    async insertOrder(input) {
      if (options.insertOrderError) return { error: options.insertOrderError }
      if (options.orderConflict) {
        orders.push(options.orderConflict)
        return { order: options.orderConflict, conflict: true }
      }
      const existing = orders.find((o) => o.idempotencyKey === input.idempotencyKey)
      if (existing) return { order: existing, conflict: true }
      const order = makeOrder({
        id: `o${orders.length + 1}`,
        spreadKey: input.spreadKey,
        amount: input.amount,
        currency: input.currency,
        idempotencyKey: input.idempotencyKey,
      })
      orders.push(order)
      return { order }
    },
    async hasEntitlement(spreadKey) {
      return entitlements.has(spreadKey)
    },
    async insertEntitlement(spreadKey) {
      if (options.insertEntitlementError) return { error: options.insertEntitlementError }
      entitlements.add(spreadKey)
      return {}
    },
  }
  return {
    db,
    orders,
    ordersOf: () => orders,
    isEntitled: (key: string) => entitlements.has(key),
  }
}

function makeGateway(overrides: Partial<PaymentGateway> = {}): PaymentGateway {
  return {
    placeOrder: vi.fn().mockResolvedValue({ ok: true, reference: 'demo-ref' }),
    ...overrides,
  }
}

describe('purchase service (T-033)', () => {
  it('records one order and grants the entitlement (AC-7.1)', async () => {
    const fake = makeFakeDb()
    const gateway = makeGateway()
    const service = new PurchaseService(fake.db, gateway, 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result.status).toBe('unlocked')
    expect(fake.ordersOf()).toHaveLength(1)
    expect(fake.ordersOf()[0]).toMatchObject({
      spreadKey: 'celtic-cross',
      amount: 199,
      currency: 'RUB',
      status: 'paid',
      idempotencyKey: 'u1:celtic-cross',
    })
    expect(fake.isEntitled('celtic-cross')).toBe(true)
    expect(gateway.placeOrder).toHaveBeenCalledWith({
      spreadKey: 'celtic-cross',
      amount: 199,
      currency: 'RUB',
      idempotencyKey: 'u1:celtic-cross',
    })
  })

  it('double-tap buy produces a single order', async () => {
    const fake = makeFakeDb()
    const gateway = makeGateway()
    const service = new PurchaseService(fake.db, gateway, 'u1')
    const input = { spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' }

    const first = await service.purchase(input)
    const second = await service.purchase(input)

    expect(first.status).toBe('unlocked')
    expect(second.status).toBe('unlocked')
    expect(fake.ordersOf()).toHaveLength(1)
  })

  it('an unlocked spread is not asked to buy again (AC-7.2)', async () => {
    const fake = makeFakeDb({ entitled: true })
    const gateway = makeGateway()
    const service = new PurchaseService(fake.db, gateway, 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result.status).toBe('unlocked')
    expect(fake.ordersOf()).toHaveLength(0)
    expect(gateway.placeOrder).not.toHaveBeenCalled()
  })

  it('isUnlocked reflects the entitlement state', async () => {
    const fake = makeFakeDb()
    const service = new PurchaseService(fake.db, makeGateway(), 'u1')
    expect(await service.isUnlocked('celtic-cross')).toBe(false)
    await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })
    expect(await service.isUnlocked('celtic-cross')).toBe(true)
  })

  it('gateway failure records no order', async () => {
    const fake = makeFakeDb()
    const gateway = makeGateway({
      placeOrder: vi.fn().mockResolvedValue({ ok: false, reference: '', error: 'gateway-down' }),
    })
    const service = new PurchaseService(fake.db, gateway, 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result).toEqual({ status: 'error', error: 'gateway-down' })
    expect(fake.ordersOf()).toHaveLength(0)
    expect(fake.isEntitled('celtic-cross')).toBe(false)
  })

  it('a racing duplicate order (unique violation) still unlocks exactly once', async () => {
    const existing = makeOrder()
    const fake = makeFakeDb({ orderConflict: existing })
    const service = new PurchaseService(fake.db, makeGateway(), 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result.status).toBe('unlocked')
    expect(fake.ordersOf()).toHaveLength(1)
    expect(fake.isEntitled('celtic-cross')).toBe(true)
  })

  it('db errors surface as an error result and grant nothing', async () => {
    const fake = makeFakeDb({ insertOrderError: 'insert denied' })
    const service = new PurchaseService(fake.db, makeGateway(), 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result).toEqual({ status: 'error', error: 'insert denied' })
    expect(fake.isEntitled('celtic-cross')).toBe(false)
  })

  it('entitlement grant failure surfaces as an error result', async () => {
    const fake = makeFakeDb({ insertEntitlementError: 'grant denied' })
    const service = new PurchaseService(fake.db, makeGateway(), 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result).toEqual({ status: 'error', error: 'grant denied' })
    expect(fake.ordersOf()).toHaveLength(1)
  })
})
