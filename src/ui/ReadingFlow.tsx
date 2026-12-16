import { useState } from 'react'
import { drawSpread, type SpreadDraw } from '../engine/draw'
import { buildReading } from '../engine/reading'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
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
      {reading && (
        <ol data-testid="reading-entries">
          {reading.entries.map((entry) => (
            <li key={entry.positionIndex} className="reading-entry" style={{ animationDelay: `${entry.index * 120}ms` }}>
              <div className="reading-position">{entry.positionName}</div>
              <div className="reading-card">
                <strong>{entry.cardName}</strong>
                <span className={`reading-orientation reading-orientation--${entry.orientation}`}>
                  {entry.orientation === 'reversed' ? t.orientationReversed : t.orientationUpright}
                </span>
              </div>
              <div className="reading-keyword">{entry.keyword}</div>
              <p>{entry.interpretation}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
