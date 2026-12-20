import type { SupabaseClient } from '@supabase/supabase-js'
import type { InsertOrderInput, Order, OrderStatus, PurchaseDb } from './purchase'

function mapOrder(row: Record<string, unknown>): Order {
  return {
    id: String(row.id),
    spreadKey: String(row.spread_key),
    amount: Number(row.amount),
    currency: String(row.currency_code),
    status: String(row.status) as OrderStatus,
    idempotencyKey: String(row.idempotency_key),
    createdAt: String(row.created_at),
  }
}

export function createSupabasePurchaseDb(client: SupabaseClient, userId: string): PurchaseDb {
  return {
    async findOrder(idempotencyKey) {
      const { data, error } = await client
        .from('orders')
        .select('*')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle()
      if (error || !data) return null
      return mapOrder(data as Record<string, unknown>)
    },
    async insertOrder(input: InsertOrderInput) {
      const { data, error } = await client
        .from('orders')
        .insert({
          user_id: userId,
          spread_key: input.spreadKey,
          amount: input.amount,
          currency_code: input.currency,
          status: input.status,
          idempotency_key: input.idempotencyKey,
        })
        .select()
        .single()
      if (error) {
        if (error.code === '23505') {
          const { data: existing, error: findError } = await client
            .from('orders')
            .select('*')
            .eq('idempotency_key', input.idempotencyKey)
            .maybeSingle()
          if (findError || !existing) return { error: findError?.message ?? error.message }
          return { order: mapOrder(existing as Record<string, unknown>), conflict: true }
        }
        return { error: error.message }
      }
      if (!data) return { error: 'order-insert-failed' }
      return { order: mapOrder(data as Record<string, unknown>) }
    },
    async hasEntitlement(spreadKey) {
      const { data, error } = await client
        .from('entitlements')
        .select('spread_key')
        .eq('spread_key', spreadKey)
        .eq('user_id', userId)
        .maybeSingle()
      if (error) throw new Error(error.message || 'entitlement-check-failed')
      return data !== null
    },
    async insertEntitlement(spreadKey) {
      const { error } = await client
        .from('entitlements')
        .insert({ user_id: userId, spread_key: spreadKey, source: 'purchase' })
        .select()
        .maybeSingle()
      if (error && error.code !== '23505') return { error: error.message }
      return {}
    },
  }
}
