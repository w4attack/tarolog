import { useEffect, useState, type CSSProperties } from 'react'
import { useLang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import {
  STATS_PERIODS,
  canViewStats,
  type StatsAdminApi,
  type StatsPeriod,
  type StatsResult,
} from '../../api/admin/statsAdmin'

export interface StatsPageProps {
  api?: StatsAdminApi
  currentRole?: Role | null
  now?: () => Date
}

const cardStyle: CSSProperties = {
  background: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  padding: '0.75rem 1rem',
  minWidth: '8rem',
  flex: '1 1 10rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.25rem',
}

export default function StatsPage({ api, currentRole = null, now }: StatsPageProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const allowed = canViewStats(currentRole)
  const [period, setPeriod] = useState<StatsPeriod>('7d')
  const [data, setData] = useState<StatsResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(Boolean(api && allowed))

  useEffect(() => {
    if (!allowed || !api) return
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .getStats(period)
      .then((result) => {
        if (cancelled) return
        setLoading(false)
        if (result.error) {
          setError(result.error)
          setData(null)
        } else {
          setData(result)
        }
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
        setError('stats-failed')
        setData(null)
      })
    return () => {
      cancelled = true
    }
  }, [api, allowed, period])

  if (!allowed) {
    return (
      <section data-testid="stats-page">
        <h1>{t.adminStatsTitle}</h1>
        <p data-testid="stats-forbidden">{t.adminForbidden}</p>
        <p>{t.adminStatsForbiddenHint}</p>
      </section>
    )
  }

  if (!api) {
    return (
      <section data-testid="stats-page">
        <h1>{t.adminStatsTitle}</h1>
        <p role="alert" data-testid="stats-unavailable">
          {t.adminStatsUnavailable}
        </p>
      </section>
    )
  }

  const periodLabels: Record<StatsPeriod, string> = {
    '7d': t.adminStatsPeriod7d,
    '30d': t.adminStatsPeriod30d,
    all: t.adminStatsPeriodAll,
  }
  const asOf = (now ?? (() => new Date()))().toISOString().slice(0, 10)
  const revenueText = data
    ? data.currencyTotals.length === 0
      ? '0'
      : data.currencyTotals.map((total) => `${total.amount} ${total.currency}`).join(', ')
    : ''

  return (
    <section data-testid="stats-page">
      <h1>{t.adminStatsTitle}</h1>
      <p data-testid="stats-demo" style={{ color: 'var(--muted)' }}>
        {t.adminStatsDemo}
      </p>
      <label style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <span>{t.adminStatsPeriod}</span>
        <select
          data-testid="stats-period"
          value={period}
          onChange={(event) => setPeriod(event.target.value as StatsPeriod)}
        >
          {STATS_PERIODS.map((value) => (
            <option key={value} value={value}>
              {periodLabels[value]}
            </option>
          ))}
        </select>
      </label>

      {loading && <p data-testid="stats-loading">{t.adminStatsLoading}</p>}
      {!loading && error && (
        <p role="alert" data-testid="stats-error">
          {error === 'invalid-period' ? t.adminStatsInvalidPeriod : t.adminStatsError}
        </p>
      )}

      {!loading && !error && data && (
        <>
          <div
            data-testid="stats-cards"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', margin: '1rem 0' }}
          >
            <div style={cardStyle} data-testid="stats-revenue">
              <span>{t.adminStatsRevenue}</span>
              <strong data-testid="stats-revenue-value">{revenueText}</strong>
              <span style={{ color: 'var(--muted)' }}>{lang === 'ru' ? 'демо' : 'demo'}</span>
            </div>
            <div style={cardStyle} data-testid="stats-active-users">
              <span>{t.adminStatsActiveUsers}</span>
              <strong data-testid="stats-active-users-value">{data.activeUsers}</strong>
            </div>
            <div style={cardStyle} data-testid="stats-draws">
              <span>{t.adminStatsDraws}</span>
              <strong data-testid="stats-draws-value">{data.totalDraws}</strong>
            </div>
          </div>

          <h2>{t.adminStatsPopular}</h2>
          {data.popularSpreads.length === 0 ? (
            <p data-testid="stats-popular-empty">{t.adminStatsEmptyPopular}</p>
          ) : (
            <ul data-testid="stats-popular" style={{ paddingLeft: '1.25rem' }}>
              {data.popularSpreads.map((spread) => (
                <li
                  key={spread.key}
                  data-testid="stats-popular-item"
                  style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}
                >
                  <span>{lang === 'ru' ? spread.nameRu : spread.nameEn}</span>
                  <span>{spread.count}</span>
                </li>
              ))}
            </ul>
          )}

          <p data-testid="stats-as-of" style={{ color: 'var(--muted)' }}>
            {t.adminStatsAsOf}: {asOf}
          </p>
        </>
      )}
    </section>
  )
}
