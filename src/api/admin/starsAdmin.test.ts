import { describe, it, expect, vi } from 'vitest'
import type { Role } from '../roles'
import {
  AdminStarsService,
  canAdjustStars,
  STAR_REASON_MAX,
  type AdminStarUser,
  type AdminStarsDb,
} from './starsAdmin'

const USERS: AdminStarUser[] = [
  {
    id: 'u1',
    displayName: 'Ivan',
    email: 'ivan@example.test',
    role: 'user',
    blocked: false,
    starsBalance: 10,
  },
  {
    id: 'u2',
    displayName: 'Anna',
    email: 'anna@example.test',
    role: 'moderator',
    blocked: false,
    starsBalance: 0,
  },
]

function makeDb(
  options: {
    users?: AdminStarUser[]
    listError?: string
    changeError?: string
    balance?: number
  } = {},
) {
  const selectUsers = vi.fn(async () =>
    options.listError ? { rows: [], error: options.listError } : { rows: options.users ?? USERS },
  )
  const changeStars = vi.fn(async () =>
    options.changeError ? { error: options.changeError } : { balance: options.balance ?? 15 },
  )
  const db: AdminStarsDb = { selectUsers, changeStars }
  return { db, selectUsers, changeStars }
}

describe('admin stars service (T-961, FR-17, AC-17.2)', () => {
  it('allows only owner and admin to adjust stars', () => {
    expect(canAdjustStars('owner')).toBe(true)
    expect(canAdjustStars('admin')).toBe(true)
    for (const role of ['moderator', 'support', 'user', null, undefined] as const) {
      expect(canAdjustStars(role)).toBe(false)
    }
  })

  it('lists users and balances for staff adjusters and filters by name or email', async () => {
    const fake = makeDb()
    const service = new AdminStarsService(fake.db, 'owner')
    expect(await service.listUsers()).toEqual({ rows: USERS })
    expect(await service.listUsers('anna')).toEqual({ rows: [USERS[1]] })
    expect(await service.listUsers('IVAN@')).toEqual({ rows: [USERS[0]] })
    expect(fake.selectUsers).toHaveBeenCalledTimes(3)
  })

  it('refuses listing for non-adjuster roles without touching the database', async () => {
    for (const role of ['moderator', 'support', 'user', null] as Array<Role | null>) {
      const fake = makeDb()
      const service = new AdminStarsService(fake.db, role)
      expect(await service.listUsers()).toEqual({ rows: [], error: 'forbidden' })
      expect(fake.selectUsers).not.toHaveBeenCalled()
    }
  })

  it('issues positive stars and trims input', async () => {
    const fake = makeDb({ balance: 15 })
    const service = new AdminStarsService(fake.db, 'owner')
    const result = await service.issue(' u1 ', 5, '  promo  ')
    expect(result).toEqual({ balance: 15 })
    expect(fake.changeStars).toHaveBeenCalledWith({
      userId: 'u1',
      delta: 5,
      type: 'stars_issue',
      reason: 'promo',
    })
  })

  it('adjusts stars by a signed delta, including negative adjustments', async () => {
    const fake = makeDb({ balance: 7 })
    const service = new AdminStarsService(fake.db, 'admin')
    const result = await service.adjust('u1', -3)
    expect(result).toEqual({ balance: 7 })
    expect(fake.changeStars).toHaveBeenCalledWith({
      userId: 'u1',
      delta: -3,
      type: 'stars_adjust',
      reason: '',
    })
  })

  it('rejects invalid amounts and reasons before calling the database', async () => {
    const fake = makeDb()
    const service = new AdminStarsService(fake.db, 'owner')
    for (const bad of [0, -1, 1.5, Number.NaN, 1_000_001]) {
      expect(await service.issue('u1', bad)).toEqual({ error: 'invalid-amount' })
    }
    for (const bad of [0, 0.5, Number.NaN, 1_000_001, -1_000_001]) {
      expect(await service.adjust('u1', bad)).toEqual({ error: 'invalid-amount' })
    }
    expect(await service.issue('u1', 5, 'x'.repeat(STAR_REASON_MAX + 1))).toEqual({
      error: 'invalid-reason',
    })
    expect(await service.issue('   ', 5)).toEqual({ error: 'invalid-user' })
    expect(fake.changeStars).not.toHaveBeenCalled()
  })

  it('accepts boundary amounts and the maximum reason length', async () => {
    const fake = makeDb({ balance: 1_000_000 })
    const service = new AdminStarsService(fake.db, 'admin')
    const reason = 'r'.repeat(STAR_REASON_MAX)
    expect(await service.issue('u1', 1_000_000, reason)).toEqual({ balance: 1_000_000 })
    expect(await service.adjust('u1', -1_000_000)).toEqual({ balance: 1_000_000 })
    expect(fake.changeStars).toHaveBeenCalledTimes(2)
  })

  it('refuses issuance and adjustment for non-adjuster roles without calling the database', async () => {
    for (const role of ['moderator', 'support', 'user', null] as Array<Role | null>) {
      const fake = makeDb()
      const service = new AdminStarsService(fake.db, role)
      expect(await service.issue('u1', 5)).toEqual({ error: 'forbidden' })
      expect(await service.adjust('u1', -5)).toEqual({ error: 'forbidden' })
      expect(fake.changeStars).not.toHaveBeenCalled()
    }
  })

  it('propagates database errors from list and change operations', async () => {
    const listBroken = makeDb({ listError: 'network' })
    expect(await new AdminStarsService(listBroken.db, 'owner').listUsers()).toEqual({
      rows: [],
      error: 'network',
    })
    const changeBroken = makeDb({ changeError: 'insufficient-stars' })
    expect(await new AdminStarsService(changeBroken.db, 'owner').adjust('u1', -99)).toEqual({
      error: 'insufficient-stars',
    })
  })
})
