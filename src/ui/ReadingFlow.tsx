import { useState } from 'react'
import { drawSpread, type SpreadDraw } from '../engine/draw'
import { buildReading } from '../engine/reading'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { ReadingView } from './ReadingView'
import './reading.css'

type DrawFn = (spreadKey: string) => SpreadDraw

export function ReadingFlow({ spreadKey, drawFn = drawSpread }: { spreadKey: string; drawFn?: DrawFn }) {
  const { lang } = useLang()
  const t = strings[lang]
  const [draw, setDraw] = useState<SpreadDraw | null>(null)
  const reading = draw ? buildReading(draw, lang) : null

  return (
    <section data-testid="reading-flow">
      <button type="button" onClick={() => setDraw(drawFn(spreadKey))}>
        {reading ? t.redrawButton : t.drawButton}
      </button>
      {reading && <ReadingView reading={reading} />}
    </section>
  )
}
