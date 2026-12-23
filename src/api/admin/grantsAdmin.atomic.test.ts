import { describe, it, expect, vi } from 'vitest'
import {
  GrantsAdminService,
  type GrantsAdminAtomicDb,
} from './grantsAdmin'

const NOW = '2026-12-18T10:00:00.000Z'

describe('grants admin atomic RPC path (T-959)', () => {
  it('delegates a validated grant to the atomic db with trimmed input', async () => {
    const grantSpread = vi.fn().mockResolvedValue({ status: 'granted' })
    const db: GrantsAdminAtomicDb = { grantSpread }
    const service = new GrantsAdminService(db, 'support', () => NOW)
    const result = await service.grantSpread({
      userId: ' user-1 ',
      spreadKey: ' celtic-cross ',
      staffId: ' staff-1 ',
      meta: { reason: 'support-case' },
    })
    expect(result).toEqual({ status: 'granted' })
    expect(grantSpread).toHaveBeenCalledWith({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'staff-1',
      meta: { reason: 'support-case' },
    })
  })

  it('passes through already-unlocked and error results from the atomic db', async () => {
    const already: GrantsAdminAtomicDb = {
      grantSpread: vi.fn().mockResolvedValue({ status: 'already-unlocked' }),
    }
    expect(
      await new GrantsAdminService(already, 'moderator', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'already-unlocked' })

    const error: GrantsAdminAtomicDb = {
      grantSpread: vi.fn().mockResolvedValue({ status: 'error', error: 'permission-denied' }),
    }
    expect(
      await new GrantsAdminService(error, 'admin', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'permission-denied' })
  })

  it('still rejects non-staff and invalid input before calling the atomic db', async () => {
    const grantSpread = vi.fn()
    const db: GrantsAdminAtomicDb = { grantSpread }
    expect(
      await new GrantsAdminService(db, 'user', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'forbidden' })
    expect(
      await new GrantsAdminService(db, 'admin', () => NOW).grantSpread({
        userId: 'user-1',
        spreadKey: 'unknown',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'invalid-spread' })
    expect(grantSpread).not.toHaveBeenCalled()
  })
})
