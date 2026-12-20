import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'

export function BackHomeLink() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <Link to="/" className="back-home" data-testid="back-home">
      <span aria-hidden="true">← </span>
      {t.backHome}
    </Link>
  )
}
