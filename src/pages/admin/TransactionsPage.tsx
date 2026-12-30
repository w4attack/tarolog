import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLang, type Lang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import {
  DEFAULT_PAGE_SIZE,
  TRANSACTION_TYPES,
  canViewTransactions,
  type TransactionEntry,
  type TransactionListQuery,
  type TransactionType,
  type TransactionsAdminApi,
} from '../../api/admin/transactionsAdmin'
import { csvFileName, downloadCsv, toCsv } from '../../ui/csv'

type Status = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden' | 'unavailable'

const TYPE_KEY: Record<TransactionType, keyof Strings> = {
  purchase: 'adminTransactionsTypePurchase',
  grant: 'adminTransactionsTypeGrant',
  stars_issue: 'adminTransactionsTypeStarsIssue',
  stars_adjust: 'adminTransactionsTypeStarsAdjust',
  weekly_claim: 'adminTransactionsTypeWeeklyClaim',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '0.85rem',
}

const cellStyle: CSSProperties = {
  borderBottom: '1px solid var(--border)',
  padding: '0.35rem 0.5rem',
  textAlign: 'left',
  verticalAlign: 'top',
}

function typeLabel(type: TransactionType, t: Strings): string {
  return t[TYPE_KEY[type]]
}

function formatCreated(iso: string): string {
  return iso.replace('T', ' ').slice(0, 16)
}

function formatAmount(entry: TransactionEntry): string {
  if (entry.amount === undefined) return '—'
  if (entry.currency) return `${entry.amount} ${entry.currency}`
  return String(entry.amount)
}

function formatCurrencyOrDash(entry: TransactionEntry): string {
  return entry.currency && entry.currency.trim() !== '' ? entry.currency : '—'
}

export function transactionsCsvRows(
  rows: readonly TransactionEntry[],
  lang: Lang,
): Array<Array<string | number>> {
  const t = strings[lang]
  const header: Array<string | number> = [
    t.adminTransactionsColType,
    t.adminTransactionsColUser,
    t.adminTransactionsColItem,
    t.adminTransactionsColAmount,
    t.adminTransactionsColCurrency,
    t.adminTransactionsColCreated,
    'ID',
  ]
  const body = rows.map((entry) => [
    typeLabel(entry.type, t),
    entry.userId ?? '',
    entry.item,
    entry.amount ?? '',
    entry.currency ?? '',
    entry.createdAt,
    entry.id,
  ])
  return [header, ...body]
}

export function buildTransactionsCsv(
  rows: readonly TransactionEntry[],
  lang: Lang,
): string {
  return toCsv(transactionsCsvRows(rows, lang))
}

function buildQuery(page: number, type: string, user: string): TransactionListQuery {
  const query: TransactionListQuery = { page, pageSize: DEFAULT_PAGE_SIZE }
  if (type !== '') query.type = type
  if (user !== '') query.userId = user
  return query
}

export interface TransactionsPageProps {
  api?: TransactionsAdminApi
  currentRole?: Role | null
  /** Optional actor label lookup (username/display name) used next to the user id. */
  resolveActor?: (userId: string | null) => string | undefined
}

export default function TransactionsPage({
  api,
  currentRole = null,
  resolveActor,
}: TransactionsPageProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  const allowed = canViewTransactions(currentRole)

  const [status, setStatus] = useState<Status>(() =>
    !allowed ? 'forbidden' : api ? 'loading' : 'unavailable',
  )
  const [rows, setRows] = useState<TransactionEntry[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [errorText, setErrorText] = useState('')
  const [loading, setLoading] = useState(allowed && api ? true : false)

  const [typeInput, setTypeInput] = useState('')
  const [userInput, setUserInput] = useState('')
  const [appliedType, setAppliedType] = useState('')
  const [appliedUser, setAppliedUser] = useState('')

  const busyRef = useRef(false)
  const lastQueryRef = useRef<{ page: number; type: string; user: string }>({
    page: 1,
    type: '',
    user: '',
  })

  async function load(nextPage: number, type: string, user: string) {
    if (!api || !allowed || busyRef.current) return
    busyRef.current = true
    lastQueryRef.current = { page: nextPage, type, user }
    setLoading(true)
    if (status !== 'ready' && status !== 'empty') setStatus('loading')
    try {
      const result = await api.listTransactions(buildQuery(nextPage, type, user))
      if (result.error) {
        setErrorText(
          result.error === 'forbidden'
            ? t.adminTransactionsErrForbidden
            : t.adminTransactionsError,
        )
        setRows([])
        setStatus('error')
        return
      }
      const list = Array.isArray(result.rows) ? result.rows : []
      setRows(list)
      setPage(typeof result.page === 'number' && result.page >= 1 ? result.page : nextPage)
      setTotal(typeof result.total === 'number' ? result.total : list.length)
      setTotalPages(typeof result.totalPages === 'number' ? result.totalPages : 0)
      setStatus(list.length === 0 ? 'empty' : 'ready')
    } catch {
      setErrorText(t.adminTransactionsError)
      setRows([])
      setStatus('error')
    } finally {
      busyRef.current = false
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!allowed) {
      setStatus('forbidden')
      setLoading(false)
      return
    }
    if (!api) {
      setStatus('unavailable')
      setLoading(false)
      return
    }
    void load(1, '', '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, currentRole])

  function handleApply() {
    const user = userInput.trim()
    setAppliedType(typeInput)
    setAppliedUser(user)
    void load(1, typeInput, user)
  }

  function handleReset() {
    setTypeInput('')
    setUserInput('')
    setAppliedType('')
    setAppliedUser('')
    void load(1, '', '')
  }

  function handlePrev() {
    if (page <= 1) return
    void load(page - 1, appliedType, appliedUser)
  }

  function handleNext() {
    if (page >= totalPages) return
    void load(page + 1, appliedType, appliedUser)
  }

  function handleRetry() {
    const last = lastQueryRef.current
    void load(last.page, last.type, last.user)
  }

  function handleExport() {
    if (rows.length === 0) return
    const name = csvFileName('transactions')
    downloadCsv(name, buildTransactionsCsv(rows, lang))
  }

  const prevDisabled = loading || page <= 1
  const nextDisabled = loading || page >= totalPages

  return (
    <section
      data-testid="transactions-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h2 style={{ margin: 0 }}>{t.adminTransactionsTitle}</h2>

      {status === 'forbidden' && (
        <p role="alert" data-testid="transactions-forbidden" style={{ margin: 0 }}>
          {t.adminForbidden}
        </p>
      )}
      {status === 'unavailable' && (
        <p role="alert" data-testid="transactions-unavailable" style={{ margin: 0 }}>
          {t.adminTransactionsUnavailable}
        </p>
      )}

      {status !== 'forbidden' && status !== 'unavailable' && (
        <>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'flex-end',
            }}
          >
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {t.adminTransactionsFilterType}
              <select
                data-testid="transactions-type"
                value={typeInput}
                onChange={(event) => setTypeInput(event.target.value)}
              >
                <option value="">{t.adminTransactionsTypeAll}</option>
                {TRANSACTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {typeLabel(type, t)}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {t.adminTransactionsFilterUser}
              <input
                data-testid="transactions-user"
                type="text"
                value={userInput}
                onChange={(event) => setUserInput(event.target.value)}
              />
            </label>
            <button type="button" data-testid="transactions-apply" onClick={handleApply}>
              {t.adminTransactionsApply}
            </button>
            <button type="button" data-testid="transactions-reset" onClick={handleReset}>
              {t.adminTransactionsReset}
            </button>
            <button
              type="button"
              data-testid="transactions-export"
              disabled={rows.length === 0 || loading}
              onClick={handleExport}
            >
              {t.adminTransactionsExport}
            </button>
          </div>

          {loading && (
            <p data-testid="transactions-loading" style={{ margin: 0 }}>
              {t.adminTransactionsLoading}
            </p>
          )}

          {status === 'error' && (
            <div
              style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
            >
              <p role="alert" data-testid="transactions-error" style={{ margin: 0 }}>
                {errorText}
              </p>
              <button type="button" data-testid="transactions-retry" onClick={handleRetry}>
                {t.uxRetry}
              </button>
            </div>
          )}

          {status === 'empty' && !loading && (
            <p data-testid="transactions-empty" style={{ margin: 0 }}>
              {t.adminTransactionsEmpty}
            </p>
          )}

          {status === 'ready' && (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table data-testid="transactions-table" style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={cellStyle}>{t.adminTransactionsColType}</th>
                      <th style={cellStyle}>{t.adminTransactionsColUser}</th>
                      <th style={cellStyle}>{t.adminTransactionsColItem}</th>
                      <th style={cellStyle}>{t.adminTransactionsColAmount}</th>
                      <th style={cellStyle}>{t.adminTransactionsColCurrency}</th>
                      <th style={cellStyle}>{t.adminTransactionsColCreated}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((entry) => (
                      <tr key={entry.id} data-testid={`transaction-row-${entry.id}`}>
                        <td style={cellStyle}>{typeLabel(entry.type, t)}</td>
                        <td style={cellStyle}>
                          {resolveActor?.(entry.userId) ?? entry.userId ?? '—'}
                        </td>
                        <td style={cellStyle}>{entry.item}</td>
                        <td style={cellStyle}>{formatAmount(entry)}</td>
                        <td style={cellStyle}>{formatCurrencyOrDash(entry)}</td>
                        <td style={cellStyle}>{formatCreated(entry.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  alignItems: 'center',
                }}
              >
                <button
                  type="button"
                  data-testid="transactions-prev"
                  disabled={prevDisabled}
                  onClick={handlePrev}
                >
                  {t.adminTransactionsPrev}
                </button>
                <span data-testid="transactions-page-info">
                  {t.adminTransactionsPageInfo}: {page} / {totalPages}
                </span>
                <button
                  type="button"
                  data-testid="transactions-next"
                  disabled={nextDisabled}
                  onClick={handleNext}
                >
                  {t.adminTransactionsNext}
                </button>
                <span data-testid="transactions-total">
                  {t.adminTransactionsTotal}: {total}
                </span>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
