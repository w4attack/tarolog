import { describe, it, expect } from 'vitest'
import {
  MAX_PLANS,
  SubscriptionPlansService,
  parseStoredPlans,
  validatePlans,
  type SubscriptionPlan,
  type SubscriptionPlansDb,
} from './subscriptionPlans'

const plan: SubscriptionPlan = {
  id: 'p1',
  name: 'Месяц',
  amount: 299,
  currency: 'RUB',
  period: 'month',
}

function memoryDb(initial: unknown): SubscriptionPlansDb & { value: unknown } {
  const db = {
    value: initial,
    async selectAppConfig() {
      return { value: db.value }
    },
    async upsertAppConfig(_key: string, value: unknown) {
      db.value = value
      return {}
    },
  }
  return db
}

describe('subscription plans (FR-15 extension)', () => {
  it('parses valid plans and drops malformed rows', () => {
    const parsed = parseStoredPlans([
      plan,
      { id: 'bad', name: '', amount: 10, currency: 'RUB', period: 'month' },
      { id: 'bad2', name: 'Year', amount: -1, currency: 'RUB', period: 'year' },
      { id: 'bad3', name: 'Year', amount: 10, currency: 'XYZ', period: 'year' },
      'nope',
      null,
    ])
    expect(parsed).toEqual([plan])
    expect(parseStoredPlans(null)).toEqual([])
    expect(parseStoredPlans({})).toEqual([])
  })

  it('validates plans: unknown currency/period, empty name, bad amount, too many', () => {
    expect(validatePlans([plan])).toEqual([plan])
    expect(validatePlans([{ ...plan, currency: 'GBP' }])).toBeNull()
    expect(validatePlans([{ ...plan, period: 'week' }])).toBeNull()
    expect(validatePlans([{ ...plan, name: '  ' }])).toBeNull()
    expect(validatePlans([{ ...plan, amount: Number.NaN }])).toBeNull()
    expect(validatePlans([{ ...plan, amount: 2_000_000 }])).toBeNull()
    expect(validatePlans(Array.from({ length: MAX_PLANS + 1 }, (_, i) => ({ ...plan, id: `p${i}` })))).toBeNull()
  })

  it('owner/admin can add, edit and delete plans; others are forbidden', async () => {
    const db = memoryDb(null)
    const service = new SubscriptionPlansService(db, 'owner')
    expect(await service.list()).toEqual({ plans: [] })
    const saved = await service.save([plan])
    expect(saved).toEqual({ ok: true, plans: [plan] })
    expect(db.value).toEqual([plan])

    const two = [plan, { ...plan, id: 'p2', name: 'Год', amount: 2490, period: 'year' as const }]
    expect((await service.save(two, 'admin')).ok).toBe(true)
    expect(await service.list()).toEqual({ plans: two })

    expect((await service.save([plan], 'moderator')).ok).toBe(false)
    expect((await service.save([plan], 'user')).ok).toBe(false)
    expect((await service.save([plan], null)).ok).toBe(false)
    expect(await service.save([{ ...plan, period: 'week' as never }], 'owner')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
