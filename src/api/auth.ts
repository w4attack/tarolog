export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn'

export interface AuthResult {
  ok: boolean
  error?: string
  needsConfirmation?: boolean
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
const CONNECTION_ERROR = 'Connection error. Please try again.'

/** Turn a thrown client/network error into a readable message (FR-1 offline edge). */
function messageOf(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' && message ? message : CONNECTION_ERROR
}

function validate(email: string, password: string): AuthResult | null {
  if (!email.trim() || !password) return { ok: false, error: EMPTY_FIELDS }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { ok: false, error: INVALID_EMAIL }
  }
  return null
}

/**
 * Session state machine over the Supabase auth API:
 * unknown -> signedIn/signedOut via restore(), signIn, signUp; signedIn -> signedOut via signOut.
 */
export class AuthService {
  private status: AuthStatus = 'unknown'
  private listeners: ((status: AuthStatus) => void)[] = []

  constructor(private client: AuthClient) {}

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
    const invalid = validate(email, password)
    if (invalid) return invalid
    let data: { user: unknown; session: unknown }
    let error: { message: string } | null
    try {
      const result = await this.client.signUp({ email: email.trim(), password })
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
    const invalid = validate(email, password)
    if (invalid) return invalid
    let data: { user: unknown; session: unknown }
    let error: { message: string } | null
    try {
      const result = await this.client.signInWithPassword({ email: email.trim(), password })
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
    return { ok: false, error: 'No session returned' }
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
    this.setStatus(data.session ? 'signedIn' : 'signedOut')
  }
}
