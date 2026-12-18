import { describe, it, expect } from 'vitest'
import { StarsService, STAR_OPERATION_MAX, type StarsDb } from './stars'

function makeDb(startBalance = 0) {
  let balance = startBalance
  let applyCalls = 0
  const db: StarsDb = {
    async selectBalance() {
      return { balance }
    },
    async selectLedger() {
      return { rows: [] }
    },
    async applyChange(change) {
      applyCalls += 1
      balance = change.balanceAfter
      return {}
    },
  }
  return { db, get applyCalls() { return applyCalls } }
}

describe('StarsService bounds validation (T-913)', () => {
  it('caps a single operation at 1,000,000 stars', () => {
    expect(STAR_OPERATION_MAX).toBe(1_000_000)
  })

  it('issue rejects non-finite, fractional, non-positive and over-cap amounts without db calls', async () => {
    const { db, applyCalls } = makeDb(50)
    const service = new StarsService(db)
    const bad = [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      1.5,
      0,
      -1,
      -1_000_000,
      STAR_OPERATION_MAX + 1,
      Number.MAX_SAFE_INTEGER,
    ]
    for (const amount of bad) {
      expect(await service.issue(amount)).toEqual({ error: 'invalid-amount' })
    }
    expect(applyCalls).toBe(0)
  })

  it('issue accepts the exact maximum amount', async () => {
    const { db } = makeDb(0)
    const service = new StarsService(db)
    expect(await service.issue(STAR_OPERATION_MAX)).toEqual({ balance: STAR_OPERATION_MAX })
  })

  it('adjust rejects non-finite, fractional, zero and out-of-range deltas without db calls', async () => {
    const { db, applyCalls } = makeDb(50)
    const service = new StarsService(db)
    const bad = [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      1.5,
      -1.5,
      0,
      STAR_OPERATION_MAX + 1,
      -(STAR_OPERATION_MAX + 1),
    ]
    for (const delta of bad) {
      expect(await service.adjust(delta)).toEqual({ error: 'invalid-amount' })
    }
    expect(applyCalls).toBe(0)
  })

  it('adjust accepts the exact positive and negative maximum within the balance', async () => {
    const { db } = makeDb(STAR_OPERATION_MAX)
    const service = new StarsService(db)
    expect(await service.adjust(STAR_OPERATION_MAX)).toEqual({ balance: 2 * STAR_OPERATION_MAX })
    expect(await service.adjust(-STAR_OPERATION_MAX)).toEqual({ balance: STAR_OPERATION_MAX })
  })

  it('adjust still rejects a change that would make the balance negative', async () => {
    const { db, applyCalls } = makeDb(3)
    const service = new StarsService(db)
    expect(await service.adjust(-4)).toEqual({ error: 'insufficient-stars', balance: 3 })
    expect(applyCalls).toBe(0)
  })
})
