import type { Lang } from './lang'

export interface Strings {
  appTitle: string
  catalogTitle: string
  positions: string
  empty: string
  notFound: string
  backHome: string
}

export const strings: Record<Lang, Strings> = {
  ru: {
    appTitle: 'Таролог',
    catalogTitle: 'Каталог раскладов',
    positions: 'Позиции',
    empty: 'Расклады скоро появятся — загляните позже.',
    notFound: 'Страница не найдена',
    backHome: 'На главную',
  },
  en: {
    appTitle: 'Tarolog',
    catalogTitle: 'Spread catalog',
    positions: 'Positions',
    empty: 'Spreads coming soon — check back later.',
    notFound: 'Page not found',
    backHome: 'Back home',
  },
}
