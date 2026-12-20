import { useParams } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { SpreadDetail } from '../ui/SpreadDetail'
import { NotFound } from '../ui/NotFound'
import { loadCatalog, type CatalogSource } from '../catalog/data'
import type { PurchaseApi } from '../api/purchase'
import type { WeeklyApi } from '../api/weekly'
import type { FavoritesApi } from '../api/favorites'
import type { HistoryApi } from '../api/history'
import type { ContentOverrides } from '../api/admin/contentAdmin'

export function SpreadDetailPage({
  source,
  signedIn = false,
  history,
  purchase,
  weekly,
  favorites,
  overrides,
}: {
  source?: CatalogSource
  signedIn?: boolean
  history?: HistoryApi
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
  overrides?: ContentOverrides | null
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
      history={history}
      purchase={purchase}
      weekly={weekly}
      favorites={favorites}
      overrides={overrides}
    />
  )
}
