import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'

export function NotFound() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid="not-found">
      <h1>{t.notFound}</h1>
      <Link to="/">{t.backHome}</Link>
    </section>
  )
}
