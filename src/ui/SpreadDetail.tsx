import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import { ReadingFlow } from './ReadingFlow'
import type { CatalogSpread } from '../catalog/catalog'
import type { PurchaseApi } from '../api/purchase'

interface SpreadDetailProps {
  spread: CatalogSpread
  signedIn?: boolean
  purchase?: PurchaseApi
}

export function SpreadDetail({ spread, signedIn = false, purchase }: SpreadDetailProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const price = spread.price
  const paid = price !== null && price !== undefined && price.amount > 0
  const canBuy = paid && signedIn && purchase !== undefined

  const [entitled, setEntitled] = useState(false)
  const [checking, setChecking] = useState(canBuy)
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unlockedNow, setUnlockedNow] = useState(false)

  useEffect(() => {
    if (!canBuy || !purchase) return
    let cancelled = false
    purchase
      .isUnlocked(spread.key)
      .then((value) => {
        if (cancelled) return
        setEntitled(value)
        setChecking(false)
      })
      .catch(() => {
        if (cancelled) return
        setEntitled(false)
        setChecking(false)
      })
    return () => {
      cancelled = true
    }
  }, [canBuy, purchase, spread.key])

  async function handleBuy() {
    if (!purchase || !price || buying) return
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

  let gate: ReactNode
  if (!paid) {
    gate = <ReadingFlow spreadKey={spread.key} />
  } else if (!canBuy) {
    gate = <p data-testid="purchase-signin">{t.purchaseSignIn}</p>
  } else if (checking) {
    gate = <p>{t.purchaseLoading}</p>
  } else if (!entitled) {
    gate = (
      <div>
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={buying} onClick={handleBuy}>
          {buying
            ? t.purchasePending
            : `${t.purchaseBuy} — ${formatPrice(price.amount, price.currency)}`}
        </button>
      </div>
    )
  } else {
    gate = (
      <>
        {unlockedNow && <p>{t.purchaseConfirm}</p>}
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
      {gate}
    </article>
  )
}
