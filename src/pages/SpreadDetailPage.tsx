import { useParams } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { SpreadDetail } from '../ui/SpreadDetail'
import { NotFound } from '../ui/NotFound'
import { loadCatalog, type CatalogSource } from '../catalog/data'
import type { PurchaseApi } from '../api/purchase'
import type { WeeklyApi } from '../api/weekly'
import type { FavoritesApi } from '../api/favorites'

export function SpreadDetailPage({
  source,
  signedIn = false,
  purchase,
  weekly,
  favorites,
}: {
  source?: CatalogSource
  signedIn?: boolean
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
}) {
  const { key } = useParams()
  const { lang } = useLang()
  const load = source ?? loadCatalog
  const spread = load(lang).find((candidate) => candidate.key === key)
  if (!spread) return <NotFound />
  return (
    <SpreadDetail
      spread={spread}
      signedIn={signedIn}
      purchase={purchase}
      weekly={weekly}
      favorites={favorites}
    />
  )
}
