import { useEffect, useState } from 'react'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import type { Reading } from '../engine/reading'
import type { ReadingRevealMode } from './displayPrefs'

export function ReadingView({
  reading,
  revealMode = 'all',
}: {
  reading: Reading
  revealMode?: ReadingRevealMode
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [visible, setVisible] = useState(revealMode === 'step' ? 1 : reading.entries.length)

  useEffect(() => {
    setVisible(revealMode === 'step' ? 1 : reading.entries.length)
  }, [reading, revealMode])

  const shown = revealMode === 'step' ? reading.entries.slice(0, visible) : reading.entries
  return (
    <div className="reading-view">
      <ol data-testid="reading-entries" className="reading-entries">
        {shown.map((entry) => (
          <li
            key={entry.positionIndex}
            className="reading-entry"
            style={{ animationDelay: `${(revealMode === 'step' ? 0 : entry.index) * 120}ms` }}
          >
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
      {revealMode === 'step' && (
        <div className="reading-step-controls" data-testid="reading-step-controls">
          <span data-testid="reading-progress">
            {Math.min(visible, reading.entries.length)} / {reading.entries.length}
          </span>
          {visible < reading.entries.length && (
            <button
              type="button"
              data-testid="reading-next-card"
              onClick={() =>
                setVisible((current) => Math.min(current + 1, reading.entries.length))
              }
            >
              {t.readingNextCard}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
