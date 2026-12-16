import { useLang } from '../i18n/lang'
import { SpreadCatalog } from '../ui/SpreadCatalog'
import { loadCatalog, type CatalogSource } from '../catalog/data'

export function CatalogPage({ source }: { source?: CatalogSource }) {
  const { lang } = useLang()
  const load = source ?? loadCatalog
  return <SpreadCatalog spreads={load(lang)} />
}
