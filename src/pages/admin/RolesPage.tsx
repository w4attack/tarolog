import { useEffect, useMemo, useState } from 'react'
import { isStaff, type Role } from '../../api/roles'
import {
  ASSIGNABLE_ROLES,
  evaluateRoleChange,
  type AdminUser,
  type AssignableRole,
  type RolesAdminApi,
} from '../../api/admin/rolesAdmin'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'

interface RolesPageProps {
  api?: RolesAdminApi
  currentRole?: Role | null
  currentUserId?: string
}

function roleLabel(role: Role, t: Strings): string {
  switch (role) {
    case 'owner':
      return t.adminRolesRoleOwner
    case 'admin':
      return t.adminRolesRoleAdmin
    case 'moderator':
      return t.adminRolesRoleModerator
    case 'support':
      return t.adminRolesRoleSupport
    case 'user':
      return t.adminRolesRoleUser
  }
}

function assignLabel(role: AssignableRole, t: Strings): string {
  switch (role) {
    case 'admin':
      return t.adminRolesMakeAdmin
    case 'moderator':
      return t.adminRolesMakeModerator
    case 'support':
      return t.adminRolesMakeSupport
  }
}

function changeErrorText(code: string, t: Strings): string {
  switch (code) {
    case 'forbidden':
      return t.adminRolesErrForbidden
    case 'owner-protected':
      return t.adminRolesErrOwnerProtected
    case 'cannot-modify-admin':
      return t.adminRolesErrCannotModifyAdmin
    case 'self-change':
      return t.adminRolesErrSelf
    case 'invalid-role':
      return t.adminRolesErrInvalidRole
    case 'user-not-found':
      return t.adminRolesErrUserNotFound
    default:
      return `${t.adminRolesError} ${code}`
  }
}

function loadErrorText(detail: string | undefined, t: Strings): string {
  if (!detail) return t.adminRolesLoadError
  const known = changeErrorText(detail, t)
  return known.startsWith(t.adminRolesError) ? `${t.adminRolesLoadError} ${detail}` : known
}

export default function RolesPage({
  api,
  currentRole = null,
  currentUserId,
}: RolesPageProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const hasStaffAccess = isStaff(currentRole)
  const canLoad = api !== undefined && hasStaffAccess

  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [loadError, setLoadError] = useState<{ detail?: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!api || !hasStaffAccess) return
    let cancelled = false
    api.listUsers().then(
      (result) => {
        if (cancelled) return
        if (result.error) setLoadError({ detail: result.error })
        else setUsers(result.users)
      },
      () => {
        if (!cancelled) setLoadError({})
      },
    )
    return () => {
      cancelled = true
    }
  }, [api, hasStaffAccess])

  const filtered = useMemo(() => {
    const all = users ?? []
    const needle = query.trim().toLowerCase()
    if (!needle) return all
    return all.filter(
      (user) =>
        user.displayName.toLowerCase().includes(needle) ||
        (user.email ?? '').toLowerCase().includes(needle) ||
        user.id.toLowerCase().includes(needle),
    )
  }, [users, query])

  function applyChange(user: AdminUser, nextRole: Role, result: { ok: boolean; user?: AdminUser; error?: string }) {
    if (result.ok) {
      setUsers((previous) =>
        (previous ?? []).map((candidate) =>
          candidate.id === user.id ? (result.user ?? { ...candidate, role: nextRole }) : candidate,
        ),
      )
      setSuccess(t.adminRolesSaved)
    } else {
      setActionError(changeErrorText(result.error ?? '', t))
    }
  }

  async function handleAssign(user: AdminUser, nextRole: AssignableRole) {
    if (!api || busyId) return
    setBusyId(user.id)
    setSuccess(null)
    setActionError(null)
    try {
      applyChange(user, nextRole, await api.assignRole(user.id, nextRole))
    } catch {
      setActionError(t.adminRolesError)
    } finally {
      setBusyId(null)
    }
  }

  async function handleRevoke(user: AdminUser) {
    if (!api || busyId) return
    setBusyId(user.id)
    setSuccess(null)
    setActionError(null)
    try {
      applyChange(user, 'user', await api.revokeRole(user.id))
    } catch {
      setActionError(t.adminRolesError)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section data-testid="roles-page">
      <h1>{t.adminRolesTitle}</h1>

      {api === undefined && (
        <p role="alert" data-testid="roles-error">
          {t.adminRolesUnavailable}
        </p>
      )}

      {api !== undefined && !hasStaffAccess && (
        <p role="alert" data-testid="roles-forbidden">
          {t.adminRolesForbidden}
        </p>
      )}

      {canLoad && users === null && !loadError && (
        <p data-testid="roles-loading">{t.adminRolesLoading}</p>
      )}

      {canLoad && loadError && (
        <p role="alert" data-testid="roles-error">
          {loadErrorText(loadError.detail, t)}
        </p>
      )}

      {canLoad && users !== null && (
        <>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'center',
              marginBottom: '0.75rem',
            }}
          >
            <label htmlFor="roles-search">{t.adminRolesSearchLabel}</label>
            <input
              id="roles-search"
              type="search"
              value={query}
              placeholder={t.adminRolesSearchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
              style={{ flex: '1 1 12rem', minWidth: 0, padding: '0.35rem 0.5rem' }}
            />
          </div>

          {success && (
            <p role="status" data-testid="roles-success">
              {success}
            </p>
          )}
          {actionError && (
            <p role="alert" data-testid="roles-error">
              {actionError}
            </p>
          )}

          {users.length === 0 && <p data-testid="roles-empty">{t.adminRolesEmpty}</p>}
          {users.length > 0 && filtered.length === 0 && (
            <p data-testid="roles-no-match">{t.adminRolesNoMatch}</p>
          )}

          {filtered.length > 0 && (
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filtered.map((user) => (
                <li
                  key={user.id}
                  data-testid={`role-user-${user.id}`}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    padding: '0.75rem',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div>
                      <strong>{user.displayName || user.id}</strong>
                    </div>
                    {user.email && <div style={{ color: 'var(--muted)' }}>{user.email}</div>}
                    <div>
                      {t.adminRolesRoleLabel}: {roleLabel(user.role, t)}
                    </div>
                    {user.role === 'owner' && (
                      <div style={{ color: 'var(--muted)' }}>{t.adminRolesOwnerHint}</div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {ASSIGNABLE_ROLES.map((nextRole) => {
                      if (user.role === nextRole) return null
                      if (evaluateRoleChange(currentRole, currentUserId, user, nextRole) !== null) {
                        return null
                      }
                      return (
                        <button
                          key={nextRole}
                          type="button"
                          data-testid={`role-assign-${user.id}-${nextRole}`}
                          disabled={busyId === user.id}
                          onClick={() => handleAssign(user, nextRole)}
                        >
                          {assignLabel(nextRole, t)}
                        </button>
                      )
                    })}
                    {user.role !== 'user' &&
                      evaluateRoleChange(currentRole, currentUserId, user, 'user') === null && (
                        <button
                          type="button"
                          data-testid={`role-revoke-${user.id}`}
                          disabled={busyId === user.id}
                          onClick={() => handleRevoke(user)}
                        >
                          {t.adminRolesRevoke}
                        </button>
                      )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
