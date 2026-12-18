import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { loadCatalog } from '../../catalog/data'
import type { CatalogSpread } from '../../catalog/catalog'
import { isStaff, type Role } from '../../api/roles'
import type { GrantSpreadResult, GrantsAdminApi } from '../../api/admin/grantsAdmin'
import { useLang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'

interface GrantPageProps {
  api?: GrantsAdminApi
  currentRole?: Role | null
  spreads?: CatalogSpread[]
  staffId?: string
}

type Message =
  | { kind: 'success'; text: string }
  | { kind: 'already'; text: string }
  | { kind: 'error'; text: string }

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

/**
 * Manual spread grant screen (FR-12). Optional props keep it testable and
 * safe without a wired backend: a missing API yields a localized error.
 * The service (not the page) is the real permission check; RLS is the shield.
 */
export default function GrantPage({
  api,
  currentRole,
  spreads,
  staffId = '',
}: GrantPageProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const list = useMemo(() => spreads ?? loadCatalog(lang), [spreads, lang])
  const [userId, setUserId] = useState('')
  const [spreadKey, setSpreadKey] = useState(list[0]?.key ?? '')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const pendingRef = useRef(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const forbidden = currentRole !== undefined && !isStaff(currentRole)
  const selectedSpreadKey = spreadKey

  function errorText(error: string): string {
    if (error === 'forbidden') return t.adminGrantForbidden
    if (error === 'invalid-user') return t.adminGrantInvalidUser
    if (error === 'invalid-spread') return t.adminGrantInvalidSpread
    return t.adminGrantError
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingRef.current) return
    if (forbidden) {
      setMessage({ kind: 'error', text: t.adminGrantForbidden })
      return
    }
    if (!api) {
      setMessage({ kind: 'error', text: t.adminGrantNoApi })
      return
    }
    const trimmedUser = userId.trim()
    if (!trimmedUser) {
      setMessage({ kind: 'error', text: t.adminGrantInvalidUser })
      return
    }
    if (!selectedSpreadKey) {
      setMessage({ kind: 'error', text: t.adminGrantInvalidSpread })
      return
    }
    pendingRef.current = true
    setPending(true)
    setMessage(null)
    let result: GrantSpreadResult
    try {
      result = await api.grantSpread({
        userId: trimmedUser,
        spreadKey: selectedSpreadKey,
        staffId,
      })
    } catch {
      result = { status: 'error', error: 'request-failed' }
    }
    pendingRef.current = false
    if (!aliveRef.current) return
    setPending(false)
    if (result.status === 'granted') {
      setMessage({ kind: 'success', text: t.adminGrantSuccess })
    } else if (result.status === 'already-unlocked') {
      setMessage({ kind: 'already', text: t.adminGrantAlready })
    } else {
      setMessage({ kind: 'error', text: errorText(result.error) })
    }
  }

  return (
    <section
      data-testid="grant-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h1 style={{ margin: 0 }}>{t.adminGrantTitle}</h1>
      {forbidden ? (
        <p role="alert" data-testid="grant-forbidden">
          {t.adminGrantForbidden}
        </p>
      ) : (
        <form
          data-testid="grant-form"
          onSubmit={onSubmit}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}
        >
          <label htmlFor="grant-user-id" style={fieldStyle}>
            {t.adminGrantUserId}
            <input
              id="grant-user-id"
              data-testid="grant-user-id"
              type="text"
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              autoComplete="off"
              style={controlStyle}
            />
          </label>
          <label htmlFor="grant-spread" style={fieldStyle}>
            {t.adminGrantSpread}
            <select
              id="grant-spread"
              data-testid="grant-spread"
              value={selectedSpreadKey}
              onChange={(event) => setSpreadKey(event.target.value)}
              style={controlStyle}
            >
              {list.map((spread) => (
                <option key={spread.key} value={spread.key}>
                  {spread.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" data-testid="grant-submit" disabled={pending}>
            {pending ? t.adminGrantPending : t.adminGrantSubmit}
          </button>
        </form>
      )}
      {message?.kind === 'success' && (
        <p role="status" data-testid="grant-success" style={{ color: 'var(--accent)', margin: 0 }}>
          {message.text}
        </p>
      )}
      {message?.kind === 'already' && (
        <p role="status" data-testid="grant-already" style={{ margin: 0 }}>
          {message.text}
        </p>
      )}
      {message?.kind === 'error' && (
        <p role="alert" data-testid="grant-error" style={{ margin: 0 }}>
          {message.text}
        </p>
      )}
    </section>
  )
}
