import { describe, it, expect, vi } from 'vitest'
import {
  PricingAdminService,
  DEFAULT_PRICE_LABEL,
  KNOWN_SPREAD_KEYS,
  toCatalogConfig,
  type PricingAdminDb,
  type PriceCurrency,
  type SavePricingInput,
  type StoredSpreadPrice,
} from './pricingAdmin'
import { buildCatalog } from '../../catalog/catalog'
import { spreads } from '../../content/spreads'

function makeDb(seed?: {
  rows?: StoredSpreadPrice[]
  subscription?: unknown
  labels?: unknown
}) {
  const rows = new Map<string, StoredSpreadPrice>()
  for (const row of seed?.rows ?? []) rows.set(row.key, { ...row })
  const appConfig = new Map<string, unknown>()
  if (seed?.subscription !== undefined) appConfig.set('subscription', seed.subscription)
  if (seed?.labels !== undefined) appConfig.set('price_labels', seed.labels)

  const updateSpreadPrice = vi.fn(
    async (key: string, price: { amount: number | null; currency: PriceCurrency }) => {
      rows.set(key, { key, amount: price.amount, currency: price.currency })
      return {}
    },
  )
  const upsertAppConfig = vi.fn(async (key: string, value: unknown) => {
    appConfig.set(key, value)
    return {}
  })

  const db: PricingAdminDb = {
    selectSpreadPrices: vi.fn(async () => ({ rows: [...rows.values()] })),
    updateSpreadPrice,
    selectAppConfig: vi.fn(async (key: string) => ({
      value: appConfig.has(key) ? appConfig.get(key) : null,
    })),
    upsertAppConfig,
  }
  return { db, rows, appConfig, updateSpreadPrice, upsertAppConfig }
}

function validInput(): SavePricingInput {
  return {
    spreads: {
      'card-of-the-day': { amount: 0, currency: 'RUB', label: '  ' },
      'single-pull': { amount: '99.50', currency: 'RUB', label: '  Разовый  ' },
      'three-card': { amount: null, currency: 'RUB', label: '' },
      horseshoe: { amount: 299, currency: 'USD', label: 'Подкова' },
      'celtic-cross': { amount: 499.99, currency: 'EUR', label: 'Крест' },
    },
    subscription: { price: 999, currency: 'RUB', period: 'month' },
  }
}

function withSpread(
  key: string,
  patch: Partial<SavePricingInput['spreads'][string]>,
): SavePricingInput {
  const input = validInput()
  return {
    ...input,
    spreads: {
      ...input.spreads,
      [key]: { ...input.spreads[key]!, ...patch },
    },
  }
}

function withSubscription(patch: Partial<SavePricingInput['subscription']>): SavePricingInput {
  const input = validInput()
  return { ...input, subscription: { ...input.subscription, ...patch } }
}

describe('PricingAdminService.getConfig (T-056)', () => {
  it('knows exactly the five spreads from content', () => {
    expect([...KNOWN_SPREAD_KEYS].sort()).toEqual(spreads.map((s) => s.key).sort())
  })

  it('returns defaults for every known spread when the db is empty', async () => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    const result = await service.getConfig()
    expect(result.error).toBeUndefined()
    const config = result.config!
    expect(Object.keys(config.spreads).sort()).toEqual([...KNOWN_SPREAD_KEYS].sort())
    for (const key of KNOWN_SPREAD_KEYS) {
      expect(config.spreads[key]).toEqual({
        amount: null,
        currency: 'RUB',
        label: DEFAULT_PRICE_LABEL,
      })
    }
    expect(config.subscription).toEqual({ price: 0, currency: 'RUB', period: 'month' })
  })

  it('loads stored spread prices, labels and subscription back', async () => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    expect(await service.saveConfig(validInput(), 'owner')).toEqual({ ok: true })

    const result = await service.getConfig()
    expect(result.error).toBeUndefined()
    expect(result.config).toEqual({
      spreads: {
        'card-of-the-day': { amount: 0, currency: 'RUB', label: DEFAULT_PRICE_LABEL },
        'single-pull': { amount: 99.5, currency: 'RUB', label: 'Разовый' },
        'three-card': { amount: null, currency: 'RUB', label: DEFAULT_PRICE_LABEL },
        horseshoe: { amount: 299, currency: 'USD', label: 'Подкова' },
        'celtic-cross': { amount: 499.99, currency: 'EUR', label: 'Крест' },
      },
      subscription: { price: 999, currency: 'RUB', period: 'month' },
    })
  })

  it('normalizes corrupt stored values to safe defaults', async () => {
    const { db } = makeDb({
      rows: [
        { key: 'three-card', amount: 150, currency: 'USD' },
        { key: 'unknown-spread', amount: 10, currency: 'RUB' },
      ],
      subscription: { price: 'abc', currency: 'GBP', period: 'week' },
      labels: { 'three-card': 'Три карты', 'single-pull': 42 },
    })
    const service = new PricingAdminService(db)
    const result = await service.getConfig()
    expect(result.error).toBeUndefined()
    const config = result.config!
    expect(config.spreads['three-card']).toEqual({
      amount: 150,
      currency: 'USD',
      label: 'Три карты',
    })
    expect(config.spreads['single-pull']).toEqual({
      amount: null,
      currency: 'RUB',
      label: DEFAULT_PRICE_LABEL,
    })
    expect(config.subscription).toEqual({ price: 0, currency: 'RUB', period: 'month' })
    expect(config.spreads['unknown-spread' as keyof typeof config.spreads]).toBeUndefined()
  })

  it('surfaces db errors from spread prices and app config', async () => {
    const base = makeDb()
    const db1: PricingAdminDb = {
      ...base.db,
      selectSpreadPrices: vi.fn(async () => ({ rows: [], error: 'spreads-down' })),
    }
    expect((await new PricingAdminService(db1).getConfig()).error).toBe('spreads-down')

    const db2: PricingAdminDb = {
      ...base.db,
      selectAppConfig: vi.fn(async () => ({ value: null, error: 'config-down' })),
    }
    expect((await new PricingAdminService(db2).getConfig()).error).toBe('config-down')
  })
})

describe('PricingAdminService.saveConfig permissions (T-056)', () => {
  it.each(['owner', 'admin'] as const)('allows %s to save', async (role) => {
    const { db, updateSpreadPrice, upsertAppConfig } = makeDb()
    const service = new PricingAdminService(db)
    const result = await service.saveConfig(validInput(), role)
    expect(result).toEqual({ ok: true })
    expect(updateSpreadPrice).toHaveBeenCalledTimes(KNOWN_SPREAD_KEYS.length)
    expect(upsertAppConfig).toHaveBeenCalledTimes(2)
  })

  it.each(['moderator', 'support', 'user', null, undefined] as const)(
    'forbids role %s without touching the db',
    async (role) => {
      const { db, updateSpreadPrice, upsertAppConfig } = makeDb()
      const service = new PricingAdminService(db)
      const result = await service.saveConfig(validInput(), role)
      expect(result).toEqual({ ok: false, error: 'forbidden' })
      expect(updateSpreadPrice).not.toHaveBeenCalled()
      expect(upsertAppConfig).not.toHaveBeenCalled()
    },
  )

  it('uses the role passed to the constructor as a default and the explicit role over it', async () => {
    const { db } = makeDb()
    const ownerService = new PricingAdminService(db, 'owner')
    expect(await ownerService.saveConfig(validInput())).toEqual({ ok: true })
    expect(await ownerService.saveConfig(validInput(), 'moderator')).toEqual({
      ok: false,
      error: 'forbidden',
    })
  })
})

describe('PricingAdminService.saveConfig validation (T-056)', () => {
  const invalidCases: Array<[string, SavePricingInput, string]> = [
    ['negative spread amount', withSpread('three-card', { amount: -1 }), 'invalid-amount'],
    ['negative string amount', withSpread('three-card', { amount: '-0.01' }), 'invalid-amount'],
    ['three decimals', withSpread('three-card', { amount: 10.123 }), 'invalid-amount'],
    ['three decimals as string', withSpread('three-card', { amount: '10.999' }), 'invalid-amount'],
    ['NaN number', withSpread('three-card', { amount: Number.NaN }), 'invalid-amount'],
    ['non-numeric string', withSpread('three-card', { amount: 'abc' }), 'invalid-amount'],
    ['Infinity', withSpread('three-card', { amount: Number.POSITIVE_INFINITY }), 'invalid-amount'],
    [
      'upper bound exceeded',
      withSpread('three-card', { amount: 1_000_000.01 }),
      'invalid-amount',
    ],
    ['bad spread currency', withSpread('three-card', { currency: 'GBP' }), 'invalid-currency'],
    ['lowercase currency', withSpread('three-card', { currency: 'rub' }), 'invalid-currency'],
    ['bad period', withSubscription({ period: 'week' }), 'invalid-period'],
    [
      'bad subscription currency',
      withSubscription({ currency: 'JPY' }),
      'invalid-currency',
    ],
    ['negative subscription price', withSubscription({ price: -5 }), 'invalid-price'],
    ['subscription price 3 decimals', withSubscription({ price: 9.999 }), 'invalid-price'],
    ['subscription price NaN', withSubscription({ price: Number.NaN }), 'invalid-price'],
    ['subscription price empty string', withSubscription({ price: '' }), 'invalid-price'],
    ['subscription price null', withSubscription({ price: null }), 'invalid-price'],
    ['subscription price absent', withSubscription({ price: undefined }), 'invalid-price'],
    [
      'subscription price over upper bound',
      withSubscription({ price: 1_000_001 }),
      'invalid-price',
    ],
    ['label too long', withSpread('three-card', { label: 'x'.repeat(61) }), 'label-too-long'],
    ['non-string label', withSpread('three-card', { label: 42 as unknown as string }), 'invalid-label'],
  ]

  it.each(invalidCases)('rejects %s', async (_name, input, expectedError) => {
    const { db, updateSpreadPrice, upsertAppConfig } = makeDb()
    const service = new PricingAdminService(db)
    const result = await service.saveConfig(input, 'admin')
    expect(result).toEqual({ ok: false, error: expectedError })
    expect(updateSpreadPrice).not.toHaveBeenCalled()
    expect(upsertAppConfig).not.toHaveBeenCalled()
  })

  it.each([0, 0.1, 0.01, 10.5, 999_999.99, 1_000_000])(
    'accepts boundary spread amount %s',
    async (amount) => {
      const { db } = makeDb()
      const service = new PricingAdminService(db)
      expect(await service.saveConfig(withSpread('three-card', { amount }), 'admin')).toEqual({
        ok: true,
      })
    },
  )

  it.each([0, 0.99, 1_000_000])('accepts boundary subscription price %s', async (price) => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    expect(await service.saveConfig(withSubscription({ price }), 'admin')).toEqual({ ok: true })
  })

  it.each(['', '   ', null, undefined])(
    'treats empty spread amount %j as unset (null = price hidden)',
    async (amount) => {
      const { db, rows } = makeDb()
      const service = new PricingAdminService(db)
      const input = withSpread('three-card', {
        amount: amount as string | null | undefined,
      })
      expect(await service.saveConfig(input, 'owner')).toEqual({ ok: true })
      expect(rows.get('three-card')).toEqual({ key: 'three-card', amount: null, currency: 'RUB' })
    },
  )

  it('treats a missing spread entry as unset pricing', async () => {
    const { db, rows } = makeDb()
    const service = new PricingAdminService(db)
    const input = validInput()
    delete input.spreads['single-pull']
    expect(await service.saveConfig(input, 'owner')).toEqual({ ok: true })
    expect(rows.get('single-pull')).toEqual({ key: 'single-pull', amount: null, currency: 'RUB' })
  })

  it('rejects unknown spread keys', async () => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    const input = validInput()
    input.spreads['mystery-spread'] = { amount: 10, currency: 'RUB', label: '' }
    expect(await service.saveConfig(input, 'owner')).toEqual({
      ok: false,
      error: 'unknown-spread',
    })
  })

  it('trims labels, defaults blank labels and accepts a 60-char label', async () => {
    const { db, appConfig } = makeDb()
    const service = new PricingAdminService(db)
    const longLabel = 'x'.repeat(60)
    const input = validInput()
    input.spreads['three-card'] = { amount: null, currency: 'RUB', label: longLabel }
    input.spreads['card-of-the-day'] = { amount: 5, currency: 'RUB', label: '   ' }
    input.spreads['single-pull'] = { amount: 5, currency: 'RUB', label: '  Разовый  ' }
    expect(await service.saveConfig(input, 'owner')).toEqual({ ok: true })
    expect(appConfig.get('price_labels')).toEqual({
      'card-of-the-day': DEFAULT_PRICE_LABEL,
      'single-pull': 'Разовый',
      'three-card': longLabel,
      horseshoe: 'Подкова',
      'celtic-cross': 'Крест',
    })
  })

  it('stores the subscription model under app_config key subscription', async () => {
    const { db, appConfig } = makeDb()
    const service = new PricingAdminService(db)
    const input = withSubscription({ price: '1499.50', currency: 'EUR', period: 'year' })
    expect(await service.saveConfig(input, 'admin')).toEqual({ ok: true })
    expect(appConfig.get('subscription')).toEqual({
      price: 1499.5,
      currency: 'EUR',
      period: 'year',
    })
  })

  it('updates exactly the known spread keys', async () => {
    const { db, updateSpreadPrice } = makeDb()
    const service = new PricingAdminService(db)
    await service.saveConfig(validInput(), 'admin')
    expect(updateSpreadPrice.mock.calls.map((call) => call[0])).toEqual([...KNOWN_SPREAD_KEYS])
  })

  it('is idempotent: saving the same input twice yields the same stored state', async () => {
    const { db, rows, appConfig } = makeDb()
    const service = new PricingAdminService(db)
    expect(await service.saveConfig(validInput(), 'admin')).toEqual({ ok: true })
    const firstRows = new Map(rows)
    const firstSub = appConfig.get('subscription')
    const firstLabels = appConfig.get('price_labels')
    expect(await service.saveConfig(validInput(), 'admin')).toEqual({ ok: true })
    expect(rows).toEqual(firstRows)
    expect(appConfig.get('subscription')).toEqual(firstSub)
    expect(appConfig.get('price_labels')).toEqual(firstLabels)
  })

  it('surfaces a db error when updating a spread fails', async () => {
    const base = makeDb()
    const db: PricingAdminDb = {
      ...base.db,
      updateSpreadPrice: vi.fn(async () => ({ error: 'rls-denied' })),
    }
    const service = new PricingAdminService(db)
    expect(await service.saveConfig(validInput(), 'admin')).toEqual({
      ok: false,
      error: 'rls-denied',
    })
  })

  it('surfaces a db error when writing app_config fails', async () => {
    const base = makeDb()
    const db: PricingAdminDb = {
      ...base.db,
      upsertAppConfig: vi.fn(async () => ({ error: 'config-denied' })),
    }
    const service = new PricingAdminService(db)
    expect(await service.saveConfig(validInput(), 'admin')).toEqual({
      ok: false,
      error: 'config-denied',
    })
  })
})

describe('toCatalogConfig + buildCatalog (T-056, AC-15.2 data level)', () => {
  it('maps configured prices per spread key and skips null prices', async () => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    await service.saveConfig(validInput(), 'owner')
    const { config } = await service.getConfig()

    const catalogConfig = toCatalogConfig(config!)
    expect(catalogConfig.prices?.['single-pull']).toEqual({ amount: 99.5, currency: 'RUB' })
    expect(catalogConfig.prices?.['horseshoe']).toEqual({ amount: 299, currency: 'USD' })
    expect(catalogConfig.prices?.['celtic-cross']).toEqual({ amount: 499.99, currency: 'EUR' })
    expect(catalogConfig.prices?.['card-of-the-day']).toEqual({ amount: 0, currency: 'RUB' })
    expect(catalogConfig.prices?.['three-card']).toBeUndefined()
    expect('three-card' in (catalogConfig.prices ?? {})).toBe(false)
  })

  it('configured prices appear in the catalog and unset prices stay null', async () => {
    const { db } = makeDb()
    const service = new PricingAdminService(db)
    await service.saveConfig(validInput(), 'owner')
    const { config } = await service.getConfig()

    const catalog = buildCatalog('ru', spreads, toCatalogConfig(config!))
    expect(catalog).toHaveLength(5)
    const byKey = Object.fromEntries(catalog.map((s) => [s.key, s]))
    expect(byKey['single-pull'].price).toEqual({ amount: 99.5, currency: 'RUB' })
    expect(byKey['card-of-the-day'].price).toEqual({ amount: 0, currency: 'RUB' })
    expect(byKey['horseshoe'].price).toEqual({ amount: 299, currency: 'USD' })
    expect(byKey['celtic-cross'].price).toEqual({ amount: 499.99, currency: 'EUR' })
    expect(byKey['three-card'].price).toBeNull()
  })
})
