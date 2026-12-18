import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import { ReadingFlow } from './ReadingFlow'
import { FavoriteButton } from './FavoriteButton'
import type { CatalogSpread } from '../catalog/catalog'
import type { PurchaseApi } from '../api/purchase'
import type { WeeklyApi, WeeklyState } from '../api/weekly'
import type { FavoritesApi } from '../api/favorites'

interface SpreadDetailProps {
  spread: CatalogSpread
  signedIn?: boolean
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
}

export function SpreadDetail({ spread, signedIn = false, purchase, weekly, favorites }: SpreadDetailProps) {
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
  const [unlockedNow, setUnlockedNow] = useState(false)

  const checking = canBuy && (!purchaseChecked || !weeklyChecked)

  useEffect(() => {
    setUnlockedNow(false)
    setError(null)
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
      })
    return () => {
      cancelled = true
    }
  }, [canBuy, purchase, spread.key])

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
      })
    return () => {
      cancelled = true
    }
  }, [canBuy, weekly, spread.key])

  async function handleBuy() {
    if (!purchase || !price || buying || claiming) return
    setBuying(true)
    setError(null)
    const result = await purchase.purchase({
      spreadKey: spread.key,
      amount: price.amount,
      currency: price.currency,
    })
    setBuying(false)
    if (result.status === 'unlocked') {
      setEntitled(true)
      setUnlockedNow(true)
    } else {
      setError(result.error ?? t.purchaseError)
    }
  }

  async function handleClaim() {
    if (!weekly || buying || claiming) return
    setClaiming(true)
    setError(null)
    const result = await weekly.claim(spread.key)
    setClaiming(false)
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
    }
  }

  const drawNow = entitled || weeklyState?.status === 'claimed'

  let gate: ReactNode
  if (!paid) {
    gate = <ReadingFlow spreadKey={spread.key} />
  } else if (!canBuy) {
    gate = <p data-testid="purchase-signin">{t.purchaseSignIn}</p>
  } else if (checking) {
    gate = <p>{t.purchaseLoading}</p>
  } else if (!drawNow) {
    gate = (
      <div>
        {error && <p role="alert">{error}</p>}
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
        <ReadingFlow spreadKey={spread.key} />
      </>
    )
  }

  return (
    <article data-testid="spread-detail">
      <Link to="/">{t.backHome}</Link>
      <h1>{spread.name}</h1>
      <p>{formatCardCount(lang, spread.cardCount)}</p>
      {price && <p>{formatPrice(price.amount, price.currency)}</p>}
      <h2>{t.positions}</h2>
      <ol>
        {spread.positions.map((position) => (
          <li key={position.index}>
            <strong>{position.name}</strong>
            <p>{position.meaning}</p>
          </li>
        ))}
      </ol>
      <FavoriteButton favorites={favorites} signedIn={signedIn} targetType="spread" targetKey={spread.key} />
      {gate}
    </article>
  )
}
