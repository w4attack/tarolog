import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import type { CatalogSpread } from '../catalog/catalog'

export function SpreadCatalog({ spreads }: { spreads: CatalogSpread[] }) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid="catalog">
      <h1>{t.catalogTitle}</h1>
      {spreads.length === 0 ? (
        <>
          <p>{t.empty}</p>
          <Link to="/consultant">{t.uxCatalogEmptyAction}</Link>
        </>
      ) : (
        <ul>
          {spreads.map((spread) => (
            <li key={spread.key}>
              <Link
                to={`/spread/${spread.key}`}
                style={{ display: 'flex', gap: '0.75rem', alignItems: 'baseline', padding: '0.35rem 0' }}
              >
                <span>{spread.name}</span>
                <span>{formatCardCount(lang, spread.cardCount)}</span>
                {spread.price && <span>{formatPrice(spread.price.amount, spread.price.currency)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
