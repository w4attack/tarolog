export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn'

export interface AuthResult {
  ok: boolean
  error?: string
  needsConfirmation?: boolean
  blocked?: boolean
}

/** Minimal shape of the Supabase auth API we use — easy to mock in tests. */
export interface AuthClient {
  signUp(credentials: { email: string; password: string }): Promise<{
    data: { user: unknown; session: unknown }
    error: { message: string } | null
  }>
  signInWithPassword(credentials: { email: string; password: string }): Promise<{
    data: { user: unknown; session: unknown }
    error: { message: string } | null
  }>
  signOut(): Promise<{ error: { message: string } | null }>
  getSession(): Promise<{ data: { session: unknown }; error: { message: string } | null }>
}

const EMPTY_FIELDS = 'Email and password are required'
const INVALID_EMAIL = 'Enter a valid email address'
const EMAIL_TOO_LONG = 'Email is too long'
const EMPTY_USERNAME_FIELDS = 'Username and password are required'
const INVALID_USERNAME = 'Username must be 3-24 characters: Latin letters, digits or underscore'
const USERNAME_PATTERN = /^[a-z0-9_]+$/
const PASSWORD_TOO_SHORT = 'Password must be at least 6 characters'
const PASSWORD_TOO_LONG = 'Password must be at most 72 characters'
const INVALID_CREDENTIALS = 'Invalid login credentials'
const CONNECTION_ERROR = 'Connection error. Please try again.'

/** Turn a thrown client/network error into a readable message (FR-1 offline edge). */
function messageOf(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : CONNECTION_ERROR
}

export const AUTH_EMAIL_MAX = 254
export const AUTH_PASSWORD_MIN = 6
export const AUTH_PASSWORD_MAX = 72
export const AUTH_USERNAME_MIN = 3
export const AUTH_USERNAME_MAX = 24
export const AUTH_USERNAME_EMAIL_DOMAIN = 'tarolog.local'

/** Usernames are case-insensitive and stored lowercase (T-962). */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

/** Supabase Auth needs an email; usernames map to a deterministic internal address (T-962). */
export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${AUTH_USERNAME_EMAIL_DOMAIN}`
}

function passwordError(password: string, requireMinPassword: boolean): string | null {
  if (password.length > AUTH_PASSWORD_MAX) return PASSWORD_TOO_LONG
  if (password.length < AUTH_PASSWORD_MIN) {
    return requireMinPassword ? PASSWORD_TOO_SHORT : INVALID_CREDENTIALS
  }
  return null
}

function validate(email: unknown, password: unknown, requireMinPassword: boolean): AuthResult | null {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return { ok: false, error: EMPTY_FIELDS }
  }
  const trimmed = email.trim()
  if (!trimmed || !password) return { ok: false, error: EMPTY_FIELDS }
  if (trimmed.length > AUTH_EMAIL_MAX) return { ok: false, error: EMAIL_TOO_LONG }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: false, error: INVALID_EMAIL }
  }
  const passwordInvalid = passwordError(password, requireMinPassword)
  if (passwordInvalid) return { ok: false, error: passwordInvalid }
  return null
}

function validateUsername(
  username: unknown,
  password: unknown,
  requireMinPassword: boolean,
): { email: string } | { error: string } {
  if (typeof username !== 'string' || typeof password !== 'string') {
    return { error: EMPTY_USERNAME_FIELDS }
  }
  const normalized = normalizeUsername(username)
  if (!normalized || !password) return { error: EMPTY_USERNAME_FIELDS }
  if (
    normalized.length < AUTH_USERNAME_MIN ||
    normalized.length > AUTH_USERNAME_MAX ||
    !USERNAME_PATTERN.test(normalized)
  ) {
    return { error: INVALID_USERNAME }
  }
  const passwordInvalid = passwordError(password, requireMinPassword)
  if (passwordInvalid) return { error: passwordInvalid }
  return { email: `${normalized}@${AUTH_USERNAME_EMAIL_DOMAIN}` }
}

/**
 * Session state machine over the Supabase auth API:
 * unknown -> signedIn/signedOut via restore(), signIn, signUp; signedIn -> signedOut via signOut.
 */
export class AuthService {
  private status: AuthStatus = 'unknown'
  private listeners: ((status: AuthStatus) => void)[] = []

  constructor(
    private client: AuthClient,
    private accountBlocked?: () => Promise<boolean>,
  ) {}

  getStatus(): AuthStatus {
    return this.status
  }

  subscribe(listener: (status: AuthStatus) => void): () => void {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  private setStatus(next: AuthStatus): void {
    if (this.status === next) return
    this.status = next
    for (const l of [...this.listeners]) l(next)
  }

  async signUp(email: string, password: string): Promise<AuthResult> {
    const invalid = validate(email, password, true)
    if (invalid) return invalid
    return this.performSignUp(email.trim(), password)
  }

  /** Sign up with a username (mapped to the internal Supabase Auth email, T-962). */
  async signUpWithUsername(username: string, password: string): Promise<AuthResult> {
    const checked = validateUsername(username, password, true)
    if ('error' in checked) return { ok: false, error: checked.error }
    return this.performSignUp(checked.email, password)
  }

  private async performSignUp(email: string, password: string): Promise<AuthResult> {
    let data: { user: unknown; session: unknown }
    let error: { message: string } | null
    try {
      const result = await this.client.signUp({ email, password })
      data = result.data
      error = result.error
    } catch (err) {
      this.setStatus('signedOut')
      return { ok: false, error: messageOf(err) }
    }
    if (error) {
      this.setStatus('signedOut')
      return { ok: false, error: error.message }
    }
    if (data.session) {
      this.setStatus('signedIn')
      return { ok: true }
    }
    this.setStatus('signedOut')
    return { ok: true, needsConfirmation: true }
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const invalid = validate(email, password, false)
    if (invalid) {
      this.setStatus('signedOut')
      return invalid
    }
    return this.performSignIn(email.trim(), password)
  }

  /** Sign in with a username (mapped to the internal Supabase Auth email, T-962). */
  async signInWithUsername(username: string, password: string): Promise<AuthResult> {
    const checked = validateUsername(username, password, false)
    if ('error' in checked) {
      this.setStatus('signedOut')
      return { ok: false, error: checked.error }
    }
    return this.performSignIn(checked.email, password)
  }

  private async performSignIn(email: string, password: string): Promise<AuthResult> {
    let data: { user: unknown; session: unknown }
    let error: { message: string } | null
    try {
      const result = await this.client.signInWithPassword({ email, password })
      data = result.data
      error = result.error
    } catch (err) {
      this.setStatus('signedOut')
      return { ok: false, error: messageOf(err) }
    }
    if (error) {
      this.setStatus('signedOut')
      return { ok: false, error: error.message }
    }
    if (data.session) {
      if (await this.isBlockedNow()) return this.rejectBlocked()
      this.setStatus('signedIn')
      return { ok: true }
    }
    this.setStatus('signedOut')
    return { ok: false, error: 'No session returned' }
  }

  private async isBlockedNow(): Promise<boolean> {
    if (!this.accountBlocked) return false
    try {
      return (await this.accountBlocked()) === true
    } catch {
      return false
    }
  }

  private async rejectBlocked(): Promise<AuthResult> {
    try {
      await this.client.signOut()
    } catch {
      // Sign-out is best-effort; the status must still drop to signedOut.
    }
    this.setStatus('signedOut')
    return { ok: false, blocked: true, error: 'account-blocked' }
  }

  async signOut(): Promise<AuthResult> {
    let error: { message: string } | null
    try {
      const result = await this.client.signOut()
      error = result.error
    } catch (err) {
      return { ok: false, error: messageOf(err) }
    }
    if (error) return { ok: false, error: error.message }
    this.setStatus('signedOut')
    return { ok: true }
  }

  /** Reflect the current Supabase session into local status (app start, multi-device). */
  async restore(): Promise<void> {
    let data: { session: unknown }
    let error: { message: string } | null
    try {
      const result = await this.client.getSession()
      data = result.data
      error = result.error
    } catch {
      this.setStatus('signedOut')
      return
    }
    if (error) {
      this.setStatus('signedOut')
      return
    }
    if (data.session && (await this.isBlockedNow())) {
      try {
        await this.client.signOut()
      } catch {
        // Best-effort cleanup of a blocked session.
      }
      this.setStatus('signedOut')
      return
    }
    this.setStatus(data.session ? 'signedIn' : 'signedOut')
  }
}
