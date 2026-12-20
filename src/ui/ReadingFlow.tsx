import { useRef, useState } from 'react'
import { drawSpread, type SpreadDraw } from '../engine/draw'
import { buildReading } from '../engine/reading'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import type { HistoryApi } from '../api/history'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { ReadingView } from './ReadingView'
import './reading.css'

type DrawFn = (spreadKey: string) => SpreadDraw

export function ReadingFlow({
  spreadKey,
  signedIn = false,
  history,
  drawFn = drawSpread,
  overrides,
}: {
  spreadKey: string
  signedIn?: boolean
  history?: HistoryApi
  drawFn?: DrawFn
  overrides?: ContentOverrides | null
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [draw, setDraw] = useState<SpreadDraw | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const saveToken = useRef(0)
  const reading = draw ? buildReading(draw, lang, { overrides }) : null

  function handleDraw() {
    const next = drawFn(spreadKey)
    setDraw(next)
    setSaved(false)
    setSaveError(null)
    if (!signedIn || !history) return
    const token = ++saveToken.current
    history
      .saveReading({
        spreadKey: next.spreadKey,
        lang,
        seed: null,
        question: null,
        cards: next.cards.map((card, index) => ({
          positionIndex: index + 1,
          cardKey: card.cardKey,
          orientation: card.orientation,
        })),
      })
      .then((result) => {
        if (token !== saveToken.current) return
        if (result.ok) setSaved(true)
        else setSaveError(result.error ?? t.consultantSaveError)
      })
      .catch(() => {
        if (token === saveToken.current) setSaveError(t.uxNetworkError)
      })
  }

  return (
    <section data-testid="reading-flow">
      <button type="button" onClick={handleDraw}>
        {reading ? t.redrawButton : t.drawButton}
      </button>
      {saveError && (
        <p role="alert">
          {t.consultantSaveError} {saveError}
        </p>
      )}
      {saved && <p data-testid="reading-saved">{t.consultantSaved}</p>}
      {reading && <ReadingView reading={reading} />}
    </section>
  )
}
