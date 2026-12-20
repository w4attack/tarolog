import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabasePurchaseDb } from './supabase-purchase'
import { PurchaseService, type PurchaseDb } from './purchase'
import type { PaymentGateway } from './gateway'

describe('purchase entitlement read errors (tri-state)', () => {
  it('supabase adapter rejects instead of treating a read error as not entitled', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'entitlement read denied' },
    })
    const eqUser = vi.fn().mockReturnValue({ maybeSingle })
    const eqSpread = vi.fn().mockReturnValue({ eq: eqUser })
    const select = vi.fn().mockReturnValue({ eq: eqSpread })
    const from = vi.fn().mockReturnValue({ select })
    const client = { from } as unknown as SupabaseClient

    const db = createSupabasePurchaseDb(client, 'u1')

    await expect(db.hasEntitlement('celtic-cross')).rejects.toThrow('entitlement read denied')
  })

  it('PurchaseService.isUnlocked propagates the read error for the UI retry path', async () => {
    const db: PurchaseDb = {
      findOrder: vi.fn().mockResolvedValue(null),
      insertOrder: vi.fn(),
      hasEntitlement: vi.fn().mockRejectedValue(new Error('entitlement read denied')),
      insertEntitlement: vi.fn(),
    }
    const gateway: PaymentGateway = { placeOrder: vi.fn() }
    const service = new PurchaseService(db, gateway, 'u1')

    await expect(service.isUnlocked('celtic-cross')).rejects.toThrow('entitlement read denied')
  })

  it('purchase does not call the payment gateway when the entitlement check fails', async () => {
    const db: PurchaseDb = {
      findOrder: vi.fn().mockResolvedValue(null),
      insertOrder: vi.fn(),
      hasEntitlement: vi.fn().mockRejectedValue(new Error('entitlement read denied')),
      insertEntitlement: vi.fn(),
    }
    const gateway: PaymentGateway = { placeOrder: vi.fn() }
    const service = new PurchaseService(db, gateway, 'u1')

    const result = await service.purchase({ spreadKey: 'celtic-cross', amount: 199, currency: 'RUB' })

    expect(result).toEqual({ status: 'error', error: 'entitlement read denied' })
    expect(gateway.placeOrder).not.toHaveBeenCalled()
  })
})
