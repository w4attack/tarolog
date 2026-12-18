export interface StarLedgerEntry {
  delta: number
  balanceAfter: number
  reason: string
  createdAt: string
}

/** Storage port: StarsService talks to this, not to Supabase directly. */
export interface StarsDb {
  selectBalance(): Promise<{ balance: number; error?: string }>
  selectLedger(): Promise<{ rows: StarLedgerEntry[]; error?: string }>
  applyChange(change: {
    delta: number
    balanceAfter: number
    reason: string
    createdAt: string
  }): Promise<{ error?: string }>
}

export interface BalanceResult {
  balance: number
  error?: string
}

export interface LedgerResult {
  rows: StarLedgerEntry[]
  error?: string
}

export interface ChangeResult {
  balance?: number
  error?: string
}

/** What the UI/admin needs from stars — easy to mock in component tests. */
export interface StarsApi {
  getBalance(): Promise<BalanceResult>
  getLedger(): Promise<LedgerResult>
  issue(amount: number, reason?: string): Promise<ChangeResult>
  adjust(delta: number, reason?: string): Promise<ChangeResult>
}

export const STAR_OPERATION_MAX = 1_000_000

/**
 * No-negative rule: any change that would put the balance below 0 is rejected
 * before a ledger entry is written (FR-17 AC-17.2 edge).
 *
 * True atomicity against concurrent writers (two admins adjusting at once)
 * cannot be guaranteed by this client-side read-modify-write flow; it requires
 * the server-side RPC for star updates.
 */
export class StarsService implements StarsApi {
  constructor(
    private db: StarsDb,
    private now: () => string = () => new Date().toISOString(),
  ) {}

  getBalance(): Promise<BalanceResult> {
    return this.db.selectBalance()
  }

  getLedger(): Promise<LedgerResult> {
    return this.db.selectLedger()
  }

  issue(amount: number, reason = ''): Promise<ChangeResult> {
    if (!Number.isInteger(amount) || amount <= 0 || amount > STAR_OPERATION_MAX) {
      return Promise.resolve({ error: 'invalid-amount' })
    }
    return this.apply(+amount, reason)
  }

  adjust(delta: number, reason = ''): Promise<ChangeResult> {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > STAR_OPERATION_MAX) {
      return Promise.resolve({ error: 'invalid-amount' })
    }
    return this.apply(delta, reason)
  }

  private async apply(delta: number, reason: string): Promise<ChangeResult> {
    const { balance, error } = await this.db.selectBalance()
    if (error) return { error }
    const next = balance + delta
    if (next < 0) return { error: 'insufficient-stars', balance }
    const result = await this.db.applyChange({
      delta,
      balanceAfter: next,
      reason,
      createdAt: this.now(),
    })
    if (result.error) return { error: result.error }
    return { balance: next }
  }
}
