import type { Lang } from './lang'

export function formatCardCount(lang: Lang, n: number): string {
  if (lang === 'en') return `${n} ${n === 1 ? 'card' : 'cards'}`
  const mod10 = n % 10
  const mod100 = n % 100
  let word = 'карт'
  if (mod10 === 1 && mod100 !== 11) {
    word = 'карта'
  } else if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    word = 'карты'
  }
  return `${n} ${word}`
}

const CURRENCY_SYMBOLS: Record<string, string> = { RUB: '₽', USD: '$', EUR: '€' }

export function formatPrice(amount: number, currency: string): string {
  const suffix = CURRENCY_SYMBOLS[currency] ?? currency
  return `${amount} ${suffix}`
}
