import { getSpread } from '../content/spreads'
import { defaultWeekBoundary, nextWeekResetIso, weekStartIso, type WeekBoundary } from './week'

export type WeeklyMode = 'spread_of_week' | 'any_spread'

export interface WeeklyConfig {
  mode: WeeklyMode
  spreadOfWeek: string | null
  boundary?: WeekBoundary
}

/** Defaults matching seed.sql: mode A, the spread of the week is chosen in admin (T-056). */
export const defaultWeeklyConfig: WeeklyConfig = { mode: 'spread_of_week', spreadOfWeek: null }

export interface WeeklyClaim {
  weekStart: string
  spreadKey: string | null
}

export interface WeeklyDb {
  findClaim(weekStart: string): Promise<WeeklyClaim | null>
  /** Insert the week's claim; a unique violation returns `conflict` with the existing row. */
  insertClaim(input: {
    weekStart: string
    spreadKey: string | null
  }): Promise<{ claim?: WeeklyClaim; conflict?: boolean; error?: string }>
}

export type WeeklyState =
  | { status: 'available' }
  | { status: 'claimed'; nextResetAt: string }
  | { status: 'spent'; nextResetAt: string }
  | { status: 'not-eligible' }

export type WeeklyClaimResult =
  | { status: 'claimed'; weekStart: string; nextResetAt: string }
  | { status: 'blocked'; reason: 'already-claimed' | 'not-eligible'; nextResetAt: string }
  | { status: 'error'; error: string }

export interface WeeklyApi {
  getFreeState(spreadKey: string): Promise<WeeklyState>
  claim(spreadKey: string): Promise<WeeklyClaimResult>
}

/**
 * One free spread per week per user (FR-8). The claim row is the allowance:
 * the primary key (user_id, week_start) makes a second claim in the same
 * week a unique violation, so the double use is blocked server-side even
 * from two devices (AC-8.2/8.3). The allowance resets automatically because
 * every check looks at the current week only (AC-8.1).
 */
export class WeeklyService implements WeeklyApi {
  constructor(
    private readonly db: WeeklyDb,
    private readonly config: WeeklyConfig,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private get boundary(): WeekBoundary {
    return this.config.boundary ?? defaultWeekBoundary
  }

  private isKnownSpread(spreadKey: unknown): spreadKey is string {
    return typeof spreadKey === 'string' && getSpread(spreadKey) !== undefined
  }

  private eligible(spreadKey: string): boolean {
    if (this.config.mode === 'any_spread') return true
    return this.config.spreadOfWeek !== null && spreadKey === this.config.spreadOfWeek
  }

  async getFreeState(spreadKey: string): Promise<WeeklyState> {
    if (!this.isKnownSpread(spreadKey)) return { status: 'not-eligible' }
    const now = this.now()
    const nextResetAt = nextWeekResetIso(now, this.boundary)
    if (!this.eligible(spreadKey)) return { status: 'not-eligible' }
    const claim = await this.db.findClaim(weekStartIso(now, this.boundary))
    if (!claim) return { status: 'available' }
    if (this.config.mode === 'spread_of_week' || claim.spreadKey === spreadKey) {
      return { status: 'claimed', nextResetAt }
    }
    return { status: 'spent', nextResetAt }
  }

  async claim(spreadKey: string): Promise<WeeklyClaimResult> {
    if (!this.isKnownSpread(spreadKey)) return { status: 'error', error: 'invalid-spread' }
    const now = this.now()
    const weekStart = weekStartIso(now, this.boundary)
    const nextResetAt = nextWeekResetIso(now, this.boundary)
    if (!this.eligible(spreadKey)) return { status: 'blocked', reason: 'not-eligible', nextResetAt }
    const existing = await this.db.findClaim(weekStart)
    if (existing) return { status: 'blocked', reason: 'already-claimed', nextResetAt }
    const inserted = await this.db.insertClaim({ weekStart, spreadKey })
    if (inserted.error) return { status: 'error', error: inserted.error }
    if (inserted.conflict) return { status: 'blocked', reason: 'already-claimed', nextResetAt }
    if (!inserted.claim) return { status: 'error', error: 'claim-failed' }
    return { status: 'claimed', weekStart, nextResetAt }
  }
}
