export type Arcana = 'major' | 'minor'
export type Suit = 'wands' | 'cups' | 'swords' | 'pents'

export interface Card {
  /** Stable slug, never renumbered after release (tarot-canon skill). */
  key: string
  nameRu: string
  nameEn: string
  arcana: Arcana
  suit: Suit | null
  number: number
}

const MAJORS: [key: string, ru: string, en: string][] = [
  ['major-00-fool', 'Шут', 'The Fool'],
  ['major-01-magician', 'Маг', 'The Magician'],
  ['major-02-high-priestess', 'Верховная Жрица', 'The High Priestess'],
  ['major-03-empress', 'Императрица', 'The Empress'],
  ['major-04-emperor', 'Император', 'The Emperor'],
  ['major-05-hierophant', 'Иерофант', 'The Hierophant'],
  ['major-06-lovers', 'Влюблённые', 'The Lovers'],
  ['major-07-chariot', 'Колесница', 'The Chariot'],
  ['major-08-strength', 'Сила', 'Strength'],
  ['major-09-hermit', 'Отшельник', 'The Hermit'],
  ['major-10-wheel', 'Колесо Фортуны', 'Wheel of Fortune'],
  ['major-11-justice', 'Справедливость', 'Justice'],
  ['major-12-hanged-man', 'Повешенный', 'The Hanged Man'],
  ['major-13-death', 'Смерть', 'Death'],
  ['major-14-temperance', 'Умеренность', 'Temperance'],
  ['major-15-devil', 'Дьявол', 'The Devil'],
  ['major-16-tower', 'Башня', 'The Tower'],
  ['major-17-star', 'Звезда', 'The Star'],
  ['major-18-moon', 'Луна', 'The Moon'],
  ['major-19-sun', 'Солнце', 'The Sun'],
  ['major-20-judgement', 'Суд', 'Judgement'],
  ['major-21-world', 'Мир', 'The World'],
]

const SUIT_GEN_RU: Record<Suit, string> = {
  wands: 'Жезлов',
  cups: 'Кубков',
  swords: 'Мечей',
  pents: 'Пентаклей',
}

const SUIT_EN: Record<Suit, string> = {
  wands: 'Wands',
  cups: 'Cups',
  swords: 'Swords',
  pents: 'Pentacles',
}

const RANK_KEYS = [
  '01-ace', '02-two', '03-three', '04-four', '05-five', '06-six',
  '07-seven', '08-eight', '09-nine', '10-ten', '11-page',
  '12-knight', '13-queen', '14-king',
] as const

const RANK_RU = [
  'Туз', 'Двойка', 'Тройка', 'Четвёрка', 'Пятёрка', 'Шестёрка',
  'Семёрка', 'Восьмёрка', 'Девятка', 'Десятка', 'Паж',
  'Рыцарь', 'Королева', 'Король',
] as const

const RANK_EN = [
  'Ace', 'Two', 'Three', 'Four', 'Five', 'Six',
  'Seven', 'Eight', 'Nine', 'Ten', 'Page',
  'Knight', 'Queen', 'King',
] as const

function majorCards(): Card[] {
  return MAJORS.map(([key, nameRu, nameEn]) => ({
    key,
    nameRu,
    nameEn,
    arcana: 'major' as const,
    suit: null,
    number: Number(key.slice(6, 8)),
  }))
}

function minorCards(): Card[] {
  const suits: Suit[] = ['wands', 'cups', 'swords', 'pents']
  return suits.flatMap((suit) =>
    RANK_KEYS.map((rankKey, i) => ({
      key: `${suit}-${rankKey}`,
      nameRu: `${RANK_RU[i]} ${SUIT_GEN_RU[suit]}`,
      nameEn: `${RANK_EN[i]} of ${SUIT_EN[suit]}`,
      arcana: 'minor' as const,
      suit,
      number: i + 1,
    })),
  )
}

export const deck: Card[] = [...majorCards(), ...minorCards()]

export function getCard(key: string): Card | undefined {
  return deck.find((c) => c.key === key)
}
