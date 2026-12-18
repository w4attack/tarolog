import { describe, it, expect, vi } from 'vitest'
import { WeeklyService, type WeeklyConfig, type WeeklyDb } from './weekly'

function makeDb(overrides: Partial<WeeklyDb> = {}): WeeklyDb & {
  findClaim: ReturnType<typeof vi.fn>
  insertClaim: ReturnType<typeof vi.fn>
} {
  return {
    findClaim: vi.fn().mockResolvedValue(null),
    insertClaim: vi.fn().mockResolvedValue({
      claim: { weekStart: '2026-12-14', spreadKey: 'three-card' },
    }),
    ...overrides,
  } as ReturnType<typeof makeDb>
}

const MODE_A: WeeklyConfig = { mode: 'spread_of_week', spreadOfWeek: 'celtic-cross' }
const MODE_B: WeeklyConfig = { mode: 'any_spread', spreadOfWeek: null }
const WED = new Date('2026-12-16T10:00:00Z')

function service(db: WeeklyDb, config: WeeklyConfig, now: () => Date = () => WED) {
  return new WeeklyService(db, config, now)
}

describe('WeeklyService claim (T-034)', () => {
  it('first claim of the week succeeds and records the week start (AC-8.1)', async () => {
    const db = makeDb()
    const result = await service(db, MODE_A).claim('celtic-cross')
    expect(result).toMatchObject({ status: 'claimed', weekStart: '2026-12-14' })
    expect(db.insertClaim).toHaveBeenCalledWith({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
  })

  it('a second claim in the same week is blocked with the next reset date (AC-8.2)', async () => {
    const db = makeDb({
      findClaim: vi.fn().mockResolvedValue({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' }),
    })
    const result = await service(db, MODE_A).claim('celtic-cross')
    expect(result).toMatchObject({
      status: 'blocked',
      reason: 'already-claimed',
      nextResetAt: '2026-12-21T00:00:00.000Z',
    })
    expect(db.insertClaim).not.toHaveBeenCalled()
  })

  it('a cross-device race (unique violation) is blocked, not a second free use (AC-8.3)', async () => {
    const db = makeDb({
      insertClaim: vi.fn().mockResolvedValue({ conflict: true }),
    })
    const result = await service(db, MODE_A).claim('celtic-cross')
    expect(result).toMatchObject({ status: 'blocked', reason: 'already-claimed' })
  })

  it('week rollover resets the allowance: next week claims again', async () => {
    let now = WED
    const db = makeDb()
    const svc = service(db, MODE_A, () => now)
    expect((await svc.claim('celtic-cross')).status).toBe('claimed')

    db.findClaim.mockResolvedValue({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
    expect((await svc.claim('celtic-cross')).status).toBe('blocked')

    now = new Date('2026-12-23T10:00:00Z')
    db.findClaim.mockResolvedValue(null)
    const next = await svc.claim('celtic-cross')
    expect(next).toMatchObject({ status: 'claimed', weekStart: '2026-12-21' })
    expect(db.findClaim).toHaveBeenLastCalledWith('2026-12-21')
    expect(db.insertClaim).toHaveBeenLastCalledWith({
      weekStart: '2026-12-21',
      spreadKey: 'celtic-cross',
    })
  })

  it('mode A blocks a claim on a spread that is not the spread of the week', async () => {
    const db = makeDb()
    const result = await service(db, MODE_A).claim('three-card')
    expect(result).toMatchObject({ status: 'blocked', reason: 'not-eligible' })
    expect(db.findClaim).not.toHaveBeenCalled()
    expect(db.insertClaim).not.toHaveBeenCalled()
  })

  it('mode A with no configured spread of the week is not eligible', async () => {
    const db = makeDb()
    const result = await service(db, { mode: 'spread_of_week', spreadOfWeek: null }).claim('celtic-cross')
    expect(result).toMatchObject({ status: 'blocked', reason: 'not-eligible' })
    expect(db.insertClaim).not.toHaveBeenCalled()
  })

  it('mode B allows any single paid spread once per week', async () => {
    const db = makeDb()
    const svc = service(db, MODE_B)
    expect((await svc.claim('three-card')).status).toBe('claimed')
    expect(db.insertClaim).toHaveBeenCalledWith({ weekStart: '2026-12-14', spreadKey: 'three-card' })

    db.findClaim.mockResolvedValue({ weekStart: '2026-12-14', spreadKey: 'three-card' })
    expect(await svc.claim('single-pull')).toMatchObject({
      status: 'blocked',
      reason: 'already-claimed',
    })
    expect(db.insertClaim).toHaveBeenCalledTimes(1)
  })

  it('a db error surfaces as an error result', async () => {
    const db = makeDb({ insertClaim: vi.fn().mockResolvedValue({ error: 'rls denied' }) })
    const result = await service(db, MODE_A).claim('celtic-cross')
    expect(result).toEqual({ status: 'error', error: 'rls denied' })
  })

  it('an insert without a row and without conflict is an error, not a claim', async () => {
    const db = makeDb({ insertClaim: vi.fn().mockResolvedValue({}) })
    const result = await service(db, MODE_A).claim('celtic-cross')
    expect(result).toEqual({ status: 'error', error: 'claim-failed' })
  })
})

describe('WeeklyService free state (T-034)', () => {
  it('available when the spread is eligible and no claim exists this week', async () => {
    const db = makeDb()
    expect(await service(db, MODE_A).getFreeState('celtic-cross')).toEqual({ status: 'available' })
    expect(db.findClaim).toHaveBeenCalledWith('2026-12-14')
  })

  it('not-eligible for other spreads in mode A', async () => {
    const db = makeDb()
    expect(await service(db, MODE_A).getFreeState('three-card')).toEqual({ status: 'not-eligible' })
    expect(db.findClaim).not.toHaveBeenCalled()
  })

  it('claimed for this spread after the weekly claim (drawing allowed)', async () => {
    const db = makeDb({
      findClaim: vi.fn().mockResolvedValue({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' }),
    })
    expect(await service(db, MODE_A).getFreeState('celtic-cross')).toEqual({
      status: 'claimed',
      nextResetAt: '2026-12-21T00:00:00.000Z',
    })
  })

  it('mode B: spent after claiming another spread this week (no second free use)', async () => {
    const db = makeDb({
      findClaim: vi.fn().mockResolvedValue({ weekStart: '2026-12-14', spreadKey: 'three-card' }),
    })
    expect(await service(db, MODE_B).getFreeState('single-pull')).toEqual({
      status: 'spent',
      nextResetAt: '2026-12-21T00:00:00.000Z',
    })
    expect(await service(db, MODE_B).getFreeState('three-card')).toMatchObject({ status: 'claimed' })
  })

  it('available again after the week rolls over', async () => {
    const now = new Date('2026-12-23T10:00:00Z')
    const oldClaim = { weekStart: '2026-12-14', spreadKey: 'celtic-cross' }
    const db = makeDb({
      findClaim: vi.fn().mockImplementation(async (weekStart: string) =>
        weekStart === oldClaim.weekStart ? oldClaim : null,
      ),
    })
    expect(await service(db, MODE_A, () => now).getFreeState('celtic-cross')).toEqual({
      status: 'available',
    })
    expect(db.findClaim).toHaveBeenCalledWith('2026-12-21')
  })
})
