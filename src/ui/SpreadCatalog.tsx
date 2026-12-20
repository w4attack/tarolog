import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { formatCardCount, formatPrice } from '../i18n/format'
import type { CatalogSpread } from '../catalog/catalog'
import { CardsIcon, SparkleIcon } from './icons'

export function SpreadCatalog({ spreads }: { spreads: CatalogSpread[] }) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid="catalog" className="page-shell catalog-page">
      <header className="page-hero">
        <span className="eyebrow">
          <SparkleIcon size={14} />
          {t.appTitle}
        </span>
        <h1>{t.catalogTitle}</h1>
        <p className="page-subtitle">{t.catalogSubtitle}</p>
      </header>
      {spreads.length === 0 ? (
        <div className="panel empty-state">
          <p>{t.empty}</p>
          <Link to="/consultant" className="btn btn--primary">
            {t.uxCatalogEmptyAction}
          </Link>
        </div>
      ) : (
        <ul className="spread-grid">
          {spreads.map((spread) => (
            <li key={spread.key} className="spread-card">
              <Link to={`/spread/${spread.key}`} className="spread-card__link">
                <span className="spread-card__top">
                  <span className="spread-card__icon" aria-hidden="true">
                    <CardsIcon size={22} />
                  </span>
                  <span className="chip">{formatCardCount(lang, spread.cardCount)}</span>
                </span>
                <span className="spread-card__name">{spread.name}</span>
                <span className="spread-card__footer">
                  {spread.price && (
                    <span className="chip chip--price">
                      {formatPrice(spread.price.amount, spread.price.currency)}
                    </span>
                  )}
                  <span className="spread-card__arrow" aria-hidden="true">
                    →
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
