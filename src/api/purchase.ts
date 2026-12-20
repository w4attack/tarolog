import type { PaymentGateway, PlaceOrderResult } from './gateway'

/** Turn a thrown gateway/network error into a readable message (spec §9 offline edge). */
function messageOf(error: unknown, fallback: string): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : fallback
}

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'refunded'

export interface Order {
  id: string
  spreadKey: string
  amount: number
  currency: string
  status: OrderStatus
  idempotencyKey: string
  createdAt: string
}

export interface InsertOrderInput {
  spreadKey: string
  amount: number
  currency: string
  idempotencyKey: string
  status: OrderStatus
}

export interface PurchaseDb {
  findOrder(idempotencyKey: string): Promise<Order | null>
  /** Insert an order; a unique-violation returns the existing row with `conflict`. */
  insertOrder(input: InsertOrderInput): Promise<{ order?: Order; conflict?: boolean; error?: string }>
  hasEntitlement(spreadKey: string): Promise<boolean>
  /** Grant the unlock; a duplicate grant is success, not an error. */
  insertEntitlement(spreadKey: string): Promise<{ error?: string }>
}

export type PurchaseResult =
  | { status: 'unlocked'; order: Order | null }
  | { status: 'error'; error: string }

export interface PurchaseApi {
  isUnlocked(spreadKey: string): Promise<boolean>
  purchase(input: { spreadKey: string; amount: number; currency: string }): Promise<PurchaseResult>
}

/**
 * Demo checkout: gateway → idempotent order → entitlement unlock.
 * The idempotency key is deterministic per user+spread, so a double-tap
 * (or a replay) maps to a single order — matching the unique constraint.
 */
export class PurchaseService implements PurchaseApi {
  constructor(
    private readonly db: PurchaseDb,
    private readonly gateway: PaymentGateway,
    private readonly userId: string,
  ) {}

  idempotencyKey(spreadKey: string): string {
    return `${this.userId}:${spreadKey}`
  }

  async isUnlocked(spreadKey: string): Promise<boolean> {
    return this.db.hasEntitlement(spreadKey)
  }

  async purchase(input: { spreadKey: string; amount: number; currency: string }): Promise<PurchaseResult> {
    const { spreadKey, amount, currency } = input
    let entitled: boolean
    try {
      entitled = await this.db.hasEntitlement(spreadKey)
    } catch (err) {
      return { status: 'error', error: messageOf(err, 'entitlement-check-failed') }
    }
    if (entitled) {
      return { status: 'unlocked', order: null }
    }
    const idempotencyKey = this.idempotencyKey(spreadKey)
    let placed: PlaceOrderResult
    try {
      placed = await this.gateway.placeOrder({ spreadKey, amount, currency, idempotencyKey })
    } catch (err) {
      return { status: 'error', error: messageOf(err, 'payment-failed') }
    }
    if (!placed.ok) {
      return { status: 'error', error: placed.error ?? 'payment-failed' }
    }
    const inserted = await this.db.insertOrder({ spreadKey, amount, currency, idempotencyKey, status: 'paid' })
    if (inserted.error || !inserted.order) {
      return { status: 'error', error: inserted.error ?? 'order-failed' }
    }
    const granted = await this.db.insertEntitlement(spreadKey)
    if (granted.error) {
      return { status: 'error', error: granted.error }
    }
    return { status: 'unlocked', order: inserted.order }
  }
}
