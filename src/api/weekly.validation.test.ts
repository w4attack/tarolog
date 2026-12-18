import { describe, it, expect, vi } from 'vitest'
import { WeeklyService, type WeeklyConfig, type WeeklyDb } from './weekly'

function makeDb() {
  const findClaim = vi.fn().mockResolvedValue(null)
  const insertClaim = vi.fn().mockResolvedValue({
    claim: { weekStart: '2026-12-14', spreadKey: 'three-card' },
  })
  const db: WeeklyDb = { findClaim, insertClaim }
  return { db, findClaim, insertClaim }
}

const MODE_A: WeeklyConfig = { mode: 'spread_of_week', spreadOfWeek: 'celtic-cross' }
const MODE_B: WeeklyConfig = { mode: 'any_spread', spreadOfWeek: null }
const WED = new Date('2026-12-16T10:00:00Z')

function service(db: WeeklyDb, config: WeeklyConfig) {
  return new WeeklyService(db, config, () => WED)
}

describe('WeeklyService validation (T-913)', () => {
  it('rejects an unknown spread key on claim with zero db calls', async () => {
    const { db, findClaim, insertClaim } = makeDb()
    const result = await service(db, MODE_B).claim('not-a-spread')
    expect(result).toEqual({ status: 'error', error: 'invalid-spread' })
    expect(findClaim).not.toHaveBeenCalled()
    expect(insertClaim).not.toHaveBeenCalled()
  })

  it('rejects empty, whitespace and padded spread keys on claim with zero db calls', async () => {
    for (const key of ['', '   ', '\t', ' three-card', 'three-card ']) {
      const { db, findClaim, insertClaim } = makeDb()
      const result = await service(db, MODE_B).claim(key)
      expect(result).toEqual({ status: 'error', error: 'invalid-spread' })
      expect(findClaim).not.toHaveBeenCalled()
      expect(insertClaim).not.toHaveBeenCalled()
    }
  })

  it('rejects a non-string spread key on claim with zero db calls', async () => {
    const { db, findClaim, insertClaim } = makeDb()
    const result = await service(db, MODE_B).claim(123 as unknown as string)
    expect(result).toEqual({ status: 'error', error: 'invalid-spread' })
    expect(findClaim).not.toHaveBeenCalled()
    expect(insertClaim).not.toHaveBeenCalled()
  })

  it('rejects an unknown spread key in mode A before eligibility is checked', async () => {
    const { db, findClaim, insertClaim } = makeDb()
    const result = await service(db, MODE_A).claim('unknown-spread')
    expect(result).toEqual({ status: 'error', error: 'invalid-spread' })
    expect(findClaim).not.toHaveBeenCalled()
    expect(insertClaim).not.toHaveBeenCalled()
  })

  it('accepts every known canonical spread key in mode B', async () => {
    for (const key of ['card-of-the-day', 'single-pull', 'three-card', 'horseshoe', 'celtic-cross']) {
      const { db, insertClaim } = makeDb()
      const result = await service(db, MODE_B).claim(key)
      expect(result).toMatchObject({ status: 'claimed', weekStart: '2026-12-14' })
      expect(insertClaim).toHaveBeenCalledWith({ weekStart: '2026-12-14', spreadKey: key })
    }
  })

  it('getFreeState rejects an unknown spread key without querying the db', async () => {
    const { db, findClaim } = makeDb()
    expect(await service(db, MODE_B).getFreeState('unknown-spread')).toEqual({
      status: 'not-eligible',
    })
    expect(await service(db, MODE_B).getFreeState('  ')).toEqual({ status: 'not-eligible' })
    expect(findClaim).not.toHaveBeenCalled()
  })
})
