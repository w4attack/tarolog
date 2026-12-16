import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import type { Reading } from '../engine/reading'

export function ReadingView({ reading }: { reading: Reading }) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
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
  )
}
