import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useLang, pick } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'
import { spreads } from '../../content/spreads'
import type { Role } from '../../api/roles'
import {
  KNOWN_SPREAD_KEYS,
  PRICE_CURRENCIES,
  SUBSCRIPTION_PERIODS,
  type PriceCurrency,
  type PricingAdminApi,
  type PricingConfig,
  type SavePricingInput,
  type SpreadKey,
  type SpreadPriceConfig,
  type SubscriptionPeriod,
} from '../../api/admin/pricingAdmin'

interface SpreadFormState {
  amount: string
  currency: PriceCurrency
  label: string
}

interface PricingFormState {
  spreads: Record<string, SpreadFormState>
  subscription: {
    price: string
    currency: PriceCurrency
    period: SubscriptionPeriod
  }
}

type LoadStatus = 'loading' | 'unavailable' | 'error' | 'ready'
type SaveMessage = { kind: 'saved' } | { kind: 'error'; code: string }

const fieldStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.25rem',
}

const inputStyle: CSSProperties = {
  background: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: '4px',
  padding: '0.35rem 0.5rem',
  font: 'inherit',
}

function emptySpreadForm(): SpreadFormState {
  return { amount: '', currency: 'RUB', label: '' }
}

function configToForm(config: PricingConfig): PricingFormState {
  const spreadForms: Record<string, SpreadFormState> = {}
  for (const key of KNOWN_SPREAD_KEYS) {
    const saved: SpreadPriceConfig | undefined = config.spreads[key]
    spreadForms[key] = saved
      ? {
          amount: saved.amount === null ? '' : String(saved.amount),
          currency: saved.currency,
          label: saved.label,
        }
      : emptySpreadForm()
  }
  return {
    spreads: spreadForms,
    subscription: {
      price: String(config.subscription.price),
      currency: config.subscription.currency,
      period: config.subscription.period,
    },
  }
}

function parseAmountInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  return Number(trimmed)
}

function formToInput(form: PricingFormState): SavePricingInput {
  const spreadInputs: SavePricingInput['spreads'] = {}
  for (const key of KNOWN_SPREAD_KEYS) {
    const spread = form.spreads[key] ?? emptySpreadForm()
    spreadInputs[key] = {
      amount: parseAmountInput(spread.amount),
      currency: spread.currency,
      label: spread.label,
    }
  }
  return {
    spreads: spreadInputs,
    subscription: {
      price: parseAmountInput(form.subscription.price),
      currency: form.subscription.currency,
      period: form.subscription.period,
    },
  }
}

function saveErrorMessage(code: string, t: Strings): string {
  if (code === 'forbidden') return t.adminPricingForbidden
  if (
    code === 'invalid-amount' ||
    code === 'invalid-price' ||
    code === 'invalid-currency' ||
    code === 'invalid-period' ||
    code === 'invalid-label' ||
    code === 'label-too-long' ||
    code === 'unknown-spread' ||
    code === 'invalid-input'
  ) {
    return t.adminPricingInvalid
  }
  return t.adminPricingSaveError
}

export interface PricingPageProps {
  api?: PricingAdminApi
  currentRole?: Role | null
}

export default function PricingPage({ api, currentRole }: PricingPageProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]

  const [status, setStatus] = useState<LoadStatus>(api ? 'loading' : 'unavailable')
  const [form, setForm] = useState<PricingFormState | null>(null)
  const [message, setMessage] = useState<SaveMessage | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)

  useEffect(() => {
    if (!api) {
      setStatus('unavailable')
      return
    }
    let active = true
    setStatus('loading')
    api
      .getConfig()
      .then((result) => {
        if (!active) return
        if (result.error || !result.config) {
          setStatus('error')
          return
        }
        setForm(configToForm(result.config))
        setStatus('ready')
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
    }
  }, [api])

  function updateSpread(key: SpreadKey, patch: Partial<SpreadFormState>) {
    setForm((current) => {
      if (!current) return current
      const existing = current.spreads[key] ?? emptySpreadForm()
      return {
        ...current,
        spreads: { ...current.spreads, [key]: { ...existing, ...patch } },
      }
    })
  }

  function updateSubscription(patch: Partial<PricingFormState['subscription']>) {
    setForm((current) => {
      if (!current) return current
      return { ...current, subscription: { ...current.subscription, ...patch } }
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || !form || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setMessage(null)
    try {
      const result = await api.saveConfig(formToInput(form), currentRole)
      if (result.ok) {
        setMessage({ kind: 'saved' })
      } else {
        setMessage({ kind: 'error', code: result.error })
      }
    } catch {
      setMessage({ kind: 'error', code: 'save-failed' })
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <section
      data-testid="pricing-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h2 style={{ margin: 0 }}>{t.adminPricingTitle}</h2>

      {status === 'unavailable' && <p role="alert">{t.adminPricingUnavailable}</p>}
      {status === 'loading' && <p>{t.adminPricingLoading}</p>}
      {status === 'error' && <p role="alert">{t.adminPricingError}</p>}

      {status === 'ready' && form && (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>{t.adminPricingSpreads}</h3>
            <p style={{ margin: 0, color: 'var(--muted)' }}>{t.adminPricingNoPriceHint}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {spreads.map((spread) => {
                const key = spread.key as SpreadKey
                const name = pick(lang, spread.nameRu, spread.nameEn)
                const spreadForm = form.spreads[key] ?? emptySpreadForm()
                const priceId = `pricing-price-${spread.key}`
                const currencyId = `pricing-currency-${spread.key}`
                const labelId = `pricing-label-${spread.key}`
                return (
                  <fieldset
                    key={spread.key}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: '4px',
                      padding: '0.75rem',
                      margin: 0,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      alignItems: 'flex-end',
                    }}
                  >
                    <legend>{name}</legend>
                    <div style={fieldStyle}>
                      <label htmlFor={priceId}>{t.adminPricingPrice}</label>
                      <input
                        id={priceId}
                        aria-label={`${name} — ${t.adminPricingPrice}`}
                        type="text"
                        inputMode="decimal"
                        value={spreadForm.amount}
                        onChange={(event) =>
                          updateSpread(key, { amount: event.target.value })
                        }
                        style={inputStyle}
                      />
                    </div>
                    <div style={fieldStyle}>
                      <label htmlFor={currencyId}>{t.adminPricingCurrency}</label>
                      <select
                        id={currencyId}
                        aria-label={`${name} — ${t.adminPricingCurrency}`}
                        value={spreadForm.currency}
                        onChange={(event) =>
                          updateSpread(key, {
                            currency: event.target.value as PriceCurrency,
                          })
                        }
                        style={inputStyle}
                      >
                        {PRICE_CURRENCIES.map((currency) => (
                          <option key={currency} value={currency}>
                            {currency}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={fieldStyle}>
                      <label htmlFor={labelId}>{t.adminPricingLabel}</label>
                      <input
                        id={labelId}
                        aria-label={`${name} — ${t.adminPricingLabel}`}
                        type="text"
                        value={spreadForm.label}
                        onChange={(event) =>
                          updateSpread(key, { label: event.target.value })
                        }
                        style={inputStyle}
                      />
                    </div>
                  </fieldset>
                )
              })}
            </div>
          </div>

          <fieldset
            style={{
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.75rem',
              margin: 0,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'flex-end',
            }}
          >
            <legend>{t.adminPricingSubscription}</legend>
            <div style={fieldStyle}>
              <label htmlFor="pricing-sub-price">{t.adminPricingSubscriptionPrice}</label>
              <input
                id="pricing-sub-price"
                aria-label={t.adminPricingSubscriptionPrice}
                type="text"
                inputMode="decimal"
                value={form.subscription.price}
                onChange={(event) => updateSubscription({ price: event.target.value })}
                style={inputStyle}
              />
            </div>
            <div style={fieldStyle}>
              <label htmlFor="pricing-sub-currency">{t.adminPricingSubscriptionCurrency}</label>
              <select
                id="pricing-sub-currency"
                aria-label={t.adminPricingSubscriptionCurrency}
                value={form.subscription.currency}
                onChange={(event) =>
                  updateSubscription({ currency: event.target.value as PriceCurrency })
                }
                style={inputStyle}
              >
                {PRICE_CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </div>
            <div style={fieldStyle}>
              <label htmlFor="pricing-sub-period">{t.adminPricingPeriod}</label>
              <select
                id="pricing-sub-period"
                aria-label={t.adminPricingPeriod}
                value={form.subscription.period}
                onChange={(event) =>
                  updateSubscription({
                    period: event.target.value as SubscriptionPeriod,
                  })
                }
                style={inputStyle}
              >
                {SUBSCRIPTION_PERIODS.map((period) => (
                  <option key={period} value={period}>
                    {period === 'month'
                      ? t.adminPricingPeriodMonth
                      : t.adminPricingPeriodYear}
                  </option>
                ))}
              </select>
            </div>
            <p style={{ margin: 0, color: 'var(--muted)', flexBasis: '100%' }}>
              {t.adminPricingDemoNote}
            </p>
          </fieldset>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
            }}
          >
            <button type="submit" disabled={pending}>
              {pending ? t.adminPricingSaving : t.adminPricingSave}
            </button>
            {message?.kind === 'saved' && <p role="status">{t.adminPricingSaved}</p>}
            {message?.kind === 'error' && (
              <p role="alert">{saveErrorMessage(message.code, t)}</p>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
