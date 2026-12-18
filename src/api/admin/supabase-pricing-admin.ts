import type { SupabaseClient } from '@supabase/supabase-js'
import {
  PRICE_CURRENCIES,
  type PriceCurrency,
  type PricingAdminDb,
  type StoredSpreadPrice,
} from './pricingAdmin'

interface RawSpreadPriceRow {
  key: string
  price_amount: number | string | null
  currency_code: string | null
}

interface RawAppConfigRow {
  value: unknown
}

function normalizeCurrency(raw: unknown): PriceCurrency {
  return typeof raw === 'string' && (PRICE_CURRENCIES as readonly string[]).includes(raw)
    ? (raw as PriceCurrency)
    : 'RUB'
}

function normalizeAmount(raw: RawSpreadPriceRow['price_amount']): number | null {
  if (raw === null || raw === undefined) return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(n) ? n : null
}

/**
 * Supabase adapter for PricingAdminDb: spreads.price_amount / currency_code
 * (RLS: public read, owner/admin update) and app_config jsonb keys
 * (RLS: public read, owner/admin insert/update).
 */
export function createSupabasePricingAdminDb(client: SupabaseClient): PricingAdminDb {
  return {
    async selectSpreadPrices() {
      const { data, error } = await client
        .from('spreads')
        .select('key, price_amount, currency_code')
      if (error) return { rows: [], error: error.message }
      const rows: StoredSpreadPrice[] = ((data as RawSpreadPriceRow[] | null) ?? []).map((raw) => ({
        key: raw.key,
        amount: normalizeAmount(raw.price_amount),
        currency: normalizeCurrency(raw.currency_code),
      }))
      return { rows }
    },

    async updateSpreadPrice(key, { amount, currency }) {
      const { error } = await client
        .from('spreads')
        .update({ price_amount: amount, currency_code: currency })
        .eq('key', key)
      return error ? { error: error.message } : {}
    },

    async selectAppConfig(key) {
      const { data, error } = await client
        .from('app_config')
        .select('value')
        .eq('key', key)
        .maybeSingle()
      if (error) return { value: null, error: error.message }
      if (!data) return { value: null }
      return { value: (data as RawAppConfigRow).value }
    },

    async upsertAppConfig(key, value) {
      const { error } = await client
        .from('app_config')
        .upsert({ key, value }, { onConflict: 'key' })
      return error ? { error: error.message } : {}
    },
  }
}
