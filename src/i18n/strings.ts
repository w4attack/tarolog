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
  purchaseSignIn: string
  purchaseBuy: string
  purchasePending: string
  purchaseConfirm: string
  purchaseError: string
  purchaseLoading: string
  weeklyFree: string
  weeklyPending: string
  weeklyUsed: string
  weeklyClaimed: string
  weeklyError: string
  favTitle: string
  favAdd: string
  favRemove: string
  favSignIn: string
  favEmpty: string
  favLoading: string
  favReading: string
  favRemoveBtn: string
  profileTitle: string
  starsLabel: string
  starsSpend: string
  starsSoon: string
  starsLedger: string
  starsEmpty: string
  starsSignIn: string
  starsError: string
  langSwitchAria: string
  consultantTitle: string
  consultantQuestionLabel: string
  consultantQuestionPlaceholder: string
  consultantCountLabel: string
  consultantSave: string
  consultantSaved: string
  consultantSaveError: string
  consultantQuestionHint: string
  consultantSignIn: string
  themeSwitchAria: string
  themeLight: string
  themeDark: string
  adminTitle: string
  adminHome: string
  adminHomeHint: string
  adminForbidden: string
  adminForbiddenHint: string
  adminLoading: string
  adminSoon: string
  adminNavRoles: string
  adminNavUsers: string
  adminNavContent: string
  adminNavPricing: string
  adminNavTransactions: string
  adminNavStats: string
  adminGrantTitle: string
  adminGrantUserId: string
  adminGrantSpread: string
  adminGrantSubmit: string
  adminGrantPending: string
  adminGrantSuccess: string
  adminGrantAlready: string
  adminGrantError: string
  adminGrantNoApi: string
  adminGrantForbidden: string
  adminGrantInvalidUser: string
  adminGrantInvalidSpread: string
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
    purchaseSignIn: 'Войдите, чтобы купить этот расклад.',
    purchaseBuy: 'Купить',
    purchasePending: 'Оформляем…',
    purchaseConfirm: 'Расклад разблокирован — можно делать.',
    purchaseError: 'Не удалось оформить покупку. Попробуйте ещё раз.',
    purchaseLoading: 'Загрузка…',
    weeklyFree: 'Бесплатно на этой неделе',
    weeklyPending: 'Активируем…',
    weeklyUsed: 'Бесплатный доступ активирован — можно делать расклад.',
    weeklyClaimed: 'Бесплатный доступ на этой неделе уже использован. Следующий сброс: ',
    weeklyError: 'Не удалось активировать бесплатный доступ.',
    favTitle: 'Избранное',
    favAdd: 'В избранное',
    favRemove: 'Убрать из избранного',
    favSignIn: 'Войдите, чтобы добавлять в избранное.',
    favEmpty: 'В избранном пока пусто.',
    favLoading: 'Загрузка…',
    favReading: 'Сохранённый расклад',
    favRemoveBtn: 'Убрать',
    profileTitle: 'Профиль',
    starsLabel: 'Звёзды',
    starsSpend: 'Потратить звёзды',
    starsSoon: 'в разработке',
    starsLedger: 'История звёзд',
    starsEmpty: 'Движений пока нет.',
    starsSignIn: 'Войдите, чтобы увидеть профиль.',
    starsError: 'Не удалось загрузить звёзды.',
    langSwitchAria: 'Сменить язык',
    consultantTitle: 'Консультант',
    consultantQuestionLabel: 'Ваш вопрос',
    consultantQuestionPlaceholder: 'Например: что мне сейчас важно увидеть?',
    consultantCountLabel: 'Количество карт',
    consultantSave: 'Сохранить в историю',
    consultantSaved: 'Расклад сохранён в истории.',
    consultantSaveError: 'Не удалось сохранить расклад.',
    consultantQuestionHint: 'Вопрос необязателен, но с вопросом расклад точнее.',
    consultantSignIn: 'Войдите, чтобы сохранять расклады.',
    themeSwitchAria: 'Сменить тему',
    themeLight: 'Светлая',
    themeDark: 'Тёмная',
    adminTitle: 'Админ-панель',
    adminHome: 'Главная',
    adminHomeHint: 'Разделы админки появятся здесь.',
    adminForbidden: 'Доступ запрещён',
    adminForbiddenHint: 'Этот раздел доступен только сотрудникам.',
    adminLoading: 'Загрузка…',
    adminSoon: 'в разработке',
    adminNavRoles: 'Роли',
    adminNavUsers: 'Пользователи',
    adminNavContent: 'Контент',
    adminNavPricing: 'Цены',
    adminNavTransactions: 'Транзакции',
    adminNavStats: 'Статистика',
    adminGrantTitle: 'Ручная выдача расклада',
    adminGrantUserId: 'ID пользователя',
    adminGrantSpread: 'Расклад',
    adminGrantSubmit: 'Выдать доступ',
    adminGrantPending: 'Выдаём…',
    adminGrantSuccess: 'Доступ выдан — расклад открыт пользователю.',
    adminGrantAlready: 'Расклад уже открыт у этого пользователя.',
    adminGrantError: 'Не удалось выдать доступ. Попробуйте ещё раз.',
    adminGrantNoApi: 'Сервис выдачи недоступен.',
    adminGrantForbidden: 'Недостаточно прав для выдачи доступа.',
    adminGrantInvalidUser: 'Укажите ID пользователя.',
    adminGrantInvalidSpread: 'Выберите расклад.',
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
    purchaseSignIn: 'Sign in to buy this spread.',
    purchaseBuy: 'Buy',
    purchasePending: 'Processing…',
    purchaseConfirm: 'Spread unlocked — you can draw now.',
    purchaseError: 'Purchase failed. Try again.',
    purchaseLoading: 'Loading…',
    weeklyFree: 'Free this week',
    weeklyPending: 'Claiming…',
    weeklyUsed: 'Free access activated — you can draw now.',
    weeklyClaimed: 'The weekly free access is already used. Next reset: ',
    weeklyError: 'Could not activate the free access.',
    favTitle: 'Favorites',
    favAdd: 'Add to favorites',
    favRemove: 'Remove from favorites',
    favSignIn: 'Sign in to save favorites.',
    favEmpty: 'Nothing in favorites yet.',
    favLoading: 'Loading…',
    favReading: 'Saved reading',
    favRemoveBtn: 'Remove',
    profileTitle: 'Profile',
    starsLabel: 'Stars',
    starsSpend: 'Spend stars',
    starsSoon: 'in development',
    starsLedger: 'Stars history',
    starsEmpty: 'No entries yet.',
    starsSignIn: 'Sign in to see your profile.',
    starsError: 'Could not load stars.',
    langSwitchAria: 'Change language',
    consultantTitle: 'Consultant',
    consultantQuestionLabel: 'Your question',
    consultantQuestionPlaceholder: 'e.g. What should I focus on right now?',
    consultantCountLabel: 'Number of cards',
    consultantSave: 'Save to history',
    consultantSaved: 'Reading saved to your history.',
    consultantSaveError: 'Could not save the reading.',
    consultantQuestionHint: 'The question is optional, but a question makes the reading more focused.',
    consultantSignIn: 'Sign in to save readings.',
    themeSwitchAria: 'Switch theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    adminTitle: 'Admin panel',
    adminHome: 'Home',
    adminHomeHint: 'Admin screens will appear here.',
    adminForbidden: 'Access denied',
    adminForbiddenHint: 'This section is available to staff only.',
    adminLoading: 'Loading…',
    adminSoon: 'in development',
    adminNavRoles: 'Roles',
    adminNavUsers: 'Users',
    adminNavContent: 'Content',
    adminNavPricing: 'Pricing',
    adminNavTransactions: 'Transactions',
    adminNavStats: 'Stats',
    adminGrantTitle: 'Manual spread grant',
    adminGrantUserId: 'User ID',
    adminGrantSpread: 'Spread',
    adminGrantSubmit: 'Grant access',
    adminGrantPending: 'Granting…',
    adminGrantSuccess: 'Access granted — the spread is unlocked for the user.',
    adminGrantAlready: 'The spread is already unlocked for this user.',
    adminGrantError: 'Could not grant access. Try again.',
    adminGrantNoApi: 'The grant service is unavailable.',
    adminGrantForbidden: 'You do not have permission to grant access.',
    adminGrantInvalidUser: 'Enter a user ID.',
    adminGrantInvalidSpread: 'Choose a spread.',
  },
}
