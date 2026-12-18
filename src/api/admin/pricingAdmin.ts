import type { CatalogConfig, Price } from '../../catalog/catalog'
import type { Role } from '../roles'

export type PriceCurrency = 'RUB' | 'USD' | 'EUR'
export const PRICE_CURRENCIES: readonly PriceCurrency[] = ['RUB', 'USD', 'EUR']

export const KNOWN_SPREAD_KEYS = [
  'card-of-the-day',
  'single-pull',
  'three-card',
  'horseshoe',
  'celtic-cross',
] as const
export type SpreadKey = (typeof KNOWN_SPREAD_KEYS)[number]

export type SubscriptionPeriod = 'month' | 'year'
export const SUBSCRIPTION_PERIODS: readonly SubscriptionPeriod[] = ['month', 'year']

export const DEFAULT_PRICE_LABEL = 'Цена'
export const MAX_PRICE_AMOUNT = 1_000_000
export const MAX_PRICE_LABEL_LENGTH = 60

export const SUBSCRIPTION_CONFIG_KEY = 'subscription'
export const PRICE_LABELS_CONFIG_KEY = 'price_labels'

const SAVE_ROLES: readonly Role[] = ['owner', 'admin']

export interface SpreadPriceConfig {
  amount: number | null
  currency: PriceCurrency
  label: string
}

export interface SubscriptionConfig {
  price: number
  currency: PriceCurrency
  period: SubscriptionPeriod
}

export interface PricingConfig {
  spreads: Record<SpreadKey, SpreadPriceConfig>
  subscription: SubscriptionConfig
}

export interface SpreadPriceInput {
  amount?: number | string | null
  currency: string
  label?: string | null
}

export interface SubscriptionInput {
  price?: number | string | null
  currency: string
  period: string
}

export interface SavePricingInput {
  spreads: Partial<Record<string, SpreadPriceInput>>
  subscription: SubscriptionInput
}

export interface StoredSpreadPrice {
  key: string
  amount: number | null
  currency: PriceCurrency
}

export interface PricingAdminDb {
  selectSpreadPrices(): Promise<{ rows: StoredSpreadPrice[]; error?: string }>
  updateSpreadPrice(
    key: string,
    price: { amount: number | null; currency: PriceCurrency },
  ): Promise<{ error?: string }>
  selectAppConfig(key: string): Promise<{ value: unknown; error?: string }>
  upsertAppConfig(key: string, value: unknown): Promise<{ error?: string }>
}

export interface GetPricingResult {
  config?: PricingConfig
  error?: string
}

export type SavePricingResult = { ok: true } | { ok: false; error: string }

export interface PricingAdminApi {
  getConfig(): Promise<GetPricingResult>
  saveConfig(input: SavePricingInput, role?: Role | null): Promise<SavePricingResult>
}

function defaultSubscription(): SubscriptionConfig {
  return { price: 0, currency: 'RUB', period: 'month' }
}

function defaultSpreadConfig(): SpreadPriceConfig {
  return { amount: null, currency: 'RUB', label: DEFAULT_PRICE_LABEL }
}

function defaultSpreads(): Record<SpreadKey, SpreadPriceConfig> {
  const result = {} as Record<SpreadKey, SpreadPriceConfig>
  for (const key of KNOWN_SPREAD_KEYS) result[key] = defaultSpreadConfig()
  return result
}

function isPriceCurrency(raw: unknown): raw is PriceCurrency {
  return typeof raw === 'string' && (PRICE_CURRENCIES as readonly string[]).includes(raw)
}

function isSubscriptionPeriod(raw: unknown): raw is SubscriptionPeriod {
  return raw === 'month' || raw === 'year'
}

function normalizeStoredAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN
  if (!Number.isFinite(n) || n < 0 || n > MAX_PRICE_AMOUNT) return null
  const rounded = Math.round(n * 100) / 100
  return rounded === 0 ? 0 : rounded
}

function normalizeStoredLabel(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PRICE_LABEL
  const trimmed = raw.trim()
  if (!trimmed) return DEFAULT_PRICE_LABEL
  return trimmed.slice(0, MAX_PRICE_LABEL_LENGTH)
}

function parseStoredSubscription(raw: unknown): SubscriptionConfig {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return defaultSubscription()
  const obj = raw as Record<string, unknown>
  const priceNum =
    typeof obj.price === 'number' ? obj.price : typeof obj.price === 'string' ? Number(obj.price) : NaN
  const price =
    Number.isFinite(priceNum) && priceNum >= 0 && priceNum <= MAX_PRICE_AMOUNT
      ? Math.round(priceNum * 100) / 100
      : 0
  return {
    price,
    currency: isPriceCurrency(obj.currency) ? obj.currency : 'RUB',
    period: isSubscriptionPeriod(obj.period) ? obj.period : 'month',
  }
}

function parseStoredLabels(raw: unknown): Partial<Record<SpreadKey, string>> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const obj = raw as Record<string, unknown>
  const labels: Partial<Record<SpreadKey, string>> = {}
  for (const key of KNOWN_SPREAD_KEYS) {
    if (typeof obj[key] === 'string') labels[key] = normalizeStoredLabel(obj[key])
  }
  return labels
}

type ParsedNumber = { ok: true; value: number | null } | { ok: false }

function parseAmount(raw: unknown, allowEmpty: boolean): ParsedNumber {
  if (raw === null || raw === undefined) {
    return allowEmpty ? { ok: true, value: null } : { ok: false }
  }
  let n: number
  if (typeof raw === 'number') {
    n = raw
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (trimmed === '') return allowEmpty ? { ok: true, value: null } : { ok: false }
    n = Number(trimmed)
  } else {
    return { ok: false }
  }
  if (!Number.isFinite(n)) return { ok: false }
  if (n < 0 || n > MAX_PRICE_AMOUNT) return { ok: false }
  const scaled = n * 100
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) return { ok: false }
  const rounded = Math.round(scaled) / 100
  return { ok: true, value: rounded === 0 ? 0 : rounded }
}

type ValidationResult =
  | {
      ok: true
      config: PricingConfig
      labels: Record<SpreadKey, string>
    }
  | { ok: false; error: string }

function validateInput(input: SavePricingInput): ValidationResult {
  if (!input || typeof input !== 'object') return { ok: false, error: 'invalid-input' }
  if (!input.spreads || typeof input.spreads !== 'object' || Array.isArray(input.spreads)) {
    return { ok: false, error: 'invalid-input' }
  }
  if (!input.subscription || typeof input.subscription !== 'object') {
    return { ok: false, error: 'invalid-input' }
  }

  for (const key of Object.keys(input.spreads)) {
    if (!(KNOWN_SPREAD_KEYS as readonly string[]).includes(key)) {
      return { ok: false, error: 'unknown-spread' }
    }
  }

  const spreads = {} as Record<SpreadKey, SpreadPriceConfig>
  const labels = {} as Record<SpreadKey, string>

  for (const key of KNOWN_SPREAD_KEYS) {
    const entry = input.spreads[key]
    if (entry === undefined) {
      spreads[key] = defaultSpreadConfig()
      labels[key] = DEFAULT_PRICE_LABEL
      continue
    }
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      return { ok: false, error: 'invalid-input' }
    }

    const parsedAmount = parseAmount(entry.amount, true)
    if (!parsedAmount.ok) return { ok: false, error: 'invalid-amount' }
    if (!isPriceCurrency(entry.currency)) return { ok: false, error: 'invalid-currency' }

    let label = DEFAULT_PRICE_LABEL
    if (entry.label !== undefined && entry.label !== null) {
      if (typeof entry.label !== 'string') return { ok: false, error: 'invalid-label' }
      const trimmed = entry.label.trim()
      if (trimmed.length > MAX_PRICE_LABEL_LENGTH) return { ok: false, error: 'label-too-long' }
      label = trimmed === '' ? DEFAULT_PRICE_LABEL : trimmed
    }

    spreads[key] = { amount: parsedAmount.value, currency: entry.currency, label }
    labels[key] = label
  }

  const sub = input.subscription
  const subPrice = parseAmount(sub.price, false)
  if (!subPrice.ok || subPrice.value === null) return { ok: false, error: 'invalid-price' }
  if (!isPriceCurrency(sub.currency)) return { ok: false, error: 'invalid-currency' }
  if (!isSubscriptionPeriod(sub.period)) return { ok: false, error: 'invalid-period' }

  return {
    ok: true,
    config: {
      spreads,
      subscription: {
        price: subPrice.value,
        currency: sub.currency,
        period: sub.period,
      },
    },
    labels,
  }
}

/** Maps saved admin pricing config onto the catalog config shape (null prices skipped). */
export function toCatalogConfig(saved: PricingConfig): CatalogConfig {
  const prices: Record<string, Price | undefined> = {}
  for (const key of KNOWN_SPREAD_KEYS) {
    const spread = saved.spreads[key]
    if (spread && spread.amount !== null) {
      prices[key] = { amount: spread.amount, currency: spread.currency }
    }
  }
  return { prices }
}

/**
 * Pricing & subscription config service (FR-15). Reads/writes through the
 * injectable PricingAdminDb port; only owner/admin may save (RLS mirrors this).
 */
export class PricingAdminService implements PricingAdminApi {
  constructor(
    private db: PricingAdminDb,
    private defaultRole: Role | null = null,
  ) {}

  async getConfig(): Promise<GetPricingResult> {
    const [spreadsRes, subRes, labelsRes] = await Promise.all([
      this.db.selectSpreadPrices(),
      this.db.selectAppConfig(SUBSCRIPTION_CONFIG_KEY),
      this.db.selectAppConfig(PRICE_LABELS_CONFIG_KEY),
    ])
    if (spreadsRes.error) return { error: spreadsRes.error }
    if (subRes.error) return { error: subRes.error }
    if (labelsRes.error) return { error: labelsRes.error }

    const spreads = defaultSpreads()
    const rowsByKey = new Map(spreadsRes.rows.map((row) => [row.key, row]))
    const labels = parseStoredLabels(labelsRes.value)

    for (const key of KNOWN_SPREAD_KEYS) {
      const row = rowsByKey.get(key)
      spreads[key] = {
        amount: row ? normalizeStoredAmount(row.amount) : null,
        currency: row && isPriceCurrency(row.currency) ? row.currency : 'RUB',
        label: labels[key] ?? DEFAULT_PRICE_LABEL,
      }
    }

    return {
      config: {
        spreads,
        subscription: parseStoredSubscription(subRes.value),
      },
    }
  }

  async saveConfig(
    input: SavePricingInput,
    role: Role | null | undefined = this.defaultRole,
  ): Promise<SavePricingResult> {
    if (role === null || role === undefined || !SAVE_ROLES.includes(role)) {
      return { ok: false, error: 'forbidden' }
    }

    const validated = validateInput(input)
    if (!validated.ok) return { ok: false, error: validated.error }

    const { config, labels } = validated
    for (const key of KNOWN_SPREAD_KEYS) {
      const spread = config.spreads[key]
      const res = await this.db.updateSpreadPrice(key, {
        amount: spread.amount,
        currency: spread.currency,
      })
      if (res.error) return { ok: false, error: res.error }
    }

    const subRes = await this.db.upsertAppConfig(SUBSCRIPTION_CONFIG_KEY, config.subscription)
    if (subRes.error) return { ok: false, error: subRes.error }

    const labelRes = await this.db.upsertAppConfig(PRICE_LABELS_CONFIG_KEY, labels)
    if (labelRes.error) return { ok: false, error: labelRes.error }

    return { ok: true }
  }
}
