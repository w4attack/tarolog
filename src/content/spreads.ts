export interface SpreadPosition {
  /** 1-based position number. */
  index: number
  nameRu: string
  nameEn: string
  meaningRu: string
  meaningEn: string
}

export interface Spread {
  key: string
  nameRu: string
  nameEn: string
  cardCount: number
  positions: SpreadPosition[]
}

type PosRow = [nameRu: string, nameEn: string, meaningRu: string, meaningEn: string]

function buildPositions(rows: PosRow[]): SpreadPosition[] {
  return rows.map(([nameRu, nameEn, meaningRu, meaningEn], i) => ({
    index: i + 1,
    nameRu,
    nameEn,
    meaningRu,
    meaningEn,
  }))
}

const THREE_CARD: PosRow[] = [
  ['Прошлое', 'Past', 'Прошлое: что привело к этой ситуации.', 'The past: what led to the situation.'],
  ['Настоящее', 'Present', 'Настоящее: текущее положение дел.', 'The present: the current state of things.'],
  ['Будущее', 'Near future', 'Ближайшее будущее: куда всё движется.', 'The near future: where things are heading.'],
]

const HORSESHOE: PosRow[] = [
  ['Прошлое', 'Past', 'Прошлое: как прошлые события влияют на ситуацию.', 'Past influences that shape the situation.'],
  ['Настоящее', 'Present', 'Настоящее: обстоятельства прямо сейчас.', 'Present circumstances.'],
  ['Скрытые влияния', 'Hidden influences', 'Скрытые силы, работающие за кадром.', 'Hidden influences at work behind the scenes.'],
  ['Препятствия', 'Obstacles', 'Препятствия, стоящие на пути.', 'Obstacles standing in the way.'],
  ['Совет других', 'Advice from others', 'Что советуют окружающие люди.', 'Advice from other people.'],
  ['Лучший путь', 'Best path', 'Лучший путь, которым идти.', 'The best path to follow.'],
  ['Вероятный итог', 'Likely outcome', 'Вероятный итог при таком ходе.', 'The likely outcome.'],
]

const CELTIC_CROSS: PosRow[] = [
  ['Ситуация', 'Present situation', 'Настоящая ситуация: суть вопроса.', 'The present situation: the heart of the matter.'],
  ['Вызов', 'Challenge', 'Вызов или препятствие перед тобой.', 'The challenge you face.'],
  ['Корень', 'Root', 'Корень ситуации, далёкое прошлое.', 'The root cause and the distant past.'],
  ['Недавнее прошлое', 'Recent past', 'Недавнее прошлое, что остаётся позади.', 'Recent past influences that are fading.'],
  ['Лучший итог', 'Best outcome', 'Лучший возможный исход.', 'The best possible outcome.'],
  ['Ближайшее будущее', 'Near future', 'Ближайшее будущее: куда движется ситуация.', 'Near future developments.'],
  ['Ты сам', 'The querent', 'Ты сам: твоё положение и роль в вопросе.', 'Yourself, the querent, your stance in the matter.'],
  ['Окружение', 'Environment', 'Окружение и внешние обстоятельства.', 'Your environment and surrounding circumstances.'],
  ['Надежды и страхи', 'Hopes and fears', 'Надежды и страхи по этому вопросу.', 'Hopes and fears about the question.'],
  ['Итог', 'Final outcome', 'Финальный итог расклада.', 'The final outcome of the reading.'],
]

export const spreads: Spread[] = [
  {
    key: 'card-of-the-day',
    nameRu: 'Карта дня',
    nameEn: 'Card of the Day',
    cardCount: 1,
    positions: buildPositions([
      ['Энергия момента', 'Energy of the moment',
        'Фокус текущего дня: какая энергия ведёт тебя сегодня и на что направить внимание.',
        'Focus of the day: the energy guiding you today and where to place your attention.'],
    ]),
  },
  {
    key: 'single-pull',
    nameRu: 'Одиночный выпад',
    nameEn: 'Single Pull',
    cardCount: 1,
    positions: buildPositions([
      ['Ответ на запрос', 'The answer',
        'Короткий ответ на твой запрос: суть того, что стоит учесть прямо сейчас.',
        'A short answer to your question: the essence of what to keep in mind right now.'],
    ]),
  },
  {
    key: 'three-card',
    nameRu: 'Три карты',
    nameEn: 'Three-Card',
    cardCount: 3,
    positions: buildPositions(THREE_CARD),
  },
  {
    key: 'horseshoe',
    nameRu: 'Подкова',
    nameEn: 'Horseshoe',
    cardCount: 7,
    positions: buildPositions(HORSESHOE),
  },
  {
    key: 'celtic-cross',
    nameRu: 'Кельтский крест',
    nameEn: 'Celtic Cross',
    cardCount: 10,
    positions: buildPositions(CELTIC_CROSS),
  },
]

export function getSpread(key: string): Spread | undefined {
  return spreads.find((s) => s.key === key)
}
