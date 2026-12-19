import { useState } from 'react'
import { drawSpread, type SpreadDraw } from '../engine/draw'
import { buildReading } from '../engine/reading'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { ReadingView } from './ReadingView'
import './reading.css'

type DrawFn = (spreadKey: string) => SpreadDraw

export function ReadingFlow({
  spreadKey,
  drawFn = drawSpread,
  overrides,
}: {
  spreadKey: string
  drawFn?: DrawFn
  overrides?: ContentOverrides | null
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [draw, setDraw] = useState<SpreadDraw | null>(null)
  const reading = draw ? buildReading(draw, lang, { overrides }) : null

  return (
    <section data-testid="reading-flow">
      <button type="button" onClick={() => setDraw(drawFn(spreadKey))}>
        {reading ? t.redrawButton : t.drawButton}
      </button>
      {reading && <ReadingView reading={reading} />}
    </section>
  )
}
