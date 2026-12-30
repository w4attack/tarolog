import type { Role } from '../roles'
import type { PriceCurrency } from './pricingAdmin'
import { PRICE_CURRENCIES, MAX_PRICE_AMOUNT } from './pricingAdmin'

export type PlanPeriod = 'month' | 'year' | 'forever'
export const PLAN_PERIODS: readonly PlanPeriod[] = ['month', 'year', 'forever']
export const SUBSCRIPTION_PLANS_CONFIG_KEY = 'subscription_plans'
export const MAX_PLAN_NAME_LENGTH = 60
export const MAX_PLANS = 20

const SAVE_ROLES: readonly Role[] = ['owner', 'admin']

export interface SubscriptionPlan {
  id: string
  name: string
  amount: number
  currency: PriceCurrency
  period: PlanPeriod
}

export interface SubscriptionPlansDb {
  selectAppConfig(key: string): Promise<{ value: unknown; error?: string }>
  upsertAppConfig(key: string, value: unknown): Promise<{ error?: string }>
}

export interface SubscriptionPlansApi {
  list(): Promise<{ plans: SubscriptionPlan[]; error?: string }>
  save(
    plans: SubscriptionPlan[],
    role?: Role | null,
  ): Promise<{ ok: true; plans: SubscriptionPlan[] } | { ok: false; error: string }>
}

function isCurrency(value: unknown): value is PriceCurrency {
  return typeof value === 'string' && (PRICE_CURRENCIES as readonly string[]).includes(value)
}

function isPeriod(value: unknown): value is PlanPeriod {
  return value === 'month' || value === 'year' || value === 'forever'
}

export function planId(seed = Date.now()): string {
  return `plan_${seed.toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/** Reads stored plans, dropping malformed entries (older or hand-edited config). */
export function parseStoredPlans(raw: unknown): SubscriptionPlan[] {
  if (!Array.isArray(raw)) return []
  const result: SubscriptionPlan[] = []
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name.trim() : ''
    const amount = typeof obj.amount === 'number' ? obj.amount : Number(obj.amount)
    if (!name || !Number.isFinite(amount) || amount < 0 || amount > MAX_PRICE_AMOUNT) continue
    if (!isCurrency(obj.currency) || !isPeriod(obj.period)) continue
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : planId()
    result.push({
      id,
      name: name.slice(0, MAX_PLAN_NAME_LENGTH),
      amount: Math.round(amount * 100) / 100,
      currency: obj.currency,
      period: obj.period,
    })
    if (result.length >= MAX_PLANS) break
  }
  return result
}

export function validatePlans(input: unknown): SubscriptionPlan[] | null {
  if (!Array.isArray(input) || input.length > MAX_PLANS) return null
  const plans: SubscriptionPlan[] = []
  const ids = new Set<string>()
  for (const item of input) {
    if (item === null || typeof item !== 'object') return null
    const obj = item as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name.trim() : ''
    if (!name || name.length > MAX_PLAN_NAME_LENGTH) return null
    const amount = typeof obj.amount === 'number' ? obj.amount : Number(obj.amount)
    if (!Number.isFinite(amount) || amount < 0 || amount > MAX_PRICE_AMOUNT) return null
    if (!isCurrency(obj.currency) || !isPeriod(obj.period)) return null
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : planId()
    if (ids.has(id)) return null
    ids.add(id)
    plans.push({ id, name, amount: Math.round(amount * 100) / 100, currency: obj.currency, period: obj.period })
  }
  return plans
}

export class SubscriptionPlansService implements SubscriptionPlansApi {
  constructor(
    private db: SubscriptionPlansDb,
    private defaultRole: Role | null = null,
  ) {}

  async list(): Promise<{ plans: SubscriptionPlan[]; error?: string }> {
    const result = await this.db.selectAppConfig(SUBSCRIPTION_PLANS_CONFIG_KEY)
    if (result.error) return { plans: [], error: result.error }
    return { plans: parseStoredPlans(result.value) }
  }

  async save(
    plans: SubscriptionPlan[],
    role: Role | null = this.defaultRole,
  ): Promise<{ ok: true; plans: SubscriptionPlan[] } | { ok: false; error: string }> {
    if (!role || !(SAVE_ROLES as readonly string[]).includes(role)) {
      return { ok: false, error: 'forbidden' }
    }
    const valid = validatePlans(plans)
    if (!valid) return { ok: false, error: 'invalid-input' }
    const result = await this.db.upsertAppConfig(SUBSCRIPTION_PLANS_CONFIG_KEY, valid)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, plans: valid }
  }
}
