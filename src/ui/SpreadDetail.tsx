import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import { ReadingFlow } from './ReadingFlow'
import type { CatalogSpread } from '../catalog/catalog'

export function SpreadDetail({ spread }: { spread: CatalogSpread }) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <article data-testid="spread-detail">
      <Link to="/">{t.backHome}</Link>
      <h1>{spread.name}</h1>
      <p>{formatCardCount(lang, spread.cardCount)}</p>
      {spread.price && <p>{formatPrice(spread.price.amount, spread.price.currency)}</p>}
      <h2>{t.positions}</h2>
      <ol>
        {spread.positions.map((position) => (
          <li key={position.index}>
            <strong>{position.name}</strong>
            <p>{position.meaning}</p>
          </li>
        ))}
      </ol>
      <ReadingFlow spreadKey={spread.key} />
    </article>
  )
}
