import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  canAdjustStars,
  type AdminStarUser,
  type StarsAdminApi,
} from '../../api/admin/starsAdmin'
import type { Role } from '../../api/roles'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'

interface StarsPageProps {
  api?: StarsAdminApi
  currentRole?: Role | null
}

type ChangeMode = 'issue' | 'adjust'

const fieldStyle = {
  display: 'flex',
  flexDirection: 'column' as const,
  gap: '0.25rem',
  minWidth: 0,
}

const controlStyle = {
  background: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  padding: '0.35rem 0.6rem',
  font: 'inherit',
  maxWidth: '100%',
}

function errorText(t: Strings, error: string): string {
  switch (error) {
    case 'forbidden':
      return t.adminStarsForbidden
    case 'invalid-amount':
      return t.adminStarsInvalidAmount
    case 'invalid-user':
    case 'user-not-found':
      return t.adminStarsInvalidUser
    case 'invalid-reason':
      return t.adminStarsInvalidReason
    case 'insufficient-stars':
      return t.adminStarsInsufficient
    case 'owner-protected':
      return t.adminStarsOwnerProtected
    default:
      return t.adminStarsChangeError
  }
}

/**
 * Stars issuance/adjustment screen (FR-17 AC-17.2). Optional props keep it
 * testable without a backend; the service and the server RPC enforce access,
 * no-negative balance, and append-only ledger/transaction records.
 */
export default function StarsPage({ api, currentRole = null }: StarsPageProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const allowed = canAdjustStars(currentRole)
  const [rows, setRows] = useState<AdminStarUser[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [userId, setUserId] = useState('')
  const [mode, setMode] = useState<ChangeMode>('issue')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  )
  const pendingRef = useRef(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!api || !allowed) return
    let cancelled = false
    api
      .listUsers('')
      .then((result) => {
        if (cancelled) return
        if (result.error) setLoadError(result.error)
        else {
          setRows(result.rows)
          setUserId((current) => current || result.rows[0]?.id || '')
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError('network')
      })
    return () => {
      cancelled = true
    }
  }, [api, allowed])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingRef.current || !api) return
    const parsed = amount.trim() === '' ? Number.NaN : Number(amount)
    const amountOk =
      Number.isInteger(parsed) &&
      Math.abs(parsed) <= 1_000_000 &&
      (mode === 'issue' ? parsed > 0 : parsed !== 0)
    if (!userId.trim()) {
      setMessage({ kind: 'error', text: t.adminStarsInvalidUser })
      return
    }
    if (!amountOk) {
      setMessage({ kind: 'error', text: t.adminStarsInvalidAmount })
      return
    }
    const trimmedReason = reason.trim()
    if (trimmedReason.length > 200) {
      setMessage({ kind: 'error', text: t.adminStarsInvalidReason })
      return
    }
    pendingRef.current = true
    setPending(true)
    setMessage(null)
    let result
    try {
      result =
        mode === 'issue'
          ? await api.issue(userId, parsed, trimmedReason)
          : await api.adjust(userId, parsed, trimmedReason)
    } catch {
      result = { error: 'request-failed' }
    }
    pendingRef.current = false
    if (!aliveRef.current) return
    setPending(false)
    if (result.error || typeof result.balance !== 'number') {
      setMessage({ kind: 'error', text: errorText(t, result.error ?? 'request-failed') })
      return
    }
    const nextBalance = result.balance
    setRows(
      (current) =>
        current?.map((row) => (row.id === userId ? { ...row, starsBalance: nextBalance } : row)) ??
        null,
    )
    setAmount('')
    setMessage({ kind: 'success', text: t.adminStarsSuccess.replace('{balance}', String(nextBalance)) })
  }

  const noUsers = rows !== null && rows.length === 0

  return (
    <section
      data-testid="stars-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h1 style={{ margin: 0 }}>{t.adminStarsTitle}</h1>
      {!api && (
        <p role="alert" data-testid="stars-no-api">
          {t.adminStarsNoApi}
        </p>
      )}
      {api && !allowed && (
        <p role="alert" data-testid="stars-forbidden">
          {t.adminStarsForbidden}
        </p>
      )}
      {api && allowed && (
        <>
          {loadError && (
            <p role="alert" data-testid="stars-load-error">
              {t.adminStarsLoadError} {loadError}
            </p>
          )}
          {rows === null && !loadError && <p>{t.adminStarsLoading}</p>}
          {noUsers && <p>{t.adminStarsEmpty}</p>}
          {rows !== null && rows.length > 0 && (
            <ul
              data-testid="stars-users"
              style={{
                listStyle: 'none',
                padding: 0,
                margin: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              {rows.map((user) => (
                <li
                  key={user.id}
                  data-testid={`stars-user-${user.id}`}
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
                  <span style={{ marginLeft: 'auto' }}>
                    {t.adminStarsBalance} {user.starsBalance}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form
            data-testid="stars-form"
            onSubmit={onSubmit}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}
          >
            <label htmlFor="stars-user" style={fieldStyle}>
              {t.adminStarsUser}
              <select
                id="stars-user"
                data-testid="stars-user"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                style={controlStyle}
              >
                {rows?.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.displayName || user.email || user.id}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="stars-mode" style={fieldStyle}>
              {t.adminStarsMode}
              <select
                id="stars-mode"
                data-testid="stars-mode"
                value={mode}
                onChange={(event) => setMode(event.target.value as ChangeMode)}
                style={controlStyle}
              >
                <option value="issue">{t.adminStarsModeIssue}</option>
                <option value="adjust">{t.adminStarsModeAdjust}</option>
              </select>
            </label>
            <label htmlFor="stars-amount" style={fieldStyle}>
              {t.adminStarsAmount}
              <input
                id="stars-amount"
                data-testid="stars-amount"
                type="number"
                step={1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                style={controlStyle}
              />
            </label>
            <label htmlFor="stars-reason" style={fieldStyle}>
              {t.adminStarsReason}
              <input
                id="stars-reason"
                data-testid="stars-reason"
                type="text"
                maxLength={200}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                style={controlStyle}
              />
            </label>
            <button type="submit" data-testid="stars-submit" disabled={pending || noUsers}>
              {pending ? t.adminStarsPending : t.adminStarsSubmit}
            </button>
          </form>
          {message?.kind === 'success' && (
            <p role="status" data-testid="stars-success" style={{ color: 'var(--accent)', margin: 0 }}>
              {message.text}
            </p>
          )}
          {message?.kind === 'error' && (
            <p role="alert" data-testid="stars-error" style={{ margin: 0 }}>
              {message.text}
            </p>
          )}
        </>
      )}
    </section>
  )
}
