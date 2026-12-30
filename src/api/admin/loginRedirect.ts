import type { Role } from '../roles'

export const LOGIN_REDIRECT_CONFIG_KEY = 'login_redirect'

export const LOGIN_REDIRECT_TARGETS = [
  'home',
  'profile',
  'history',
  'favorites',
  'consultant',
] as const
export type LoginRedirectTarget = (typeof LOGIN_REDIRECT_TARGETS)[number]

export const DEFAULT_LOGIN_REDIRECT: LoginRedirectTarget = 'home'

export const LOGIN_REDIRECT_PATHS: Record<LoginRedirectTarget, string> = {
  home: '/',
  profile: '/profile',
  history: '/history',
  favorites: '/favorites',
  consultant: '/consultant',
}

const SAVE_ROLES: readonly Role[] = ['owner', 'admin']

export interface LoginRedirectDb {
  selectAppConfig(key: string): Promise<{ value: unknown; error?: string }>
  upsertAppConfig(key: string, value: unknown): Promise<{ error?: string }>
}

export interface LoginRedirectApi {
  get(): Promise<{ target: LoginRedirectTarget; error?: string }>
  save(
    target: LoginRedirectTarget,
    role?: Role | null,
  ): Promise<{ ok: true; target: LoginRedirectTarget } | { ok: false; error: string }>
}

export function parseLoginRedirect(raw: unknown): LoginRedirectTarget {
  return typeof raw === 'string' && (LOGIN_REDIRECT_TARGETS as readonly string[]).includes(raw)
    ? (raw as LoginRedirectTarget)
    : DEFAULT_LOGIN_REDIRECT
}

/** Route path a user is sent to after a successful sign-in/sign-up. */
export function loginRedirectPath(raw: unknown): string {
  return LOGIN_REDIRECT_PATHS[parseLoginRedirect(raw)]
}

export class LoginRedirectService implements LoginRedirectApi {
  constructor(
    private db: LoginRedirectDb,
    private defaultRole: Role | null = null,
  ) {}

  async get(): Promise<{ target: LoginRedirectTarget; error?: string }> {
    const result = await this.db.selectAppConfig(LOGIN_REDIRECT_CONFIG_KEY)
    if (result.error) return { target: DEFAULT_LOGIN_REDIRECT, error: result.error }
    return { target: parseLoginRedirect(result.value) }
  }

  async save(
    target: LoginRedirectTarget,
    role: Role | null = this.defaultRole,
  ): Promise<{ ok: true; target: LoginRedirectTarget } | { ok: false; error: string }> {
    if (!role || !(SAVE_ROLES as readonly string[]).includes(role)) {
      return { ok: false, error: 'forbidden' }
    }
    if (!(LOGIN_REDIRECT_TARGETS as readonly string[]).includes(target)) {
      return { ok: false, error: 'invalid-target' }
    }
    const result = await this.db.upsertAppConfig(LOGIN_REDIRECT_CONFIG_KEY, target)
    if (result.error) return { ok: false, error: result.error }
    return { ok: true, target }
  }
}
