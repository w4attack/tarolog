import { isStaff, type Role } from '../roles'

export type AssignableRole = 'admin' | 'moderator' | 'support'

export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['admin', 'moderator', 'support']

export function isAssignableRole(value: unknown): value is AssignableRole {
  return typeof value === 'string' && (ASSIGNABLE_ROLES as readonly string[]).includes(value)
}

export interface AdminUser {
  id: string
  displayName: string
  email?: string
  role: Role
}

export interface RolesAdminListResult {
  users: AdminUser[]
  error?: string
}

export interface RoleChangeResult {
  ok: boolean
  user?: AdminUser
  error?: string
}

export interface RolesAdminUserResult {
  user: AdminUser | null
  error?: string
}

/** Storage port for role management; talks to profiles, never to Supabase directly. */
export interface RolesAdminDb {
  listUsers(): Promise<RolesAdminListResult>
  getUser(userId: string): Promise<RolesAdminUserResult>
  updateRole(userId: string, role: Role): Promise<{ error?: string }>
}

/** What the admin UI needs — easy to fake in tests. */
export interface RolesAdminApi {
  listUsers(): Promise<RolesAdminListResult>
  assignRole(targetUserId: string, role: string): Promise<RoleChangeResult>
  revokeRole(targetUserId: string): Promise<RoleChangeResult>
}

/**
 * Pure FR-10 permission matrix. Returns null when the change is allowed, or a
 * stable error code. Also used by the UI to hide/disable disallowed actions.
 */
export function evaluateRoleChange(
  actorRole: Role | null | undefined,
  actorId: string | null | undefined,
  target: AdminUser | null,
  nextRole: Role,
): string | null {
  if (actorRole !== 'owner' && actorRole !== 'admin') return 'forbidden'
  if (!target) return 'user-not-found'
  if (target.role === 'owner') return 'owner-protected'
  if (nextRole === 'owner') return 'owner-protected'
  if (nextRole !== 'admin' && nextRole !== 'moderator' && nextRole !== 'support' && nextRole !== 'user') {
    return 'invalid-role'
  }
  if (actorRole === 'admin') {
    if (actorId != null && target.id === actorId) return 'self-change'
    if (target.role === 'admin') return 'cannot-modify-admin'
    if (nextRole === 'admin') return 'forbidden'
  }
  return null
}

/**
 * Role management service (FR-10). Reads the caller's role from the DB on every
 * call (no cache), so a revocation takes effect on the very next operation.
 */
export class RolesAdminService implements RolesAdminApi {
  constructor(
    private db: RolesAdminDb,
    private actorId: string | null | undefined,
  ) {}

  private async loadActor(): Promise<{ actor: AdminUser | null; error?: string }> {
    if (!this.actorId) return { actor: null }
    const result = await this.db.getUser(this.actorId)
    if (result.error) return { actor: null, error: result.error }
    return { actor: result.user }
  }

  async listUsers(): Promise<RolesAdminListResult> {
    const { actor, error } = await this.loadActor()
    if (error) return { users: [], error }
    if (!actor || !isStaff(actor.role)) return { users: [], error: 'forbidden' }
    return this.db.listUsers()
  }

  async assignRole(targetUserId: string, role: string): Promise<RoleChangeResult> {
    if (!isAssignableRole(role)) return { ok: false, error: 'invalid-role' }
    return this.applyChange(targetUserId, role)
  }

  async revokeRole(targetUserId: string): Promise<RoleChangeResult> {
    return this.applyChange(targetUserId, 'user')
  }

  private async applyChange(targetUserId: string, nextRole: Role): Promise<RoleChangeResult> {
    const { actor, error } = await this.loadActor()
    if (error) return { ok: false, error }
    if (!actor || !isStaff(actor.role)) return { ok: false, error: 'forbidden' }

    const targetResult = await this.db.getUser(targetUserId)
    if (targetResult.error) return { ok: false, error: targetResult.error }
    const target = targetResult.user
    const denied = evaluateRoleChange(actor.role, actor.id, target, nextRole)
    if (denied) return { ok: false, error: denied }
    if (!target) return { ok: false, error: 'user-not-found' }
    if (target.role === nextRole) return { ok: true, user: target }

    const update = await this.db.updateRole(targetUserId, nextRole)
    if (update.error) return { ok: false, error: update.error }
    return { ok: true, user: { ...target, role: nextRole } }
  }
}
