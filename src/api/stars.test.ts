import { describe, it, expect } from 'vitest'
import { StarsService, type StarsDb, type StarLedgerEntry } from './stars'

interface FakeDb extends StarsDb {
  ledger: StarLedgerEntry[]
  applyCalls: number
}

function makeDb(startBalance = 0, overrides: Partial<StarsDb> = {}): FakeDb {
  let balance = startBalance
  const ledger: StarLedgerEntry[] = []
  const fake: FakeDb = {
    ledger,
    applyCalls: 0,
    async selectBalance() {
      return { balance }
    },
    async selectLedger() {
      return { rows: [...ledger] }
    },
    async applyChange(change) {
      fake.applyCalls += 1
      balance = change.balanceAfter
      ledger.push({
        delta: change.delta,
        balanceAfter: change.balanceAfter,
        reason: change.reason,
        createdAt: change.createdAt,
      })
      return {}
    },
    ...overrides,
  }
  return fake
}

describe('StarsService (T-036)', () => {
  it('issue adds a positive amount and records the ledger entry with balance_after', async () => {
    const db = makeDb(0)
    const service = new StarsService(db, () => '2026-12-18T10:00:00Z')
    const result = await service.issue(10, 'admin-issue')
    expect(result).toEqual({ balance: 10 })
    expect(db.ledger).toHaveLength(1)
    expect(db.ledger[0]).toEqual({
      delta: 10,
      balanceAfter: 10,
      reason: 'admin-issue',
      createdAt: '2026-12-18T10:00:00Z',
    })
  })

  it('issue rejects zero, negative and fractional amounts without touching the db', async () => {
    const db = makeDb(5)
    const service = new StarsService(db)
    for (const amount of [0, -5, 1.5]) {
      const result = await service.issue(amount)
      expect(result).toEqual({ error: 'invalid-amount' })
    }
    expect(db.applyCalls).toBe(0)
    expect(db.ledger).toHaveLength(0)
  })

  it('adjust can lower the balance when it stays non-negative', async () => {
    const db = makeDb(10)
    const service = new StarsService(db, () => '2026-12-18T11:00:00Z')
    const result = await service.adjust(-4, 'admin-adjust')
    expect(result).toEqual({ balance: 6 })
    expect(db.ledger[0]).toMatchObject({ delta: -4, balanceAfter: 6, reason: 'admin-adjust' })
  })

  it('adjust below zero is rejected and writes no ledger entry (edge)', async () => {
    const db = makeDb(3)
    const service = new StarsService(db)
    const result = await service.adjust(-5)
    expect(result).toEqual({ error: 'insufficient-stars', balance: 3 })
    expect(db.applyCalls).toBe(0)
    expect(db.ledger).toHaveLength(0)
    const balance = await service.getBalance()
    expect(balance).toEqual({ balance: 3 })
  })

  it('adjust down to exactly zero is allowed (balance_after >= 0)', async () => {
    const db = makeDb(5)
    const service = new StarsService(db)
    const result = await service.adjust(-5)
    expect(result).toEqual({ balance: 0 })
  })

  it('adjust rejects a zero delta', async () => {
    const db = makeDb(5)
    const service = new StarsService(db)
    expect(await service.adjust(0)).toEqual({ error: 'invalid-amount' })
    expect(db.applyCalls).toBe(0)
  })

  it('ledger history chains balance_after across several changes', async () => {
    const db = makeDb(0)
    const service = new StarsService(db)
    await service.issue(10)
    await service.issue(5)
    await service.adjust(-3)
    const { rows, error } = await service.getLedger()
    expect(error).toBeUndefined()
    expect(rows).toHaveLength(3)
    expect(rows.map((r) => r.balanceAfter)).toEqual([10, 15, 12])
    expect(rows.map((r) => r.delta)).toEqual([10, 5, -3])
  })

  it('a balance read error propagates from issue', async () => {
    const db = makeDb(0, { selectBalance: async () => ({ balance: 0, error: 'boom' }) })
    const service = new StarsService(db)
    expect(await service.issue(10)).toEqual({ error: 'boom' })
    const balance = await service.getBalance()
    expect(balance).toEqual({ balance: 0, error: 'boom' })
  })

  it('a write error propagates from adjust', async () => {
    const db = makeDb(10, { applyChange: async () => ({ error: 'write failed' }) })
    const service = new StarsService(db)
    expect(await service.adjust(-1)).toEqual({ error: 'write failed' })
  })

  it('getLedger passes through read errors', async () => {
    const db = makeDb(0, { selectLedger: async () => ({ rows: [], error: 'nope' }) })
    const service = new StarsService(db)
    expect(await service.getLedger()).toEqual({ rows: [], error: 'nope' })
  })
})
