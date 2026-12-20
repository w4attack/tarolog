import { useEffect, useState, type ReactNode } from 'react'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import { ReadingFlow } from './ReadingFlow'
import { FavoriteButton } from './FavoriteButton'
import { BackHomeLink } from './BackHome'
import { CardsIcon } from './icons'
import type { CatalogSpread } from '../catalog/catalog'
import type { PurchaseApi } from '../api/purchase'
import type { WeeklyApi, WeeklyState } from '../api/weekly'
import type { FavoritesApi } from '../api/favorites'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import type { HistoryApi } from '../api/history'

interface SpreadDetailProps {
  spread: CatalogSpread
  signedIn?: boolean
  history?: HistoryApi
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
  overrides?: ContentOverrides | null
}

export function SpreadDetail({
  spread,
  signedIn = false,
  history,
  purchase,
  weekly,
  favorites,
  overrides,
}: SpreadDetailProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const price = spread.price
  const paid = price !== null && price !== undefined && price.amount > 0
  const canBuy = paid && signedIn && purchase !== undefined

  const [entitled, setEntitled] = useState(false)
  const [weeklyState, setWeeklyState] = useState<WeeklyState | null>(null)
  const [purchaseChecked, setPurchaseChecked] = useState(!purchase)
  const [weeklyChecked, setWeeklyChecked] = useState(!weekly)
  const [buying, setBuying] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [unlockedNow, setUnlockedNow] = useState(false)
  const [purchaseAttempt, setPurchaseAttempt] = useState(0)
  const [weeklyAttempt, setWeeklyAttempt] = useState(0)

  const checking = canBuy && (!purchaseChecked || !weeklyChecked)

  function retryChecks() {
    setError(null)
    setRetry(null)
    setPurchaseChecked(false)
    setWeeklyChecked(!weekly)
    setPurchaseAttempt((attempt) => attempt + 1)
    if (weekly) setWeeklyAttempt((attempt) => attempt + 1)
  }

  useEffect(() => {
    setUnlockedNow(false)
    setError(null)
    setRetry(null)
    setEntitled(false)
    setWeeklyState(null)
    setPurchaseChecked(!purchase)
    setWeeklyChecked(!weekly)
  }, [spread.key])

  useEffect(() => {
    if (!canBuy || !purchase) return
    let cancelled = false
    purchase
      .isUnlocked(spread.key)
      .then((value) => {
        if (cancelled) return
        setEntitled(value)
        setPurchaseChecked(true)
      })
      .catch(() => {
        if (cancelled) return
        setEntitled(false)
        setPurchaseChecked(true)
        setError(t.uxNetworkError)
        setRetry({ run: retryChecks })
      })
    return () => {
      cancelled = true
    }
  }, [canBuy, purchase, spread.key, purchaseAttempt])

  useEffect(() => {
    if (!canBuy || !weekly) return
    let cancelled = false
    weekly
      .getFreeState(spread.key)
      .then((state) => {
        if (cancelled) return
        setWeeklyState(state)
        setWeeklyChecked(true)
      })
      .catch(() => {
        if (cancelled) return
        setWeeklyState({ status: 'not-eligible' })
        setWeeklyChecked(true)
        setError(t.uxNetworkError)
        setRetry({ run: retryChecks })
      })
    return () => {
      cancelled = true
    }
  }, [canBuy, weekly, spread.key, weeklyAttempt])

  async function handleBuy() {
    if (!purchase || !price || buying || claiming) return
    setBuying(true)
    setError(null)
    setRetry(null)
    const retryBuy = () => {
      setError(null)
      setRetry(null)
      void handleBuy()
    }
    try {
      const result = await purchase.purchase({
        spreadKey: spread.key,
        amount: price.amount,
        currency: price.currency,
      })
      if (result.status === 'unlocked') {
        setEntitled(true)
        setUnlockedNow(true)
      } else {
        setError(result.error ?? t.purchaseError)
        setRetry({ run: retryBuy })
      }
    } catch {
      setError(t.uxNetworkError)
      setRetry({ run: retryBuy })
    } finally {
      setBuying(false)
    }
  }

  async function handleClaim() {
    if (!weekly || buying || claiming) return
    setClaiming(true)
    setError(null)
    setRetry(null)
    const retryClaim = () => {
      setError(null)
      setRetry(null)
      void handleClaim()
    }
    try {
      const result = await weekly.claim(spread.key)
      if (result.status === 'claimed') {
        setWeeklyState({ status: 'claimed', nextResetAt: result.nextResetAt })
        setUnlockedNow(true)
      } else if (result.status === 'blocked') {
        setWeeklyState(
          result.reason === 'not-eligible'
            ? { status: 'not-eligible' }
            : { status: 'spent', nextResetAt: result.nextResetAt },
        )
      } else {
        setError(result.error ?? t.weeklyError)
        setRetry({ run: retryClaim })
      }
    } catch {
      setError(t.uxNetworkError)
      setRetry({ run: retryClaim })
    } finally {
      setClaiming(false)
    }
  }

  const drawNow = entitled || weeklyState?.status === 'claimed'

  let gate: ReactNode
  if (!paid) {
    gate = <ReadingFlow spreadKey={spread.key} signedIn={signedIn} history={history} overrides={overrides} />
  } else if (!canBuy) {
    gate = <p data-testid="purchase-signin">{t.purchaseSignIn}</p>
  } else if (checking) {
    gate = <p>{t.purchaseLoading}</p>
  } else if (!drawNow) {
    gate = (
      <div>
        {error && <p role="alert">{error}</p>}
        {error && retry && (
          <button
            type="button"
            onClick={() => {
              const action = retry
              setError(null)
              setRetry(null)
              action.run()
            }}
          >
            {t.uxRetry}
          </button>
        )}
        {weeklyState?.status === 'spent' && (
          <p>
            {t.weeklyClaimed}
            {weeklyState.nextResetAt.slice(0, 10)}
          </p>
        )}
        {weeklyState?.status === 'available' && (
          <button type="button" disabled={buying || claiming} onClick={handleClaim}>
            {claiming ? t.weeklyPending : t.weeklyFree}
          </button>
        )}
        <button type="button" disabled={buying || claiming} onClick={handleBuy}>
          {buying
            ? t.purchasePending
            : `${t.purchaseBuy} — ${formatPrice(price.amount, price.currency)}`}
        </button>
      </div>
    )
  } else {
    gate = (
      <>
        {unlockedNow && <p>{weeklyState?.status === 'claimed' && !entitled ? t.weeklyUsed : t.purchaseConfirm}</p>}
          <ReadingFlow spreadKey={spread.key} signedIn={signedIn} history={history} overrides={overrides} />
      </>
    )
  }

  return (
    <article data-testid="spread-detail" className="page-shell spread-detail">
      <BackHomeLink />
      <header className="detail-hero panel">
        <span className="eyebrow">{t.appTitle}</span>
        <h1>{spread.name}</h1>
        <div className="meta-row">
          <span className="chip">
            <CardsIcon size={15} />
            {formatCardCount(lang, spread.cardCount)}
          </span>
          {price && (
            <span className="chip chip--price">
              {formatPrice(price.amount, price.currency)}
            </span>
          )}
        </div>
        <FavoriteButton
          favorites={favorites}
          signedIn={signedIn}
          targetType="spread"
          targetKey={spread.key}
        />
      </header>
      <section className="detail-section">
        <h2>{t.positions}</h2>
        <ol className="positions-grid">
          {spread.positions.map((position) => (
            <li key={position.index} className="position-card">
              <span className="position-card__index" aria-hidden="true">
                {position.index}
              </span>
              <div>
                <strong>{position.name}</strong>
                <p>{position.meaning}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="draw-panel panel">{gate}</section>
    </article>
  )
}
