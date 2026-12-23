interface PostgrestErrorLike {
  message?: string
  code?: string
}

const KNOWN_ERRORS = new Set([
  'forbidden',
  'owner-protected',
  'cannot-modify-admin',
  'self-change',
  'invalid-role',
  'invalid-spread',
  'invalid-user',
  'user-not-found',
])

/** Maps PostgreSQL/RLS errors from admin RPCs to stable UI/service codes. */
export function mapAdminRpcError(error: PostgrestErrorLike | null | undefined): string {
  if (!error) return 'db-error'
  const message = error.message?.trim()
  if (message && KNOWN_ERRORS.has(message)) return message
  if (error.code === '42501') return 'permission-denied'
  if (error.code === 'P0002') return 'user-not-found'
  if (error.code === '22023') return message || 'invalid-input'
  return message || 'db-error'
}
