import { describe, it, expect, vi } from 'vitest'
import type { Role } from '../roles'
import {
  RolesAdminService,
  isAssignableRole,
  type AdminUser,
  type RolesAdminDb,
} from './rolesAdmin'

type ActorRole = Role | null

interface UserRow extends AdminUser {}

function makeDb(initial: UserRow[]) {
  const rows = initial.map((row) => ({ ...row }))
  const listUsers = vi.fn(async () => ({ users: rows.map((row) => ({ ...row })) }))
  const getUser = vi.fn(async (userId: string) => {
    const row = rows.find((candidate) => candidate.id === userId)
    return { user: row ? { ...row } : null }
  })
  const updateRole = vi.fn(async (userId: string, role: Role) => {
    const row = rows.find((candidate) => candidate.id === userId)
    if (!row) return { error: 'user-not-found' }
    row.role = role
    return {}
  })
  const db: RolesAdminDb = { listUsers, getUser, updateRole }
  return { db, rows, listUsers, getUser, updateRole }
}

const BASE_USERS: UserRow[] = [
  { id: 'u-owner', displayName: 'Owner', email: 'owner@example.test', role: 'owner' },
  { id: 'u-admin', displayName: 'Admin', email: 'admin@example.test', role: 'admin' },
  { id: 'u-admin2', displayName: 'Admin Two', role: 'admin' },
  { id: 'u-mod', displayName: 'Moderator', email: 'mod@example.test', role: 'moderator' },
  { id: 'u-support', displayName: 'Support', role: 'support' },
  { id: 'u-user', displayName: 'User', email: 'user@example.test', role: 'user' },
]

function actorIdFor(role: ActorRole): string | null {
  if (role === null) return null
  return `x-${role}`
}

function targetIdFor(actorRole: ActorRole, targetRole: Role, self: boolean): string {
  if (self) return `x-${actorRole}`
  return `t-${targetRole}`
}

function makeMatrixDb(actorRole: ActorRole, targetRole: Role, self: boolean) {
  const users: UserRow[] = []
  const actorId = actorIdFor(actorRole)
  if (actorRole !== null && actorId) {
    users.push({ id: actorId, displayName: `Actor ${actorRole}`, role: actorRole })
  }
  const targetId = targetIdFor(actorRole, targetRole, self)
  if (!users.some((u) => u.id === targetId)) {
    users.push({ id: targetId, displayName: `Target ${targetRole}`, role: targetRole })
  }
  return { ...makeDb(users), actorId, targetId }
}

/**
 * Independent oracle for the FR-10 matrix:
 * - owner grants/revokes admin/moderator/support; nobody touches the owner;
 * - admin grants/revokes moderator/support only, never admins or self;
 * - everyone else is rejected.
 */
function expectedError(
  actorRole: ActorRole,
  targetRole: Role,
  targetId: string,
  actorId: string | null,
): string | null {
  if (actorRole !== 'owner' && actorRole !== 'admin') return 'forbidden'
  if (targetRole === 'owner') return 'owner-protected'
  if (actorRole === 'admin') {
    if (actorId !== null && targetId === actorId) return 'self-change'
    if (targetRole === 'admin') return 'cannot-modify-admin'
  }
  return null
}

describe('roles admin service: permission matrix (T-051, FR-10)', () => {
  const actorRoles: ActorRole[] = ['owner', 'admin', 'moderator', 'support', 'user', null]
  const targetRoles: Role[] = ['owner', 'admin', 'moderator', 'support', 'user']
  const assignRoles = ['admin', 'moderator', 'support'] as const

  for (const actorRole of actorRoles) {
    for (const targetRole of targetRoles) {
      for (const self of [false, true]) {
        if (self && actorRole === null) continue
        if (self && actorRole !== targetRole) continue

        it(`assign: actor=${actorRole ?? 'guest'} target=${targetRole}${self ? ' (self)' : ''}`, async () => {
          for (const nextRole of assignRoles) {
            const m = makeMatrixDb(actorRole, targetRole, self)
            const expected = expectedError(actorRole, targetRole, m.targetId, m.actorId)
            const service = new RolesAdminService(m.db, m.actorId)
            const result = await service.assignRole(m.targetId, nextRole)
            const adminGrantDenied = expected === null && actorRole === 'admin' && nextRole === 'admin'
            if (expected === null && !adminGrantDenied) {
              expect(result.ok).toBe(true)
              expect(result.user?.role).toBe(nextRole)
              expect(m.rows.find((u) => u.id === m.targetId)?.role).toBe(nextRole)
            } else {
              expect(result.ok).toBe(false)
              expect(result.error).toBe(adminGrantDenied ? 'forbidden' : expected)
              expect(m.updateRole).not.toHaveBeenCalled()
            }
          }
        })

        it(`revoke: actor=${actorRole ?? 'guest'} target=${targetRole}${self ? ' (self)' : ''}`, async () => {
          const m = makeMatrixDb(actorRole, targetRole, self)
          const expected = expectedError(actorRole, targetRole, m.targetId, m.actorId)
          const service = new RolesAdminService(m.db, m.actorId)
          const result = await service.revokeRole(m.targetId)
          if (expected === null) {
            expect(result.ok).toBe(true)
            expect(result.user?.role).toBe('user')
            expect(m.rows.find((u) => u.id === m.targetId)?.role).toBe('user')
          } else {
            expect(result.ok).toBe(false)
            expect(result.error).toBe(expected)
            expect(m.updateRole).not.toHaveBeenCalled()
            expect(m.rows.find((u) => u.id === m.targetId)?.role).toBe(targetRole)
          }
        })
      }
    }
  }

  it('owner can revoke an admin back to user (AC-10.2)', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-owner')
    const result = await service.revokeRole('u-admin')
    expect(result.ok).toBe(true)
    expect(result.user?.role).toBe('user')
    expect(m.updateRole).toHaveBeenCalledWith('u-admin', 'user')
  })

  it('nobody can change or revoke the owner (AC-10.1)', async () => {
    for (const actor of ['u-owner', 'u-admin', 'u-mod', 'u-support', 'u-user']) {
      const m = makeDb(BASE_USERS)
      const service = new RolesAdminService(m.db, actor)
      const expected = actor === 'u-owner' || actor === 'u-admin' ? 'owner-protected' : 'forbidden'
      const assigned = await service.assignRole('u-owner', 'admin')
      expect(assigned).toEqual({ ok: false, error: expected })
      const revoked = await service.revokeRole('u-owner')
      expect(revoked).toEqual({ ok: false, error: expected })
      expect(m.rows.find((u) => u.id === 'u-owner')?.role).toBe('owner')
      expect(m.updateRole).not.toHaveBeenCalled()
    }
  })

  it('admin cannot modify other admins or self-demote (AC-10.4)', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-admin')
    expect(await service.assignRole('u-admin2', 'moderator')).toEqual({
      ok: false,
      error: 'cannot-modify-admin',
    })
    expect(await service.revokeRole('u-admin2')).toEqual({
      ok: false,
      error: 'cannot-modify-admin',
    })
    expect(await service.assignRole('u-admin', 'moderator')).toEqual({
      ok: false,
      error: 'self-change',
    })
    expect(await service.revokeRole('u-admin')).toEqual({
      ok: false,
      error: 'self-change',
    })
    expect(m.updateRole).not.toHaveBeenCalled()
  })

  it('admin can grant/revoke moderator and support only (AC-10.4)', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-admin')
    expect(await service.assignRole('u-user', 'admin')).toEqual({ ok: false, error: 'forbidden' })
    expect(await service.assignRole('u-user', 'moderator')).toMatchObject({ ok: true })
    expect((await service.assignRole('u-user', 'support')).user?.role).toBe('support')
    const revoked = await service.revokeRole('u-user')
    expect(revoked.ok).toBe(true)
    expect(revoked.user?.role).toBe('user')
    expect(await service.assignRole('u-mod', 'admin')).toEqual({ ok: false, error: 'forbidden' })
    expect((await service.revokeRole('u-mod')).ok).toBe(true)
    expect((await service.revokeRole('u-support')).ok).toBe(true)
  })

  it('rejects non-staff callers for role changes and listing (AC-10.3)', async () => {
    for (const actor of ['u-mod', 'u-support', 'u-user']) {
      const m = makeDb(BASE_USERS)
      const service = new RolesAdminService(m.db, actor)
      expect(await service.assignRole('u-user', 'moderator')).toEqual({
        ok: false,
        error: 'forbidden',
      })
      expect(await service.revokeRole('u-user')).toEqual({ ok: false, error: 'forbidden' })
      expect(m.updateRole).not.toHaveBeenCalled()
    }
    const listDenied = makeDb(BASE_USERS)
    expect(await new RolesAdminService(listDenied.db, 'u-user').listUsers()).toEqual({
      users: [],
      error: 'forbidden',
    })
    const guestDb = makeDb(BASE_USERS)
    const guest = new RolesAdminService(guestDb.db, null)
    expect(await guest.listUsers()).toEqual({ users: [], error: 'forbidden' })
    expect(await guest.assignRole('u-user', 'moderator')).toEqual({
      ok: false,
      error: 'forbidden',
    })
  })

  it('rejects an unknown caller id as non-staff', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-missing')
    expect(await service.assignRole('u-user', 'moderator')).toEqual({
      ok: false,
      error: 'forbidden',
    })
  })
})

describe('roles admin service: validation and idempotency (T-051)', () => {
  it('exposes only admin/moderator/support as assignable roles', () => {
    expect(isAssignableRole('admin')).toBe(true)
    expect(isAssignableRole('moderator')).toBe(true)
    expect(isAssignableRole('support')).toBe(true)
    expect(isAssignableRole('owner')).toBe(false)
    expect(isAssignableRole('user')).toBe(false)
    expect(isAssignableRole('superuser')).toBe(false)
  })

  it('rejects invalid role values before touching the database', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-owner')
    for (const bad of ['owner', 'user', 'superuser', '', 'ADMIN', null, undefined, 42]) {
      const result = await service.assignRole('u-user', bad as unknown as string)
      expect(result).toEqual({ ok: false, error: 'invalid-role' })
    }
    expect(m.getUser).not.toHaveBeenCalled()
    expect(m.updateRole).not.toHaveBeenCalled()
  })

  it('rejects an unknown target user with user-not-found', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-owner')
    expect(await service.assignRole('ghost', 'moderator')).toEqual({
      ok: false,
      error: 'user-not-found',
    })
    expect(await service.revokeRole('ghost')).toEqual({ ok: false, error: 'user-not-found' })
    expect(m.updateRole).not.toHaveBeenCalled()
  })

  it('assigning the same role is idempotent and skips the write', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-owner')
    const result = await service.assignRole('u-mod', 'moderator')
    expect(result.ok).toBe(true)
    expect(result.user?.role).toBe('moderator')
    expect(m.updateRole).not.toHaveBeenCalled()
  })

  it('revoking a plain user is an idempotent no-op for staff', async () => {
    const m = makeDb(BASE_USERS)
    const service = new RolesAdminService(m.db, 'u-owner')
    const result = await service.revokeRole('u-user')
    expect(result.ok).toBe(true)
    expect(result.user?.role).toBe('user')
    expect(m.updateRole).not.toHaveBeenCalled()
  })

  it('lists users with roles for staff callers', async () => {
    const m = makeDb(BASE_USERS)
    const result = await new RolesAdminService(m.db, 'u-owner').listUsers()
    expect(result.error).toBeUndefined()
    expect(result.users).toHaveLength(BASE_USERS.length)
    expect(result.users.find((u) => u.id === 'u-admin')).toEqual({
      id: 'u-admin',
      displayName: 'Admin',
      email: 'admin@example.test',
      role: 'admin',
    })
    expect(result.users.find((u) => u.id === 'u-admin2')?.email).toBeUndefined()
    expect(await new RolesAdminService(m.db, 'u-mod').listUsers()).toMatchObject({
      users: expect.any(Array),
    })
  })

  it('propagates database errors from listing, actor lookup and target lookup', async () => {
    const listError: RolesAdminDb = {
      listUsers: async () => ({ users: [], error: 'list-boom' }),
      getUser: async () => ({
        user: { id: 'u-owner', displayName: 'Owner', role: 'owner' },
      }),
      updateRole: async () => ({}),
    }
    expect(await new RolesAdminService(listError, 'u-owner').listUsers()).toEqual({
      users: [],
      error: 'list-boom',
    })

    const actorError: RolesAdminDb = {
      listUsers: async () => ({ users: [] }),
      getUser: async () => ({ user: null, error: 'actor-boom' }),
      updateRole: async () => ({}),
    }
    expect(await new RolesAdminService(actorError, 'u-owner').listUsers()).toEqual({
      users: [],
      error: 'actor-boom',
    })

    const targetError: RolesAdminDb = {
      listUsers: async () => ({ users: [] }),
      getUser: async (id) =>
        id === 'u-owner'
          ? { user: { id: 'u-owner', displayName: 'Owner', role: 'owner' } }
          : { user: null, error: 'target-boom' },
      updateRole: async () => ({}),
    }
    expect(await new RolesAdminService(targetError, 'u-owner').assignRole('u-x', 'support')).toEqual({
      ok: false,
      error: 'target-boom',
    })
  })

  it('propagates an update error without claiming success', async () => {
    const db: RolesAdminDb = {
      listUsers: async () => ({ users: [] }),
      getUser: async (id) => ({
        user:
          id === 'u-owner'
            ? { id: 'u-owner', displayName: 'Owner', role: 'owner' }
            : { id: 'u-user', displayName: 'User', role: 'user' },
      }),
      updateRole: async () => ({ error: 'rls-denied' }),
    }
    const result = await new RolesAdminService(db, 'u-owner').assignRole('u-user', 'support')
    expect(result).toEqual({ ok: false, error: 'rls-denied' })
  })
})

describe('roles admin service: revocation is immediate (T-051, AC-10.4 edge)', () => {
  it('a revoked admin loses access on the very next service call (no cache)', async () => {
    const m = makeDb(BASE_USERS)
    const bob = new RolesAdminService(m.db, 'u-admin')
    expect((await bob.listUsers()).error).toBeUndefined()
    expect((await bob.assignRole('u-user', 'moderator')).ok).toBe(true)

    const owner = new RolesAdminService(m.db, 'u-owner')
    const revoked = await owner.revokeRole('u-admin')
    expect(revoked.ok).toBe(true)
    expect(revoked.user?.role).toBe('user')

    expect(await bob.listUsers()).toEqual({ users: [], error: 'forbidden' })
    expect(await bob.assignRole('u-support', 'moderator')).toEqual({
      ok: false,
      error: 'forbidden',
    })
    expect(await bob.revokeRole('u-support')).toEqual({ ok: false, error: 'forbidden' })
  })

  it('a fresh actor lookup after revoke reports the user role', async () => {
    const m = makeDb(BASE_USERS)
    const owner = new RolesAdminService(m.db, 'u-owner')
    await owner.revokeRole('u-admin')
    const lookup = await m.getUser('u-admin')
    expect(lookup.user?.role).toBe('user')
  })
})
