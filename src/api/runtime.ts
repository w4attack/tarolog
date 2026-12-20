import { AuthService, type AuthClient } from './auth'
import { createClientFromEnv } from './client'

/** Build the live auth service from Vite env; returns undefined when Supabase is not configured. */
export function createAuthServiceFromEnv(): AuthService | undefined {
  try {
    const client = createClientFromEnv()
    const authClient: AuthClient = {
      signUp: (credentials) => client.auth.signUp(credentials),
      signInWithPassword: (credentials) => client.auth.signInWithPassword(credentials),
      signOut: () => client.auth.signOut(),
      getSession: () => client.auth.getSession(),
    }
    return new AuthService(authClient)
  } catch {
    return undefined
  }
}
