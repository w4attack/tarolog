import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import {
  MAX_MEANING_LENGTH,
  type ContentAdminApi,
  type ContentCard,
  type ContentLang,
  type MeaningOrientation,
} from '../../api/admin/contentAdmin'

type LoadStatus = 'loading' | 'unavailable' | 'forbidden' | 'error' | 'empty' | 'ready'
type Message = { kind: 'saved' } | { kind: 'error'; code: string }

const LOAD_ROLES: readonly Role[] = ['owner', 'admin', 'moderator']

function canLoad(role: Role | null | undefined): boolean {
  return role != null && LOAD_ROLES.includes(role)
}

function baseMeaningFor(
  card: ContentCard,
  orientation: MeaningOrientation,
  lang: ContentLang,
): string {
  if (orientation === 'upright') {
    return lang === 'ru' ? card.baseMeaning.uprightRu : card.baseMeaning.uprightEn
  }
  return lang === 'ru' ? card.baseMeaning.reversedRu : card.baseMeaning.reversedEn
}

function saveErrorText(code: string, t: Strings): string {
  switch (code) {
    case 'forbidden':
      return t.adminContentForbidden
    case 'invalid-input':
    case 'invalid-card':
    case 'invalid-orientation':
    case 'invalid-language':
    case 'invalid-meaning':
      return t.adminContentErrInvalid
    case 'empty-meaning':
      return t.adminContentErrEmpty
    case 'meaning-too-long':
      return t.adminContentErrTooLong
    case 'malformed-config':
      return t.adminContentErrMalformed
    default:
      return t.adminContentErrSave
  }
}

export interface ContentPageProps {
  api?: ContentAdminApi
  currentRole?: Role | null
}

export default function ContentPage({ api, currentRole = null }: ContentPageProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  const canEdit = canLoad(currentRole)

  const [status, setStatus] = useState<LoadStatus>(
    !api ? 'unavailable' : canEdit ? 'loading' : 'forbidden',
  )
  const [cards, setCards] = useState<ContentCard[] | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [orientation, setOrientation] = useState<MeaningOrientation>('upright')
  const [overrideLang, setOverrideLang] = useState<ContentLang>(lang)
  const [text, setText] = useState('')
  const [overrideLoading, setOverrideLoading] = useState(false)
  const [overrideError, setOverrideError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState<Message | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)

  useEffect(() => {
    setOverrideLang(lang)
  }, [lang])

  useEffect(() => {
    if (!api) {
      setStatus('unavailable')
      return
    }
    if (!canEdit) {
      setStatus('forbidden')
      return
    }
    let active = true
    setStatus('loading')
    setCards(null)
    setSelectedKey(null)
    setMessage(null)
    api.listCards().then(
      (result) => {
        if (!active) return
        if (result.error) {
          setStatus('error')
          return
        }
        const list = Array.isArray(result.cards) ? result.cards : []
        if (list.length === 0) {
          setStatus('empty')
          return
        }
        setCards(list)
        setSelectedKey(list[0].key)
        setStatus('ready')
      },
      () => {
        if (active) setStatus('error')
      },
    )
    return () => {
      active = false
    }
  }, [api, canEdit])

  useEffect(() => {
    if (!api || selectedKey === null) return
    let active = true
    setOverrideLoading(true)
    setOverrideError(null)
    setText('')
    api.getOverride(selectedKey, orientation, overrideLang).then(
      (result) => {
        if (!active) return
        setOverrideLoading(false)
        if (result.error) {
          setOverrideError(
            result.error === 'malformed-config'
              ? t.adminContentErrMalformed
              : t.adminContentOverrideError,
          )
          return
        }
        setText(result.override ?? '')
      },
      () => {
        if (!active) return
        setOverrideLoading(false)
        setOverrideError(t.adminContentOverrideError)
      },
    )
    return () => {
      active = false
    }
  }, [api, selectedKey, orientation, overrideLang, t])

  const filteredCards = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!cards) return []
    if (query === '') return cards
    return cards.filter(
      (card) =>
        card.key.toLowerCase().includes(query) ||
        card.nameRu.toLowerCase().includes(query) ||
        card.nameEn.toLowerCase().includes(query),
    )
  }, [cards, search])

  const selectedCard = useMemo(
    () => cards?.find((card) => card.key === selectedKey) ?? null,
    [cards, selectedKey],
  )

  const cardTitle = (card: ContentCard) => (lang === 'ru' ? card.nameRu : card.nameEn)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || !selectedCard || pendingRef.current) return
    const trimmed = text.trim()
    if (trimmed === '') {
      setMessage({ kind: 'error', code: 'empty-meaning' })
      return
    }
    if (trimmed.length > MAX_MEANING_LENGTH) {
      setMessage({ kind: 'error', code: 'meaning-too-long' })
      return
    }
    pendingRef.current = true
    setPending(true)
    setMessage(null)
    try {
      const result = await api.saveOverride(
        {
          cardKey: selectedCard.key,
          orientation,
          lang: overrideLang,
          text: trimmed,
        },
        currentRole,
      )
      if (result.ok) {
        setMessage({ kind: 'saved' })
      } else {
        setMessage({ kind: 'error', code: result.error })
      }
    } catch {
      setMessage({ kind: 'error', code: 'save-failed' })
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <section
      data-testid="content-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h2 style={{ margin: 0 }}>{t.adminContentTitle}</h2>

      {status === 'loading' && <p data-testid="content-loading">{t.adminContentLoading}</p>}
      {status === 'unavailable' && (
        <p role="alert" data-testid="content-unavailable">
          {t.adminContentUnavailable}
        </p>
      )}
      {status === 'forbidden' && (
        <p role="alert" data-testid="content-forbidden">
          {t.adminContentForbidden}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" data-testid="content-error">
          {t.adminContentError}
        </p>
      )}
      {status === 'empty' && <p data-testid="content-empty">{t.adminContentEmpty}</p>}

      {status === 'ready' && selectedCard && (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <label htmlFor="content-search" style={{ display: 'flex', flexDirection: 'column' }}>
            {t.adminContentSearch}
            <input
              id="content-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <label htmlFor="content-card" style={{ display: 'flex', flexDirection: 'column' }}>
            {t.adminContentCard}
            <select
              id="content-card"
              value={selectedKey ?? ''}
              onChange={(event) => setSelectedKey(event.target.value)}
            >
              {filteredCards.map((card) => (
                <option key={card.key} value={card.key}>
                  {`${cardTitle(card)} — ${card.key}`}
                </option>
              ))}
            </select>
          </label>
          {filteredCards.length === 0 && (
            <p data-testid="content-no-match" style={{ margin: 0 }}>
              {t.adminContentNoMatch}
            </p>
          )}

          <label htmlFor="content-orientation" style={{ display: 'flex', flexDirection: 'column' }}>
            {t.adminContentOrientation}
            <select
              id="content-orientation"
              value={orientation}
              onChange={(event) =>
                setOrientation(event.target.value as MeaningOrientation)
              }
            >
              <option value="upright">{t.orientationUpright}</option>
              <option value="reversed">{t.orientationReversed}</option>
            </select>
          </label>

          <label htmlFor="content-lang" style={{ display: 'flex', flexDirection: 'column' }}>
            {t.adminContentLang}
            <select
              id="content-lang"
              value={overrideLang}
              onChange={(event) => setOverrideLang(event.target.value as ContentLang)}
            >
              <option value="ru">RU</option>
              <option value="en">EN</option>
            </select>
          </label>

          <strong>{t.adminContentBaseMeaning}</strong>
          <div data-testid="content-base-meaning">
            {baseMeaningFor(selectedCard, orientation, overrideLang)}
          </div>

          <label htmlFor="content-override" style={{ display: 'flex', flexDirection: 'column' }}>
            {t.adminContentOverride}
            <textarea
              id="content-override"
              value={text}
              disabled={overrideLoading}
              rows={4}
              onChange={(event) => setText(event.target.value)}
            />
          </label>

          {overrideError && (
            <p role="alert" data-testid="content-override-error" style={{ margin: 0 }}>
              {overrideError}
            </p>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <button type="submit" disabled={pending}>
              {pending ? t.adminContentSaving : t.adminContentSave}
            </button>
            {message?.kind === 'saved' && (
              <p role="status" data-testid="content-saved" style={{ margin: 0 }}>
                {t.adminContentSaved}
              </p>
            )}
            {message?.kind === 'error' && (
              <p role="alert" data-testid="content-save-error" style={{ margin: 0 }}>
                {saveErrorText(message.code, t)}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
