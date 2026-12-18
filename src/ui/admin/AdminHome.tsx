import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'

export default function AdminHome() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid="admin-home">
      <p>{t.adminHomeHint}</p>
      <p>{t.adminSoon}</p>
    </section>
  )
}
