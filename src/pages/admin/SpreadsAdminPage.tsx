import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'
import { isStaff, type Role } from '../../api/roles'
import type {
  SpreadAdminEntry,
  SpreadsAdminApi,
} from '../../api/admin/spreadsAdmin'

type LoadStatus = 'loading' | 'unavailable' | 'forbidden' | 'error' | 'empty' | 'ready'

type Message = { kind: 'success'; text: string } | { kind: 'error'; text: string }

const boxStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.35rem',
  border: '1px solid var(--border)',
  borderRadius: '4px',
  padding: '0.75rem',
}

function mapActionError(code: string, t: Strings): string {
  switch (code) {
    case 'forbidden':
      return t.adminSpreadsErrForbidden
    case 'unknown-spread':
      return t.adminSpreadsErrUnknown
    case 'invalid-input':
      return t.adminSpreadsErrInvalid
    case 'invalid-label':
      return t.adminSpreadsErrEmptyLabel
    case 'label-too-long':
      return t.adminSpreadsErrLongLabel
    default:
      return t.adminSpreadsErrSave
  }
}

export interface SpreadsAdminPageProps {
  api?: SpreadsAdminApi
  currentRole?: Role | null
}

export default function SpreadsAdminPage({ api, currentRole = null }: SpreadsAdminPageProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]

  const canLoad = isStaff(currentRole)
  const [status, setStatus] = useState<LoadStatus>(() =>
    !api ? 'unavailable' : canLoad ? 'loading' : 'forbidden',
  )
  const [entries, setEntries] = useState<SpreadAdminEntry[]>([])
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [savingLabels, setSavingLabels] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const pendingRef = useRef(false)

  useEffect(() => {
    if (!api) {
      setStatus('unavailable')
      return
    }
    if (!isStaff(currentRole)) {
      setStatus('forbidden')
      return
    }
    let active = true
    setStatus('loading')
    setEntries([])
    setLabels({})
    setMessage(null)
    api.getSpreads().then(
      (result) => {
        if (!active) return
        if (result.error) {
          setStatus('error')
          return
        }
        const list = Array.isArray(result.spreads) ? result.spreads : []
        if (list.length === 0) {
          setStatus('empty')
          return
        }
        const initialLabels: Record<string, string> = {}
        for (const entry of list) initialLabels[entry.key] = entry.label
        setEntries(list)
        setLabels(initialLabels)
        setStatus('ready')
      },
      () => {
        if (active) setStatus('error')
      },
    )
    return () => {
      active = false
    }
  }, [api, currentRole])

  const titleFor = (entry: SpreadAdminEntry) => (lang === 'ru' ? entry.titleRu : entry.titleEn)

  const summary = useMemo(
    () => ({ busy: pendingKey !== null || savingLabels }),
    [pendingKey, savingLabels],
  )

  async function handleToggle(entry: SpreadAdminEntry) {
    if (!api || pendingRef.current) return
    pendingRef.current = true
    setPendingKey(entry.key)
    setMessage(null)
    const next = !entry.active
    try {
      const result = await api.setActive(entry.key, next, currentRole)
      if (result.ok) {
        setEntries((current) =>
          current.map((item) =>
            item.key === entry.key ? { ...item, active: next } : item,
          ),
        )
        setMessage({ kind: 'success', text: t.adminSpreadsUpdated })
      } else {
        setMessage({ kind: 'error', text: mapActionError(result.error, t) })
      }
    } catch {
      setMessage({ kind: 'error', text: t.adminSpreadsErrSave })
    } finally {
      pendingRef.current = false
      setPendingKey(null)
    }
  }

  async function handleSaveLabels() {
    if (!api || pendingRef.current) return
    pendingRef.current = true
    setSavingLabels(true)
    setMessage(null)
    const payload: Record<string, string> = {}
    for (const entry of entries) {
      payload[entry.key] = (labels[entry.key] ?? '').trim()
    }
    try {
      const result = await api.saveLabels(payload, currentRole)
      if (result.ok) {
        setLabels(payload)
        setEntries((current) =>
          current.map((item) => ({ ...item, label: payload[item.key] ?? item.label })),
        )
        setMessage({ kind: 'success', text: t.adminSpreadsLabelsSaved })
      } else {
        setMessage({ kind: 'error', text: mapActionError(result.error, t) })
      }
    } catch {
      setMessage({ kind: 'error', text: t.adminSpreadsErrSave })
    } finally {
      pendingRef.current = false
      setSavingLabels(false)
    }
  }

  return (
    <section
      data-testid="spreads-admin-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h2 style={{ margin: 0 }}>{t.adminSpreadsTitle}</h2>

      {status === 'loading' && (
        <p data-testid="spreads-loading" style={{ margin: 0 }}>
          {t.adminSpreadsLoading}
        </p>
      )}
      {status === 'unavailable' && (
        <p role="alert" data-testid="spreads-unavailable" style={{ margin: 0 }}>
          {t.adminSpreadsUnavailable}
        </p>
      )}
      {status === 'forbidden' && (
        <p role="alert" data-testid="spreads-forbidden" style={{ margin: 0 }}>
          {t.adminSpreadsForbidden}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" data-testid="spreads-error" style={{ margin: 0 }}>
          {t.adminSpreadsError}
        </p>
      )}
      {status === 'empty' && (
        <p data-testid="spreads-empty" style={{ margin: 0 }}>
          {t.adminSpreadsEmpty}
        </p>
      )}

      {status === 'ready' && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {entries.map((entry) => {
              const title = titleFor(entry)
              const isPending = pendingKey === entry.key
              const labelText = `${title} — ${t.adminSpreadsLabelSuffix}`
              const toggleText = isPending
                ? entry.active
                  ? t.adminSpreadsDeactivating
                  : t.adminSpreadsActivating
                : entry.active
                  ? t.adminSpreadsDeactivate
                  : t.adminSpreadsActivate
              return (
                <div key={entry.key} data-testid={`spread-row-${entry.key}`} style={boxStyle}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <strong>{title}</strong>
                    <span data-testid={`spread-status-${entry.key}`}>
                      {entry.active ? t.adminSpreadsStatusActive : t.adminSpreadsStatusHidden}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`spread-toggle-${entry.key}`}
                    disabled={summary.busy}
                    onClick={() => handleToggle(entry)}
                  >
                    {toggleText}
                  </button>
                  <label
                    htmlFor={`spread-label-${entry.key}`}
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                  >
                    {labelText}
                    <input
                      id={`spread-label-${entry.key}`}
                      type="text"
                      value={labels[entry.key] ?? ''}
                      disabled={summary.busy}
                      onChange={(event) =>
                        setLabels((current) => ({
                          ...current,
                          [entry.key]: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
              )
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <button
              type="button"
              disabled={summary.busy}
              onClick={handleSaveLabels}
            >
              {savingLabels ? t.adminSpreadsSaving : t.adminSpreadsSaveLabels}
            </button>
            {message?.kind === 'success' && (
              <p role="status" data-testid="spreads-success" style={{ margin: 0 }}>
                {message.text}
              </p>
            )}
            {message?.kind === 'error' && (
              <p role="alert" data-testid="spreads-action-error" style={{ margin: 0 }}>
                {message.text}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
