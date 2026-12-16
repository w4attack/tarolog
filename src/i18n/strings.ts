import type { Lang } from './lang'

export interface Strings {
  appTitle: string
  catalogTitle: string
  positions: string
  empty: string
  notFound: string
  backHome: string
  drawButton: string
  redrawButton: string
  orientationUpright: string
  orientationReversed: string
  historyTitle: string
  historySignIn: string
  historyEmpty: string
  historyClear: string
  historyLoading: string
}

export const strings: Record<Lang, Strings> = {
  ru: {
    appTitle: 'Таролог',
    catalogTitle: 'Каталог раскладов',
    positions: 'Позиции',
    empty: 'Расклады скоро появятся — загляните позже.',
    notFound: 'Страница не найдена',
    backHome: 'На главную',
    drawButton: 'Сделать расклад',
    redrawButton: 'Ещё раз',
    orientationUpright: 'Прямо',
    orientationReversed: 'Перевёрнуто',
    historyTitle: 'История',
    historySignIn: 'Войдите, чтобы увидеть историю раскладов.',
    historyEmpty: 'Пока нет раскладов.',
    historyClear: 'Очистить историю',
    historyLoading: 'Загрузка…',
  },
  en: {
    appTitle: 'Tarolog',
    catalogTitle: 'Spread catalog',
    positions: 'Positions',
    empty: 'Spreads coming soon — check back later.',
    notFound: 'Page not found',
    backHome: 'Back home',
    drawButton: 'Draw cards',
    redrawButton: 'Draw again',
    orientationUpright: 'Upright',
    orientationReversed: 'Reversed',
    historyTitle: 'History',
    historySignIn: 'Sign in to see your reading history.',
    historyEmpty: 'No readings yet.',
    historyClear: 'Clear history',
    historyLoading: 'Loading…',
  },
}
