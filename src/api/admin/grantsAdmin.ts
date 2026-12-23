import { spreads } from '../../content/spreads'
import { isStaff, type Role } from '../roles'

export interface GrantEntitlementInput {
  userId: string
  spreadKey: string
  staffId: string
  createdAt: string
}

export interface GrantTransactionInput {
  userId: string
  spreadKey: string
  staffId: string
  type: 'grant'
  subject: string
  createdAt: string
  meta?: Record<string, unknown>
}

export interface GrantSpreadInput {
  userId: string
  spreadKey: string
  staffId: string
  meta?: Record<string, unknown>
}

export type GrantSpreadResult =
  | { status: 'granted' }
  | { status: 'already-unlocked' }
  | { status: 'error'; error: string }

/** Storage port: GrantService talks to this, not to Supabase directly. */
export interface GrantsAdminDb {
  /** Reads whether the user already has the spread unlocked (any source). */
  hasEntitlement(userId: string, spreadKey: string): Promise<{ has: boolean; error?: string }>
  /** Inserts a grant entitlement; an existing row returns `{ created: false }`. */
  insertGrantEntitlement(input: GrantEntitlementInput): Promise<{ created: boolean; error?: string }>
  appendTransaction(input: GrantTransactionInput): Promise<{ error?: string }>
}

export interface GrantsAdminApi {
  grantSpread(input: GrantSpreadInput): Promise<GrantSpreadResult>
}

/** Preferred storage port when the backend exposes an atomic grant RPC. */
export interface GrantsAdminAtomicDb {
  grantSpread(input: GrantSpreadInput): Promise<GrantSpreadResult>
}

function isAtomicGrantsDb(db: GrantsAdminDb | GrantsAdminAtomicDb): db is GrantsAdminAtomicDb {
  return typeof (db as Partial<GrantsAdminAtomicDb>).grantSpread === 'function'
}

export function isKnownSpreadKey(spreadKey: string): boolean {
  return spreads.some((spread) => spread.key === spreadKey)
}

/**
 * Manual spread grant (FR-12, FR-16). Staff only; idempotent across all
 * entitlement sources; each real grant appends exactly one transaction_log row.
 */
export class GrantsAdminService implements GrantsAdminApi {
  constructor(
    private readonly db: GrantsAdminDb | GrantsAdminAtomicDb,
    private readonly role: Role | null | undefined,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async grantSpread(input: GrantSpreadInput): Promise<GrantSpreadResult> {
    if (!isStaff(this.role)) {
      return { status: 'error', error: 'forbidden' }
    }
    const userId = typeof input.userId === 'string' ? input.userId.trim() : ''
    const spreadKey = typeof input.spreadKey === 'string' ? input.spreadKey.trim() : ''
    const staffId = typeof input.staffId === 'string' ? input.staffId.trim() : ''
    if (!userId) return { status: 'error', error: 'invalid-user' }
    if (!spreadKey || !isKnownSpreadKey(spreadKey)) {
      return { status: 'error', error: 'invalid-spread' }
    }
    if (!staffId) return { status: 'error', error: 'missing-staff' }

    if (isAtomicGrantsDb(this.db)) {
      return this.db.grantSpread({
        userId,
        spreadKey,
        staffId,
        ...(input.meta ? { meta: input.meta } : {}),
      })
    }

    const existing = await this.db.hasEntitlement(userId, spreadKey)
    if (existing.error) return { status: 'error', error: existing.error }
    if (existing.has) return { status: 'already-unlocked' }

    const createdAt = this.now()
    const inserted = await this.db.insertGrantEntitlement({
      userId,
      spreadKey,
      staffId,
      createdAt,
    })
    if (inserted.error) return { status: 'error', error: inserted.error }
    if (!inserted.created) return { status: 'already-unlocked' }

    const logged = await this.db.appendTransaction({
      userId,
      spreadKey,
      staffId,
      type: 'grant',
      subject: spreadKey,
      createdAt,
      ...(input.meta ? { meta: input.meta } : {}),
    })
    if (logged.error) return { status: 'error', error: logged.error }
    return { status: 'granted' }
  }
}
