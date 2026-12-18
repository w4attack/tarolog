import type { Role } from '../roles'

export interface AdminUser {
  id: string
  displayName: string
  email: string
  role: Role
  blocked: boolean
}

/** Storage port: UsersAdminService talks to this, not to Supabase directly. */
export interface UsersAdminDb {
  selectUsers(): Promise<{ rows: AdminUser[]; error?: string }>
  updateBlocked(userId: string, blocked: boolean): Promise<{ error?: string }>
}

export interface UserMutationResult {
  user?: AdminUser
  error?: string
}

/** What the admin UI needs from users management — easy to mock in tests. */
export interface UsersAdminApi {
  listUsers(query?: string): Promise<{ rows: AdminUser[]; error?: string }>
  block(userId: string): Promise<UserMutationResult>
  unblock(userId: string): Promise<UserMutationResult>
}

/** Case-insensitive search by display name or email; an empty query returns all. */
export function filterUsers(rows: AdminUser[], query?: string): AdminUser[] {
  const q = (query ?? '').trim().toLowerCase()
  if (!q) return rows.slice()
  return rows.filter(
    (row) => row.displayName.toLowerCase().includes(q) || row.email.toLowerCase().includes(q),
  )
}

/**
 * RBAC matrix (FR-10 / FR-11): owner manages any non-owner; admin manages
 * regular users only; the owner row is never manageable; other roles cannot.
 */
export function canManageUser(
  caller: Role | null | undefined,
  target: Pick<AdminUser, 'role'>,
): boolean {
  if (caller !== 'owner' && caller !== 'admin') return false
  if (target.role === 'owner') return false
  if (caller === 'admin' && target.role !== 'user') return false
  return true
}

/** AC-11.2: a blocked user cannot sign in or perform protected actions. */
export function isSignInAllowed(user: Pick<AdminUser, 'blocked'> | null | undefined): boolean {
  return user != null && !user.blocked
}

export class UsersAdminService implements UsersAdminApi {
  constructor(
    private db: UsersAdminDb,
    private currentRole: Role | null = null,
  ) {}

  async listUsers(query = ''): Promise<{ rows: AdminUser[]; error?: string }> {
    const result = await this.db.selectUsers()
    if (result.error) return { rows: [], error: result.error }
    return { rows: filterUsers(result.rows, query) }
  }

  block(userId: string): Promise<UserMutationResult> {
    return this.setBlocked(userId, true)
  }

  unblock(userId: string): Promise<UserMutationResult> {
    return this.setBlocked(userId, false)
  }

  private async setBlocked(userId: string, blocked: boolean): Promise<UserMutationResult> {
    if (this.currentRole !== 'owner' && this.currentRole !== 'admin') {
      return { error: 'forbidden' }
    }
    const { rows, error } = await this.db.selectUsers()
    if (error) return { error }
    const target = rows.find((row) => row.id === userId)
    if (!target) return { error: 'user-not-found' }
    if (target.role === 'owner') return { error: 'owner-protected' }
    if (!canManageUser(this.currentRole, target)) return { error: 'forbidden' }
    if (target.blocked === blocked) return { user: target }
    const update = await this.db.updateBlocked(userId, blocked)
    if (update.error) return { error: update.error }
    return { user: { ...target, blocked } }
  }
}
