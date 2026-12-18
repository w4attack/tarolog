import { describe, it, expect, vi } from 'vitest'
import type { Role } from '../roles'
import {
  UsersAdminService,
  canManageUser,
  filterUsers,
  isSignInAllowed,
  type AdminUser,
  type UsersAdminDb,
} from './usersAdmin'

const USERS: AdminUser[] = [
  { id: 'owner-1', displayName: 'Olga Owner', email: 'Owner@Example.com', role: 'owner', blocked: false },
  { id: 'admin-1', displayName: 'Adam Admin', email: 'adam@example.com', role: 'admin', blocked: false },
  { id: 'mod-1', displayName: 'Mary Moderator', email: 'mary@example.com', role: 'moderator', blocked: false },
  { id: 'sup-1', displayName: 'Sam Support', email: 'sam@example.com', role: 'support', blocked: false },
  { id: 'user-1', displayName: 'Ivan User', email: 'ivan@example.com', role: 'user', blocked: false },
  { id: 'user-2', displayName: 'Blocked Bob', email: 'bob@example.com', role: 'user', blocked: true },
]

function makeDb(overrides: Partial<UsersAdminDb> = {}) {
  const selectUsers = vi.fn().mockResolvedValue({ rows: USERS })
  const updateBlocked = vi.fn().mockResolvedValue({})
  const db: UsersAdminDb = { selectUsers, updateBlocked, ...overrides }
  return { db, selectUsers, updateBlocked }
}

function makeService(role: Role | null | undefined, overrides: Partial<UsersAdminDb> = {}) {
  const { db, selectUsers, updateBlocked } = makeDb(overrides)
  return { svc: new UsersAdminService(db, role), selectUsers, updateBlocked }
}

describe('users admin service (T-052): listing and search', () => {
  it('lists all users when the query is empty or whitespace (AC-11.1)', async () => {
    const { svc, selectUsers } = makeService('owner')
    for (const query of [undefined, '', '   ']) {
      const result = await svc.listUsers(query)
      expect(result.error).toBeUndefined()
      expect(result.rows).toEqual(USERS)
    }
    expect(selectUsers).toHaveBeenCalledTimes(3)
  })

  it('filters by name case-insensitively and trims the query (AC-11.3)', async () => {
    const { svc } = makeService('owner')
    const result = await svc.listUsers('  iVaN  ')
    expect(result.rows.map((row) => row.id)).toEqual(['user-1'])
  })

  it('filters by email case-insensitively (AC-11.3)', async () => {
    const { svc } = makeService('owner')
    const byFullEmail = await svc.listUsers('ADAM@EXAMPLE.COM')
    expect(byFullEmail.rows.map((row) => row.id)).toEqual(['admin-1'])
    const byPartialEmail = await svc.listUsers('owner@example')
    expect(byPartialEmail.rows.map((row) => row.id)).toEqual(['owner-1'])
  })

  it('filters by partial name and returns an empty list when nothing matches', async () => {
    const { svc } = makeService('owner')
    expect((await svc.listUsers('mary')).rows.map((row) => row.id)).toEqual(['mod-1'])
    expect((await svc.listUsers('no-such-user')).rows).toEqual([])
  })

  it('filterUsers handles Cyrillic names case-insensitively', () => {
    const rows: AdminUser[] = [
      { id: 'ru-1', displayName: 'Иван Петров', email: 'ivan@example.com', role: 'user', blocked: false },
      { id: 'ru-2', displayName: 'Ольга', email: 'olga@example.com', role: 'user', blocked: false },
    ]
    expect(filterUsers(rows, '  ИВАН ').map((row) => row.id)).toEqual(['ru-1'])
    expect(filterUsers(rows, 'ольга').map((row) => row.id)).toEqual(['ru-2'])
    expect(filterUsers(rows, '').map((row) => row.id)).toEqual(['ru-1', 'ru-2'])
  })

  it('propagates a database error from listing', async () => {
    const { svc } = makeService('owner', {
      selectUsers: vi.fn().mockResolvedValue({ rows: [], error: 'boom' }),
    })
    expect(await svc.listUsers('ivan')).toEqual({ rows: [], error: 'boom' })
  })
})

describe('users admin service (T-052): block and unblock rules', () => {
  it('an owner can block and unblock a regular user', async () => {
    const { svc, updateBlocked } = makeService('owner')
    const blocked = await svc.block('user-1')
    expect(blocked).toEqual({ user: { ...USERS[4], blocked: true } })
    expect(updateBlocked).toHaveBeenCalledWith('user-1', true)

    const unblocked = await svc.unblock('user-2')
    expect(unblocked).toEqual({ user: { ...USERS[5], blocked: false } })
    expect(updateBlocked).toHaveBeenCalledWith('user-2', false)
  })

  it.each(['admin-1', 'mod-1', 'sup-1', 'user-1'])(
    'an owner can block any non-owner user (%s)',
    async (userId) => {
      const { svc, updateBlocked } = makeService('owner')
      const result = await svc.block(userId)
      expect(result.error).toBeUndefined()
      expect(result.user?.blocked).toBe(true)
      expect(updateBlocked).toHaveBeenCalledWith(userId, true)
    },
  )

  it('an admin can block and unblock a regular user', async () => {
    const { svc, updateBlocked } = makeService('admin')
    expect((await svc.block('user-1')).error).toBeUndefined()
    expect(updateBlocked).toHaveBeenCalledWith('user-1', true)
    expect((await svc.unblock('user-2')).error).toBeUndefined()
    expect(updateBlocked).toHaveBeenCalledWith('user-2', false)
  })

  it.each(['owner-1', 'admin-1', 'mod-1', 'sup-1'])(
    'an admin cannot block or unblock staff user %s',
    async (userId) => {
      const { svc, updateBlocked } = makeService('admin')
      const block = await svc.block(userId)
      expect(block.error).toBe(userId === 'owner-1' ? 'owner-protected' : 'forbidden')
      const unblock = await svc.unblock(userId)
      expect(unblock.error).toBe(userId === 'owner-1' ? 'owner-protected' : 'forbidden')
      expect(updateBlocked).not.toHaveBeenCalled()
    },
  )

  it('the owner cannot be blocked or unblocked by anyone, including the owner', async () => {
    for (const caller of ['owner', 'admin'] as const) {
      const { svc, updateBlocked } = makeService(caller)
      expect(await svc.block('owner-1')).toEqual({ error: 'owner-protected' })
      expect(await svc.unblock('owner-1')).toEqual({ error: 'owner-protected' })
      expect(updateBlocked).not.toHaveBeenCalled()
    }
  })

  it.each(['user', 'moderator', 'support', null, undefined] as const)(
    'rejects non-admin caller %s for block and unblock',
    async (caller) => {
      const { svc, updateBlocked } = makeService(caller)
      expect(await svc.block('user-1')).toEqual({ error: 'forbidden' })
      expect(await svc.unblock('user-1')).toEqual({ error: 'forbidden' })
      expect(updateBlocked).not.toHaveBeenCalled()
    },
  )

  it('rejects an unknown user for block and unblock', async () => {
    const { svc, updateBlocked } = makeService('owner')
    expect(await svc.block('missing')).toEqual({ error: 'user-not-found' })
    expect(await svc.unblock('missing')).toEqual({ error: 'user-not-found' })
    expect(updateBlocked).not.toHaveBeenCalled()
  })

  it('block and unblock are idempotent (no redundant write)', async () => {
    const { svc, updateBlocked } = makeService('owner')
    const alreadyBlocked = await svc.block('user-2')
    expect(alreadyBlocked).toEqual({ user: USERS[5] })
    const alreadyActive = await svc.unblock('user-1')
    expect(alreadyActive).toEqual({ user: USERS[4] })
    expect(updateBlocked).not.toHaveBeenCalled()
  })

  it('propagates a write error and a read error during block', async () => {
    const write = makeService('owner', {
      updateBlocked: vi.fn().mockResolvedValue({ error: 'write-denied' }),
    })
    expect(await write.svc.block('user-1')).toEqual({ error: 'write-denied' })

    const read = makeService('owner', {
      selectUsers: vi.fn().mockResolvedValue({ rows: [], error: 'read-denied' }),
    })
    expect(await read.svc.block('user-1')).toEqual({ error: 'read-denied' })
    expect(read.updateBlocked).not.toHaveBeenCalled()
  })
})

describe('blocked user predicate and management helper (AC-11.2)', () => {
  it('isSignInAllowed returns false only for blocked users, and fails closed on missing users', () => {
    expect(isSignInAllowed({ blocked: false })).toBe(true)
    expect(isSignInAllowed({ blocked: true })).toBe(false)
    expect(isSignInAllowed(null)).toBe(false)
    expect(isSignInAllowed(undefined)).toBe(false)
  })

  it('a blocked user is rejected while an active one is allowed from the service list', async () => {
    const { svc } = makeService('owner')
    const { rows } = await svc.listUsers('')
    const bob = rows.find((row) => row.id === 'user-2')
    const ivan = rows.find((row) => row.id === 'user-1')
    expect(isSignInAllowed(bob)).toBe(false)
    expect(isSignInAllowed(ivan)).toBe(true)
  })

  it('canManageUser mirrors the role hierarchy', () => {
    const owner = { role: 'owner' as const }
    const admin = { role: 'admin' as const }
    const moderator = { role: 'moderator' as const }
    const support = { role: 'support' as const }
    const user = { role: 'user' as const }
    expect(canManageUser('owner', owner)).toBe(false)
    expect(canManageUser('owner', admin)).toBe(true)
    expect(canManageUser('owner', moderator)).toBe(true)
    expect(canManageUser('owner', support)).toBe(true)
    expect(canManageUser('owner', user)).toBe(true)
    expect(canManageUser('admin', owner)).toBe(false)
    expect(canManageUser('admin', admin)).toBe(false)
    expect(canManageUser('admin', moderator)).toBe(false)
    expect(canManageUser('admin', support)).toBe(false)
    expect(canManageUser('admin', user)).toBe(true)
    for (const caller of ['user', 'moderator', 'support', null] as const) {
      expect(canManageUser(caller, user)).toBe(false)
    }
  })
})
