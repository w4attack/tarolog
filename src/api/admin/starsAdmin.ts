import { STAR_OPERATION_MAX } from '../stars'
import type { Role } from '../roles'

export const STAR_ADMIN_ROLES: readonly Role[] = ['owner', 'admin']
export const STAR_REASON_MAX = 200

export function canAdjustStars(role: Role | null | undefined): boolean {
  return role != null && (STAR_ADMIN_ROLES as readonly string[]).includes(role)
}

export interface AdminStarUser {
  id: string
  displayName: string
  email: string
  role: Role
  blocked: boolean
  starsBalance: number
}

export type StarChangeType = 'stars_issue' | 'stars_adjust'

export interface StarChangeInput {
  userId: string
  delta: number
  type: StarChangeType
  reason: string
}

/** Storage port: AdminStarsService talks to this, not to Supabase directly. */
export interface AdminStarsDb {
  selectUsers(): Promise<{ rows: AdminStarUser[]; error?: string }>
  changeStars(input: StarChangeInput): Promise<{ balance?: number; error?: string }>
}

export interface StarChangeResult {
  balance?: number
  error?: string
}

/** What the admin stars page needs — easy to mock in tests. */
export interface StarsAdminApi {
  listUsers(query?: string): Promise<{ rows: AdminStarUser[]; error?: string }>
  issue(userId: string, amount: number, reason?: string): Promise<StarChangeResult>
  adjust(userId: string, delta: number, reason?: string): Promise<StarChangeResult>
}

function filterStarUsers(rows: AdminStarUser[], query?: string): AdminStarUser[] {
  const q = (query ?? '').trim().toLowerCase()
  if (!q) return rows.slice()
  return rows.filter(
    (row) => row.displayName.toLowerCase().includes(q) || row.email.toLowerCase().includes(q),
  )
}

/**
 * Admin stars issuance/adjustment (FR-17 AC-17.2, FR-16). Owner/admin only;
 * validation mirrors the server RPC, which is the real atomicity/no-negative
 * gate. Every successful change is recorded in star_ledger and transaction_log.
 */
export class AdminStarsService implements StarsAdminApi {
  constructor(
    private readonly db: AdminStarsDb,
    private readonly currentRole: Role | null | undefined,
  ) {}

  async listUsers(query = ''): Promise<{ rows: AdminStarUser[]; error?: string }> {
    if (!canAdjustStars(this.currentRole)) return { rows: [], error: 'forbidden' }
    const result = await this.db.selectUsers()
    if (result.error) return { rows: [], error: result.error }
    return { rows: filterStarUsers(result.rows, query) }
  }

  issue(userId: string, amount: number, reason = ''): Promise<StarChangeResult> {
    if (!Number.isInteger(amount) || amount <= 0 || amount > STAR_OPERATION_MAX) {
      return Promise.resolve({ error: 'invalid-amount' })
    }
    return this.change(userId, amount, 'stars_issue', reason)
  }

  adjust(userId: string, delta: number, reason = ''): Promise<StarChangeResult> {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > STAR_OPERATION_MAX) {
      return Promise.resolve({ error: 'invalid-amount' })
    }
    return this.change(userId, delta, 'stars_adjust', reason)
  }

  private change(
    userId: string,
    delta: number,
    type: StarChangeType,
    reason: string,
  ): Promise<StarChangeResult> {
    if (!canAdjustStars(this.currentRole)) return Promise.resolve({ error: 'forbidden' })
    const trimmedUser = typeof userId === 'string' ? userId.trim() : ''
    if (!trimmedUser) return Promise.resolve({ error: 'invalid-user' })
    const trimmedReason = typeof reason === 'string' ? reason.trim() : ''
    if (trimmedReason.length > STAR_REASON_MAX) {
      return Promise.resolve({ error: 'invalid-reason' })
    }
    return this.db.changeStars({
      userId: trimmedUser,
      delta,
      type,
      reason: trimmedReason,
    })
  }
}
