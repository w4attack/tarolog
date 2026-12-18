import { getSpread } from '../../content/spreads'
import type { Role } from '../roles'

export type StatsPeriod = '7d' | '30d' | 'all'

export const STATS_PERIODS: readonly StatsPeriod[] = ['7d', '30d', 'all']

export function isStatsPeriod(value: unknown): value is StatsPeriod {
  return typeof value === 'string' && (STATS_PERIODS as readonly string[]).includes(value)
}

/**
 * Stats tables (`orders`, `readings`) grant staff read to owner/admin/moderator
 * only; `support` is intentionally not included (see supabase/migrations/0001_init.sql).
 */
export const STATS_VIEW_ROLES: readonly Role[] = ['owner', 'admin', 'moderator']

export function canViewStats(role: Role | null | undefined): boolean {
  return role != null && (STATS_VIEW_ROLES as readonly string[]).includes(role)
}

export interface StatsOrderRow {
  userId: string
  spreadKey: string
  amount: number
  currency: string
  status: string
  createdAt: string
}

export interface StatsReadingRow {
  userId: string
  spreadKey: string
  createdAt: string
}

export interface StatsRowsResult<T> {
  rows: T[]
  error?: string
}

export interface StatsCountResult {
  count: number
  error?: string
}

/** Storage port: the service talks to this, never to Supabase directly. */
export interface StatsAdminDb {
  selectPaidOrders(): Promise<StatsRowsResult<StatsOrderRow>>
  selectReadings(): Promise<StatsRowsResult<StatsReadingRow>>
  countProfiles(): Promise<StatsCountResult>
}

export interface CurrencyTotal {
  currency: string
  amount: number
}

export interface PopularSpread {
  key: string
  nameRu: string
  nameEn: string
  count: number
}

export interface StatsResult {
  period: StatsPeriod | null
  /** Totals are demo/non-monetary by design (FR-13). */
  isDemo: true
  from: string | null
  to: string
  currencyTotals: CurrencyTotal[]
  activeUsers: number
  totalDraws: number
  popularSpreads: PopularSpread[]
  /** null when the profiles count is blocked by RLS (documented blocker). */
  totalUsers: number | null
  error?: string
}

export interface StatsAdminApi {
  getStats(period: StatsPeriod): Promise<StatsResult>
}

export const POPULAR_SPREADS_LIMIT = 5

const DAY_MS = 24 * 60 * 60 * 1000

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

function periodStartMs(period: StatsPeriod, now: Date): number | null {
  if (period === 'all') return null
  const days = period === '7d' ? 7 : 30
  return startOfUtcDay(now) - (days - 1) * DAY_MS
}

function inRange(createdAt: string, startMs: number | null, endMs: number): boolean {
  const time = Date.parse(createdAt)
  if (Number.isNaN(time)) return startMs === null
  if (startMs !== null && time < startMs) return false
  return time <= endMs
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function emptyStats(period: StatsPeriod | null, startMs: number | null, to: string): StatsResult {
  return {
    period,
    isDemo: true,
    from: startMs === null ? null : new Date(startMs).toISOString(),
    to,
    currencyTotals: [],
    activeUsers: 0,
    totalDraws: 0,
    popularSpreads: [],
    totalUsers: null,
  }
}

export class StatsAdminService implements StatsAdminApi {
  constructor(
    private readonly db: StatsAdminDb,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getStats(period: StatsPeriod): Promise<StatsResult> {
    const now = this.now()
    const to = now.toISOString()

    if (!isStatsPeriod(period)) {
      return { ...emptyStats(null, null, to), error: 'invalid-period' }
    }

    const startMs = periodStartMs(period, now)
    const endMs = now.getTime()
    const [ordersResult, readingsResult, profilesResult] = await Promise.all([
      this.db.selectPaidOrders(),
      this.db.selectReadings(),
      this.db.countProfiles(),
    ])

    const totalUsers = profilesResult.error ? null : profilesResult.count
    const dbError = ordersResult.error ?? readingsResult.error
    if (dbError) {
      return { ...emptyStats(period, startMs, to), totalUsers, error: dbError }
    }

    const orders = ordersResult.rows.filter(
      (row) => row.status === 'paid' && inRange(row.createdAt, startMs, endMs),
    )
    const readings = readingsResult.rows.filter((row) => inRange(row.createdAt, startMs, endMs))

    const currencyTotals = new Map<string, number>()
    for (const order of orders) {
      currencyTotals.set(order.currency, (currencyTotals.get(order.currency) ?? 0) + order.amount)
    }

    const activeUserIds = new Set<string>()
    for (const order of orders) activeUserIds.add(order.userId)
    for (const reading of readings) activeUserIds.add(reading.userId)

    const spreadCounts = new Map<string, number>()
    for (const reading of readings) {
      spreadCounts.set(reading.spreadKey, (spreadCounts.get(reading.spreadKey) ?? 0) + 1)
    }
    for (const order of orders) {
      spreadCounts.set(order.spreadKey, (spreadCounts.get(order.spreadKey) ?? 0) + 1)
    }

    const popularSpreads = [...spreadCounts.entries()]
      .map(([key, count]) => {
        const spread = getSpread(key)
        return {
          key,
          nameRu: spread ? spread.nameRu : key,
          nameEn: spread ? spread.nameEn : key,
          count,
        }
      })
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, POPULAR_SPREADS_LIMIT)

    return {
      period,
      isDemo: true,
      from: startMs === null ? null : new Date(startMs).toISOString(),
      to,
      currencyTotals: [...currencyTotals.entries()]
        .map(([currency, amount]) => ({ currency, amount: roundMoney(amount) }))
        .sort((a, b) => a.currency.localeCompare(b.currency)),
      activeUsers: activeUserIds.size,
      totalDraws: readings.length,
      popularSpreads,
      totalUsers,
    }
  }
}
