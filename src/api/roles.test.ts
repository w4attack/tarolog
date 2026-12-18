import { describe, it, expect } from 'vitest'
import {
  ALL_ROLES,
  STAFF_ROLES,
  isStaff,
  normalizeRole,
  RoleService,
  guestRoleApi,
  type Role,
  type RoleDb,
} from './roles'

describe('role catalog and staff check (T-050)', () => {
  it('lists exactly the five schema roles', () => {
    expect([...ALL_ROLES].sort()).toEqual(['admin', 'moderator', 'owner', 'support', 'user'])
  })

  it('marks owner/admin/moderator/support as staff and user as non-staff', () => {
    expect([...STAFF_ROLES]).toEqual(['owner', 'admin', 'moderator', 'support'])
    expect(isStaff('owner')).toBe(true)
    expect(isStaff('admin')).toBe(true)
    expect(isStaff('moderator')).toBe(true)
    expect(isStaff('support')).toBe(true)
    expect(isStaff('user')).toBe(false)
  })

  it('treats missing roles as non-staff (guests fail closed)', () => {
    expect(isStaff(null)).toBe(false)
    expect(isStaff(undefined)).toBe(false)
    expect(isStaff('' as unknown as Role)).toBe(false)
  })

  it('normalizes unknown role strings to null', () => {
    expect(normalizeRole('owner')).toBe('owner')
    expect(normalizeRole('superuser')).toBeNull()
    expect(normalizeRole(undefined)).toBeNull()
    expect(normalizeRole(42)).toBeNull()
  })
})

describe('role per user (T-050)', () => {
  it('returns the role for the current user for every role in the catalog', async () => {
    for (const role of ALL_ROLES) {
      const db: RoleDb = { selectRole: async () => ({ role }) }
      expect((await new RoleService(db).getRole()).role).toBe(role)
    }
  })

  it('resolves each user to their own role and staff status', async () => {
    const users: Record<string, Role> = {
      alice: 'owner',
      bob: 'admin',
      carol: 'moderator',
      dave: 'support',
      erin: 'user',
    }
    for (const role of Object.values(users)) {
      const db: RoleDb = { selectRole: async () => ({ role }) }
      const result = await new RoleService(db).getRole()
      expect(result.role).toBe(role)
      expect(isStaff(result.role)).toBe(STAFF_ROLES.includes(role))
    }
  })

  it('returns a null role with an error when the lookup fails', async () => {
    const db: RoleDb = { selectRole: async () => ({ role: null, error: 'denied' }) }
    expect(await new RoleService(db).getRole()).toEqual({ role: null, error: 'denied' })
  })

  it('guestRoleApi fails closed with no role', async () => {
    expect(await guestRoleApi.getRole()).toEqual({ role: null })
  })
})
