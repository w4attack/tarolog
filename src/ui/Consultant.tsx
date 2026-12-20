import { useMemo, useState } from 'react'
import { drawSpread, type SpreadDraw } from '../engine/draw'
import { buildReading } from '../engine/reading'
import { formatCardCount } from '../i18n/format'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import type { HistoryApi } from '../api/history'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import { ReadingView } from './ReadingView'
import { getReadingRevealMode } from './displayPrefs'
import './reading.css'

/** Canonical card counts the consultant offers (map to canonical spreads). */
export const CONSULTANT_CARD_COUNTS = [1, 3, 7, 10] as const

/** Same limit as the `readings.question` column check in the schema. */
export const CONSULTANT_QUESTION_MAX = 300

const COUNT_TO_SPREAD: Record<number, string> = {
  1: 'single-pull',
  3: 'three-card',
  7: 'horseshoe',
  10: 'celtic-cross',
}

export type ConsultantQuestionValidation =
  | { ok: true; question: string }
  | { ok: false; error: 'question-too-long' }

export function validateConsultantQuestion(question: string): ConsultantQuestionValidation {
  const trimmed = typeof question === 'string' ? question.trim() : ''
  if (trimmed.length > CONSULTANT_QUESTION_MAX) return { ok: false, error: 'question-too-long' }
  return { ok: true, question: trimmed }
}

type DrawFn = (cardCount: number) => SpreadDraw

function defaultDrawFn(cardCount: number): SpreadDraw {
  const spreadKey = COUNT_TO_SPREAD[cardCount] ?? 'three-card'
  return drawSpread(spreadKey)
}

interface ConsultantProps {
  history?: HistoryApi
  signedIn?: boolean
  drawFn?: DrawFn
  overrides?: ContentOverrides | null
}

export function Consultant({
  history,
  signedIn = false,
  drawFn = defaultDrawFn,
  overrides,
}: ConsultantProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const [question, setQuestion] = useState('')
  const [cardCount, setCardCount] = useState<number>(3)
  const [draw, setDraw] = useState<SpreadDraw | null>(null)
  const [drawnQuestion, setDrawnQuestion] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [prompted, setPrompted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [revealMode] = useState(() => getReadingRevealMode())
  const [drawVersion, setDrawVersion] = useState(0)

  const reading = useMemo(
    () => (draw ? buildReading(draw, lang, { overrides }) : null),
    [draw, drawVersion, lang, overrides],
  )

  function handleDraw() {
    setDraw(drawFn(cardCount))
    setDrawVersion((current) => current + 1)
    setDrawnQuestion(question.trim())
    setSaved(false)
    setPrompted(false)
    setError(null)
  }

  async function handleSave() {
    if (!draw || saving) return
    const validated = validateConsultantQuestion(drawnQuestion)
    if (!validated.ok) {
      setError(t.validationQuestionTooLong)
      return
    }
    if (!signedIn) {
      setPrompted(true)
      return
    }
    if (!history) {
      setError(t.consultantSaveError)
      return
    }
    setSaving(true)
    setError(null)
    const result = await history.saveReading({
      spreadKey: draw.spreadKey,
      lang,
      seed: null,
      question: validated.question || null,
      cards: draw.cards.map((card, i) => ({
        positionIndex: i + 1,
        cardKey: card.cardKey,
        orientation: card.orientation,
      })),
    })
    setSaving(false)
    if (result.ok) setSaved(true)
    else setError(result.error ?? t.consultantSaveError)
  }

  return (
    <section data-testid="consultant" className="page-shell consultant-page">
      <header className="page-hero page-hero--compact">
        <span className="eyebrow">{t.appTitle}</span>
        <h1>{t.consultantTitle}</h1>
      </header>
      <div className="panel consultant-form">
        <div className="field">
          <label htmlFor="consultant-question">{t.consultantQuestionLabel}</label>
          <textarea
            id="consultant-question"
            className="textarea"
            rows={3}
            value={question}
            maxLength={CONSULTANT_QUESTION_MAX}
            placeholder={t.consultantQuestionPlaceholder}
            onChange={(event) => setQuestion(event.target.value.slice(0, CONSULTANT_QUESTION_MAX))}
          />
        </div>
        {question.trim() === '' && (
          <p data-testid="consultant-empty-hint" className="field__hint">
            {t.consultantQuestionHint}
          </p>
        )}
        <div className="field">
          <label htmlFor="consultant-count">{t.consultantCountLabel}</label>
          <select
            id="consultant-count"
            className="select"
            value={cardCount}
            onChange={(event) => setCardCount(Number(event.target.value))}
          >
            {CONSULTANT_CARD_COUNTS.map((count) => (
              <option key={count} value={count}>
                {formatCardCount(lang, count)}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn--primary btn--lg" onClick={handleDraw}>
          {reading ? t.redrawButton : t.drawButton}
        </button>
      </div>
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}
      {reading && draw && (
        <div className="panel consultant-result">
          {drawnQuestion && (
            <p data-testid="consultant-question" className="consultant-question">
              <strong>{t.consultantQuestionLabel}:</strong> {drawnQuestion}
            </p>
          )}
          <ReadingView key={drawVersion} reading={reading} revealMode={revealMode} />
          <div className="consultant-actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={saving}
              onClick={handleSave}
            >
              {t.consultantSave}
            </button>
            {prompted && <span data-testid="consultant-signin"> {t.consultantSignIn}</span>}
            {saved && <p data-testid="consultant-saved">{t.consultantSaved}</p>}
          </div>
        </div>
      )}
    </section>
  )
}
