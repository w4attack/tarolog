export type Role = 'owner' | 'admin' | 'moderator' | 'support' | 'user'

export const ALL_ROLES: readonly Role[] = ['owner', 'admin', 'moderator', 'support', 'user']

/** Staff = may enter the admin section (FR-10). 'user' and guests may not. */
export const STAFF_ROLES: readonly Role[] = ['owner', 'admin', 'moderator', 'support']

export function isStaff(role: Role | null | undefined): boolean {
  return role != null && (STAFF_ROLES as readonly string[]).includes(role)
}

export function normalizeRole(raw: unknown): Role | null {
  return typeof raw === 'string' && (ALL_ROLES as readonly string[]).includes(raw)
    ? (raw as Role)
    : null
}

export interface RoleResult {
  role: Role | null
  error?: string
}

/** Storage port: RoleService talks to this, not to Supabase directly. */
export interface RoleDb {
  selectRole(): Promise<RoleResult>
}

/** What the guard/UI needs — easy to mock in tests. */
export interface RoleApi {
  getRole(): Promise<RoleResult>
}

/** Reads the current user's role (profiles.role, RLS own-row). */
export class RoleService implements RoleApi {
  constructor(private db: RoleDb) {}

  getRole(): Promise<RoleResult> {
    return this.db.selectRole()
  }
}

/** Fail-closed default: no backend wired yet → treated as non-staff. */
export const guestRoleApi: RoleApi = {
  getRole: () => Promise.resolve({ role: null }),
}
