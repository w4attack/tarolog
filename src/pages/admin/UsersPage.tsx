import { useEffect, useState } from 'react'
import type { Role } from '../../api/roles'
import {
  canManageUser,
  filterUsers,
  type AdminUser,
  type UsersAdminApi,
} from '../../api/admin/usersAdmin'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'

function roleLabel(t: Strings, role: Role): string {
  switch (role) {
    case 'owner':
      return t.adminUsersRoleOwner
    case 'admin':
      return t.adminUsersRoleAdmin
    case 'moderator':
      return t.adminUsersRoleModerator
    case 'support':
      return t.adminUsersRoleSupport
    default:
      return t.adminUsersRoleUser
  }
}

export default function UsersPage({
  api,
  currentRole = null,
}: {
  api?: UsersAdminApi
  currentRole?: Role | null
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [rows, setRows] = useState<AdminUser[] | null>(api ? null : [])
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)

  useEffect(() => {
    if (!api) return
    let cancelled = false
    api
      .listUsers('')
      .then((result) => {
        if (cancelled) return
        if (result.error) setError(result.error)
        else setRows(result.rows)
      })
      .catch(() => {
        if (!cancelled) setError('network')
      })
    return () => {
      cancelled = true
    }
  }, [api])

  async function handleToggle(user: AdminUser) {
    if (!api || pendingId) return
    setPendingId(user.id)
    setActionError(null)
    try {
      const result = user.blocked ? await api.unblock(user.id) : await api.block(user.id)
      if (result.error) {
        setActionError(result.error)
        return
      }
      if (result.user) {
        const updated = result.user
        setRows(
          (current) => current?.map((row) => (row.id === updated.id ? updated : row)) ?? null,
        )
      }
    } catch {
      setActionError('network')
    } finally {
      setPendingId(null)
    }
  }

  const visible = rows === null ? [] : filterUsers(rows, query)

  return (
    <section data-testid="users-page">
      <h1>{t.adminUsersTitle}</h1>
      {!api && <p role="alert">{t.adminUsersNoApi}</p>}
      {api && (
        <>
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
              margin: '0.75rem 0',
            }}
          >
            <span>{t.adminUsersSearchLabel}</span>
            <input
              type="search"
              data-testid="users-search"
              value={query}
              placeholder={t.adminUsersSearchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
              style={{
                padding: '0.35rem 0.6rem',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                background: 'var(--surface)',
                color: 'var(--fg)',
                font: 'inherit',
              }}
            />
          </label>
          {error && (
            <p role="alert">
              {t.adminUsersError} {error}
            </p>
          )}
          {actionError && (
            <p role="alert">
              {t.adminUsersActionError} {actionError}
            </p>
          )}
          {rows === null && !error && <p>{t.adminUsersLoading}</p>}
          {rows !== null && !error && visible.length === 0 && <p>{t.adminUsersEmpty}</p>}
          {rows !== null && !error && visible.length > 0 && (
            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              {visible.map((user) => (
                <li
                  key={user.id}
                  data-testid={`user-row-${user.id}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.5rem 1rem',
                    padding: '0.75rem',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    background: 'var(--surface)',
                  }}
                >
                  <strong>{user.displayName || '—'}</strong>
                  <span>{user.email || '—'}</span>
                  <span>{roleLabel(t, user.role)}</span>
                  <span>{user.blocked ? t.adminUsersBlocked : t.adminUsersActive}</span>
                  {canManageUser(currentRole, user) && (
                    <button
                      type="button"
                      data-testid={`user-toggle-${user.id}`}
                      disabled={pendingId === user.id}
                      onClick={() => handleToggle(user)}
                      style={{ marginLeft: 'auto' }}
                    >
                      {user.blocked ? t.adminUsersUnblock : t.adminUsersBlock}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
