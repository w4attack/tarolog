import { useParams } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { SpreadDetail } from '../ui/SpreadDetail'
import { NotFound } from '../ui/NotFound'
import { loadCatalog, type CatalogSource } from '../catalog/data'

export function SpreadDetailPage({ source }: { source?: CatalogSource }) {
  const { key } = useParams()
  const { lang } = useLang()
  const load = source ?? loadCatalog
  const spread = load(lang).find((candidate) => candidate.key === key)
  if (!spread) return <NotFound />
  return <SpreadDetail spread={spread} />
}
