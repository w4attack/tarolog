import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import {
  PLAN_PERIODS,
  planId,
  type PlanPeriod,
  type SubscriptionPlan,
  type SubscriptionPlansApi,
} from '../../api/admin/subscriptionPlans'
import { PRICE_CURRENCIES, type PriceCurrency } from '../../api/admin/pricingAdmin'

export interface SubscriptionPlansEditorProps {
  api?: SubscriptionPlansApi
  currentRole?: Role | null
}

function emptyPlan(): SubscriptionPlan {
  return { id: planId(), name: '', amount: 0, currency: 'RUB', period: 'month' }
}

export default function SubscriptionPlansEditor({
  api,
  currentRole = null,
}: SubscriptionPlansEditorProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const canSave = currentRole === 'owner' || currentRole === 'admin'
  const [plans, setPlans] = useState<SubscriptionPlan[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    if (!api) {
      setPlans([])
      return
    }
    api.list().then(
      (result) => {
        if (alive) setPlans(result.plans ?? [])
      },
      () => {
        if (alive) setPlans([])
      },
    )
    return () => {
      alive = false
    }
  }, [api])

  if (plans === null) return <p data-testid="plans-loading">{t.adminLoading}</p>

  const update = (index: number, patch: Partial<SubscriptionPlan>) => {
    setMessage('')
    setPlans((prev) => (prev ? prev.map((p, i) => (i === index ? { ...p, ...patch } : p)) : prev))
  }

  const save = async () => {
    if (!api || !canSave || busy) return
    if (plans.some((p) => !p.name.trim())) {
      setMessage(t.adminSettingsPlanError)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const result = await api.save(plans, currentRole)
      if (result.ok) {
        setPlans(result.plans)
        setMessage(t.adminSettingsSaved)
      } else {
        setMessage(t.adminSettingsPlanError)
      }
    } catch {
      setMessage(t.adminSettingsPlanError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section data-testid="subscription-plans-editor">
      <h2>{t.adminSettingsSubscriptions}</h2>
      {plans.length === 0 ? (
        <p data-testid="plans-empty">{t.adminSettingsPlansEmpty}</p>
      ) : (
        <div className="adm-plan-list">
          {plans.map((plan, index) => (
            <div key={plan.id} className="adm-plan-row" data-testid={`plan-row-${index}`}>
              <label>
                <span>{t.adminSettingsPlanName}</span>
                <input
                  data-testid={`plan-name-${index}`}
                  value={plan.name}
                  maxLength={60}
                  disabled={!canSave}
                  onChange={(e) => update(index, { name: e.target.value })}
                />
              </label>
              <label>
                <span>{t.adminSettingsPlanPrice}</span>
                <input
                  data-testid={`plan-price-${index}`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={plan.amount}
                  disabled={!canSave}
                  onChange={(e) => update(index, { amount: Number(e.target.value) })}
                />
              </label>
              <label>
                <span>{t.adminSettingsPlanCurrency}</span>
                <select
                  data-testid={`plan-currency-${index}`}
                  value={plan.currency}
                  disabled={!canSave}
                  onChange={(e) => update(index, { currency: e.target.value as PriceCurrency })}
                >
                  {PRICE_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t.adminSettingsPlanPeriod}</span>
                <select
                  data-testid={`plan-period-${index}`}
                  value={plan.period}
                  disabled={!canSave}
                  onChange={(e) => update(index, { period: e.target.value as PlanPeriod })}
                >
                  {PLAN_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {period === 'month'
                        ? t.adminSettingsPlanMonthly
                        : period === 'year'
                          ? t.adminSettingsPlanYearly
                          : t.adminSettingsPlanForever}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                data-testid={`plan-delete-${index}`}
                disabled={!canSave}
                onClick={() => {
                  setMessage('')
                  setPlans((prev) => (prev ? prev.filter((_, i) => i !== index) : prev))
                }}
              >
                {t.adminSettingsPlanDelete}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="adm-plan-actions">
        <button
          type="button"
          data-testid="plan-add"
          disabled={!canSave}
          onClick={() => {
            setMessage('')
            setPlans((prev) => [...(prev ?? []), emptyPlan()])
          }}
        >
          {t.adminSettingsAddPlan}
        </button>
        <button type="button" data-testid="plan-save" disabled={!canSave || busy} onClick={save}>
          {t.adminSettingsPlanSave}
        </button>
        {message ? <span data-testid="plans-message">{message}</span> : null}
      </div>
    </section>
  )
}
