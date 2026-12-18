import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'

/** 403 page for non-staff trying to reach admin routes. */
export function Forbidden() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid="forbidden">
      <h1>{t.adminForbidden}</h1>
      <p>{t.adminForbiddenHint}</p>
      <Link to="/">{t.backHome}</Link>
    </section>
  )
}
