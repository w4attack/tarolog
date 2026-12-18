import { describe, it, expect } from 'vitest'
import {
  POPULAR_SPREADS_LIMIT,
  StatsAdminService,
  canViewStats,
  isStatsPeriod,
  type StatsAdminDb,
  type StatsOrderRow,
  type StatsPeriod,
  type StatsReadingRow,
} from './statsAdmin'

const NOW = new Date('2026-12-18T10:00:00.000Z')
const fixedNow = () => new Date(NOW)

function order(overrides: Partial<StatsOrderRow> = {}): StatsOrderRow {
  return {
    userId: 'u1',
    spreadKey: 'three-card',
    amount: 100,
    currency: 'RUB',
    status: 'paid',
    createdAt: '2026-12-18T09:00:00.000Z',
    ...overrides,
  }
}

function reading(overrides: Partial<StatsReadingRow> = {}): StatsReadingRow {
  return {
    userId: 'u1',
    spreadKey: 'three-card',
    createdAt: '2026-12-18T09:00:00.000Z',
    ...overrides,
  }
}

interface FakeOptions {
  orders?: StatsOrderRow[]
  readings?: StatsReadingRow[]
  profiles?: number
  ordersError?: string
  readingsError?: string
  profilesError?: string
}

function makeDb(options: FakeOptions = {}): StatsAdminDb {
  const { orders = [], readings = [], profiles = 0 } = options
  return {
    async selectPaidOrders() {
      return options.ordersError
        ? { rows: [], error: options.ordersError }
        : { rows: [...orders] }
    },
    async selectReadings() {
      return options.readingsError
        ? { rows: [], error: options.readingsError }
        : { rows: [...readings] }
    },
    async countProfiles() {
      return options.profilesError
        ? { count: 0, error: options.profilesError }
        : { count: profiles }
    },
  }
}

function service(options: FakeOptions = {}, now = fixedNow) {
  return new StatsAdminService(makeDb(options), now)
}

describe('StatsAdminService (T-058)', () => {
  it('validates the period and rejects unknown values without touching the db', async () => {
    let calls = 0
    const db = makeDb()
    const spy: StatsAdminDb = {
      selectPaidOrders: async () => {
        calls += 1
        return db.selectPaidOrders()
      },
      selectReadings: db.selectReadings,
      countProfiles: db.countProfiles,
    }
    const result = await new StatsAdminService(spy, fixedNow).getStats('90d' as StatsPeriod)
    expect(result.error).toBe('invalid-period')
    expect(result.isDemo).toBe(true)
    expect(result.period).toBeNull()
    expect(result.currencyTotals).toEqual([])
    expect(result.activeUsers).toBe(0)
    expect(result.totalDraws).toBe(0)
    expect(result.popularSpreads).toEqual([])
    expect(calls).toBe(0)
  })

  it('returns zeros and an empty popular list for an empty period (AC edge)', async () => {
    const result = await service().getStats('7d')
    expect(result.error).toBeUndefined()
    expect(result.isDemo).toBe(true)
    expect(result.period).toBe('7d')
    expect(result.currencyTotals).toEqual([])
    expect(result.activeUsers).toBe(0)
    expect(result.totalDraws).toBe(0)
    expect(result.popularSpreads).toEqual([])
    expect(result.from).toBe('2026-12-12T00:00:00.000Z')
    expect(result.to).toBe('2026-12-18T10:00:00.000Z')
  })

  it('uses the 7-day UTC cut: start and now are inclusive, outside rows are excluded', async () => {
    const result = await service({
      readings: [
        reading({ userId: 'start', createdAt: '2026-12-12T00:00:00.000Z' }),
        reading({ userId: 'now', createdAt: '2026-12-18T10:00:00.000Z' }),
        reading({ userId: 'before', createdAt: '2026-12-11T23:59:59.999Z' }),
        reading({ userId: 'after', createdAt: '2026-12-18T10:00:00.001Z' }),
      ],
    }).getStats('7d')
    expect(result.totalDraws).toBe(2)
    expect(result.activeUsers).toBe(2)
    expect(result.from).toBe('2026-12-12T00:00:00.000Z')
  })

  it('handles the midnight boundary exactly', async () => {
    const midnight = () => new Date('2026-12-18T00:00:00.000Z')
    const result = await service(
      {
        readings: [
          reading({ userId: 'start', createdAt: '2026-12-12T00:00:00.000Z' }),
          reading({ userId: 'midnight', createdAt: '2026-12-18T00:00:00.000Z' }),
          reading({ userId: 'before', createdAt: '2026-12-11T23:59:59.999Z' }),
        ],
      },
      midnight,
    ).getStats('7d')
    expect(result.totalDraws).toBe(2)
    expect(result.from).toBe('2026-12-12T00:00:00.000Z')
    expect(result.to).toBe('2026-12-18T00:00:00.000Z')
  })

  it('uses the 30-day UTC cut', async () => {
    const result = await service({
      readings: [
        reading({ userId: 'start', createdAt: '2026-11-19T00:00:00.000Z' }),
        reading({ userId: 'before', createdAt: '2026-11-18T23:59:59.999Z' }),
        reading({ userId: 'inside', createdAt: '2026-12-01T12:00:00.000Z' }),
      ],
    }).getStats('30d')
    expect(result.totalDraws).toBe(2)
    expect(result.activeUsers).toBe(2)
    expect(result.from).toBe('2026-11-19T00:00:00.000Z')
  })

  it('includes everything for the all-time period', async () => {
    const result = await service({
      readings: [reading({ userId: 'old', createdAt: '2020-01-01T00:00:00.000Z' })],
    }).getStats('all')
    expect(result.from).toBeNull()
    expect(result.totalDraws).toBe(1)
    expect(result.activeUsers).toBe(1)
  })

  it('aggregates paid revenue by currency, distinct users, draws and popular spreads', async () => {
    const result = await service({
      orders: [
        order({ userId: 'u1', spreadKey: 'three-card', amount: 100, currency: 'RUB' }),
        order({ userId: 'u2', spreadKey: 'three-card', amount: 50, currency: 'RUB' }),
        order({ userId: 'u1', spreadKey: 'celtic-cross', amount: 20, currency: 'USD' }),
        order({ userId: 'u3', spreadKey: 'three-card', amount: 999, currency: 'RUB', status: 'pending' }),
        order({ userId: 'u4', spreadKey: 'horseshoe', amount: 5, currency: 'USD', status: 'refunded' }),
      ],
      readings: [
        reading({ userId: 'u1', spreadKey: 'card-of-the-day' }),
        reading({ userId: 'u2', spreadKey: 'card-of-the-day' }),
        reading({ userId: 'u4', spreadKey: 'single-pull' }),
      ],
      profiles: 42,
    }).getStats('all')
    expect(result.currencyTotals).toEqual([
      { currency: 'RUB', amount: 150 },
      { currency: 'USD', amount: 20 },
    ])
    expect(result.activeUsers).toBe(3)
    expect(result.totalDraws).toBe(3)
    expect(result.totalUsers).toBe(42)
    expect(result.popularSpreads).toEqual([
      { key: 'card-of-the-day', nameRu: 'Карта дня', nameEn: 'Card of the Day', count: 2 },
      { key: 'three-card', nameRu: 'Три карты', nameEn: 'Three-Card', count: 2 },
      { key: 'celtic-cross', nameRu: 'Кельтский крест', nameEn: 'Celtic Cross', count: 1 },
      { key: 'single-pull', nameRu: 'Одиночный выпад', nameEn: 'Single Pull', count: 1 },
    ])
  })

  it(`keeps only the top ${POPULAR_SPREADS_LIMIT} spreads sorted by count`, async () => {
    const counts: Array<[string, number]> = [
      ['celtic-cross', 6],
      ['horseshoe', 5],
      ['three-card', 4],
      ['card-of-the-day', 3],
      ['single-pull', 2],
      ['mystery-spread', 1],
    ]
    const readings: StatsReadingRow[] = []
    for (const [spreadKey, count] of counts) {
      for (let index = 0; index < count; index += 1) {
        readings.push(reading({ userId: `u-${spreadKey}-${index}`, spreadKey }))
      }
    }
    const result = await service({ readings }).getStats('all')
    expect(result.popularSpreads).toHaveLength(POPULAR_SPREADS_LIMIT)
    expect(result.popularSpreads.map((row) => row.key)).toEqual([
      'celtic-cross',
      'horseshoe',
      'three-card',
      'card-of-the-day',
      'single-pull',
    ])
  })

  it('falls back to the spread key when local spread data is missing', async () => {
    const result = await service({
      readings: [reading({ spreadKey: 'mystery-spread' })],
    }).getStats('all')
    expect(result.popularSpreads).toEqual([
      { key: 'mystery-spread', nameRu: 'mystery-spread', nameEn: 'mystery-spread', count: 1 },
    ])
  })

  it('surfaces order and reading errors without throwing', async () => {
    const ordersBroken = await service({ ordersError: 'orders-down' }).getStats('7d')
    expect(ordersBroken.error).toBe('orders-down')
    expect(ordersBroken.totalDraws).toBe(0)

    const readingsBroken = await service({ readingsError: 'readings-down' }).getStats('7d')
    expect(readingsBroken.error).toBe('readings-down')
    expect(readingsBroken.currencyTotals).toEqual([])
  })

  it('keeps the profile count optional: RLS failure is a documented blocker, not a stats error', async () => {
    const result = await service({ profilesError: 'rls-denied' }).getStats('7d')
    expect(result.error).toBeUndefined()
    expect(result.totalUsers).toBeNull()
  })

  it('exposes the stats staff matrix (owner/admin/moderator, per staff-read RLS)', () => {
    expect(canViewStats('owner')).toBe(true)
    expect(canViewStats('admin')).toBe(true)
    expect(canViewStats('moderator')).toBe(true)
    expect(canViewStats('support')).toBe(false)
    expect(canViewStats('user')).toBe(false)
    expect(canViewStats(null)).toBe(false)
    expect(canViewStats(undefined)).toBe(false)
  })

  it('recognizes only the supported periods', () => {
    expect(isStatsPeriod('7d')).toBe(true)
    expect(isStatsPeriod('30d')).toBe(true)
    expect(isStatsPeriod('all')).toBe(true)
    expect(isStatsPeriod('90d')).toBe(false)
    expect(isStatsPeriod(null)).toBe(false)
  })
})
