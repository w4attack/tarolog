import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabasePricingAdminDb } from './supabase-pricing-admin'
import { PricingAdminService } from './pricingAdmin'

interface Handlers {
  selectSpreads?: { data: unknown; error: { message: string } | null }
  updateSpread?: { error: { message: string } | null }
  selectConfig?: { data: unknown; error: { message: string } | null }
  upsertConfig?: { error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const spreadSelect = vi
    .fn()
    .mockResolvedValue(handlers.selectSpreads ?? { data: [], error: null })
  const updateEq = vi.fn().mockResolvedValue(handlers.updateSpread ?? { error: null })
  const update = vi.fn().mockReturnValue({ eq: updateEq })

  const appSelectMaybe = vi
    .fn()
    .mockResolvedValue(handlers.selectConfig ?? { data: null, error: null })
  const appSelectEq = vi.fn().mockReturnValue({ maybeSingle: appSelectMaybe })
  const appSelect = vi.fn().mockReturnValue({ eq: appSelectEq })
  const upsert = vi
    .fn()
    .mockResolvedValue(handlers.upsertConfig ?? { error: null })

  const from = vi.fn((table: string) => {
    if (table === 'spreads') return { select: spreadSelect, update }
    if (table === 'app_config') return { select: appSelect, upsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return {
    client,
    from,
    spreadSelect,
    update,
    updateEq,
    appSelect,
    appSelectEq,
    appSelectMaybe,
    upsert,
  }
}

describe('supabase pricing admin adapter (T-056)', () => {
  it('selectSpreadPrices reads price columns and maps rows to domain', async () => {
    const m = makeClient({
      selectSpreads: {
        data: [
          { key: 'three-card', price_amount: 199, currency_code: 'RUB' },
          { key: 'celtic-cross', price_amount: '499.50', currency_code: 'USD' },
          { key: 'single-pull', price_amount: null, currency_code: 'EUR' },
          { key: 'horseshoe', price_amount: 10, currency_code: 'GBP' },
        ],
        error: null,
      },
    })
    const db = createSupabasePricingAdminDb(m.client)
    const result = await db.selectSpreadPrices()
    expect(m.from).toHaveBeenCalledWith('spreads')
    expect(m.spreadSelect).toHaveBeenCalledWith('key, price_amount, currency_code')
    expect(result.error).toBeUndefined()
    expect(result.rows).toEqual([
      { key: 'three-card', amount: 199, currency: 'RUB' },
      { key: 'celtic-cross', amount: 499.5, currency: 'USD' },
      { key: 'single-pull', amount: null, currency: 'EUR' },
      { key: 'horseshoe', amount: 10, currency: 'RUB' },
    ])
  })

  it('selectSpreadPrices handles a null data payload and surfaces errors', async () => {
    const empty = makeClient({ selectSpreads: { data: null, error: null } })
    expect(await createSupabasePricingAdminDb(empty.client).selectSpreadPrices()).toEqual({
      rows: [],
    })

    const broken = makeClient({
      selectSpreads: { data: null, error: { message: 'spreads denied' } },
    })
    expect(await createSupabasePricingAdminDb(broken.client).selectSpreadPrices()).toEqual({
      rows: [],
      error: 'spreads denied',
    })
  })

  it('updateSpreadPrice writes snake_case price columns by spread key', async () => {
    const m = makeClient()
    const db = createSupabasePricingAdminDb(m.client)
    const result = await db.updateSpreadPrice('celtic-cross', { amount: 299.99, currency: 'EUR' })
    expect(result.error).toBeUndefined()
    expect(m.from).toHaveBeenCalledWith('spreads')
    expect(m.update).toHaveBeenCalledWith({ price_amount: 299.99, currency_code: 'EUR' })
    expect(m.updateEq).toHaveBeenCalledWith('key', 'celtic-cross')
  })

  it('updateSpreadPrice writes null to clear the price and surfaces errors', async () => {
    const m = makeClient()
    const db = createSupabasePricingAdminDb(m.client)
    await db.updateSpreadPrice('three-card', { amount: null, currency: 'RUB' })
    expect(m.update).toHaveBeenCalledWith({ price_amount: null, currency_code: 'RUB' })

    const broken = makeClient({ updateSpread: { error: { message: 'rls denied' } } })
    const result = await createSupabasePricingAdminDb(broken.client).updateSpreadPrice(
      'three-card',
      { amount: 10, currency: 'RUB' },
    )
    expect(result.error).toBe('rls denied')
  })

  it('selectAppConfig reads a jsonb value by key and handles nulls/errors', async () => {
    const m = makeClient({
      selectConfig: {
        data: { value: { price: 999, currency: 'RUB', period: 'month' } },
        error: null,
      },
    })
    const result = await createSupabasePricingAdminDb(m.client).selectAppConfig('subscription')
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.appSelect).toHaveBeenCalledWith('value')
    expect(m.appSelectEq).toHaveBeenCalledWith('key', 'subscription')
    expect(result).toEqual({
      value: { price: 999, currency: 'RUB', period: 'month' },
    })

    const missing = makeClient({ selectConfig: { data: null, error: null } })
    expect(
      await createSupabasePricingAdminDb(missing.client).selectAppConfig('subscription'),
    ).toEqual({ value: null })

    const broken = makeClient({ selectConfig: { data: null, error: { message: 'config denied' } } })
    expect(
      await createSupabasePricingAdminDb(broken.client).selectAppConfig('subscription'),
    ).toEqual({ value: null, error: 'config denied' })
  })

  it('upsertAppConfig upserts jsonb by key and surfaces errors', async () => {
    const m = makeClient()
    const value = { price: 1499, currency: 'USD', period: 'year' }
    const result = await createSupabasePricingAdminDb(m.client).upsertAppConfig(
      'subscription',
      value,
    )
    expect(result.error).toBeUndefined()
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.upsert).toHaveBeenCalledWith({ key: 'subscription', value }, { onConflict: 'key' })

    const broken = makeClient({ upsertConfig: { error: { message: 'upsert denied' } } })
    expect(
      await createSupabasePricingAdminDb(broken.client).upsertAppConfig('subscription', value),
    ).toEqual({ error: 'upsert denied' })
  })

  it('works end-to-end with PricingAdminService through the fake client', async () => {
    const m = makeClient({
      selectSpreads: {
        data: [
          { key: 'card-of-the-day', price_amount: null, currency_code: 'RUB' },
          { key: 'single-pull', price_amount: '99.50', currency_code: 'RUB' },
          { key: 'three-card', price_amount: 199, currency_code: 'RUB' },
          { key: 'horseshoe', price_amount: null, currency_code: 'RUB' },
          { key: 'celtic-cross', price_amount: 499, currency_code: 'EUR' },
        ],
        error: null,
      },
      selectConfig: {
        data: { value: { price: 999, currency: 'RUB', period: 'month' } },
        error: null,
      },
    })
    const db = createSupabasePricingAdminDb(m.client)
    const service = new PricingAdminService(db)

    const result = await service.getConfig()
    expect(result.error).toBeUndefined()
    expect(result.config!.spreads['single-pull']).toEqual({
      amount: 99.5,
      currency: 'RUB',
      label: 'Цена',
    })
    expect(result.config!.subscription).toEqual({ price: 999, currency: 'RUB', period: 'month' })
  })
})
