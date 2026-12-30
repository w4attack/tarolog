import { DEFAULT_LANG, type Lang } from './lang'

export interface Strings {
  appTitle: string
  homeLink: string
  navAria: string
  readingNextCard: string
  catalogTitle: string
  catalogSubtitle: string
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
  profileDisplayName: string
  profileNamePlaceholder: string
  profileSaveName: string
  profileSaved: string
  profileNameTooLong: string
  profileLanguage: string
  profileTheme: string
  profileHistoryLink: string
  profileFavoritesLink: string
  profileEmail: string
  profileEmailSoon: string
  authTitle: string
  authSubtitle: string
  authSignIn: string
  authSignUp: string
  authEmail: string
  authUsername: string
  authUsernameHint: string
  authPassword: string
  authPasswordHint: string
  authSwitchToSignUp: string
  authSwitchToSignIn: string
  authUnavailable: string
  authConfirmation: string
  authBlocked: string
  authSignOut: string
  authSigningIn: string
  authSigningUp: string
  authGuestCta: string
  authSignedInAs: string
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
  adminNavStars: string
  adminNavStats: string
  adminStarsTitle: string
  adminStarsLoading: string
  adminStarsEmpty: string
  adminStarsLoadError: string
  adminStarsNoApi: string
  adminStarsForbidden: string
  adminStarsUser: string
  adminStarsMode: string
  adminStarsModeIssue: string
  adminStarsModeAdjust: string
  adminStarsAmount: string
  adminStarsReason: string
  adminStarsSubmit: string
  adminStarsPending: string
  adminStarsBalance: string
  adminStarsSuccess: string
  adminStarsChangeError: string
  adminStarsInvalidAmount: string
  adminStarsInvalidUser: string
  adminStarsInvalidReason: string
  adminStarsInsufficient: string
  adminStarsOwnerProtected: string
  validationQuestionTooLong: string
  adminPricingTitle: string
  adminPricingLoading: string
  adminPricingUnavailable: string
  adminPricingError: string
  adminPricingSpreads: string
  adminPricingPrice: string
  adminPricingCurrency: string
  adminPricingLabel: string
  adminPricingNoPriceHint: string
  adminPricingSubscription: string
  adminPricingSubscriptionPrice: string
  adminPricingSubscriptionCurrency: string
  adminPricingPeriod: string
  adminPricingPeriodMonth: string
  adminPricingPeriodYear: string
  adminPricingSave: string
  adminPricingSaving: string
  adminPricingSaved: string
  adminPricingInvalid: string
  adminPricingForbidden: string
  adminPricingSaveError: string
  adminPricingDemoNote: string
  adminStatsTitle: string
  adminStatsPeriod: string
  adminStatsPeriod7d: string
  adminStatsPeriod30d: string
  adminStatsPeriodAll: string
  adminStatsDemo: string
  adminStatsDemoTag: string
  adminStatsRevenue: string
  adminStatsActiveUsers: string
  adminStatsDraws: string
  adminStatsPopular: string
  adminStatsEmptyPopular: string
  adminStatsLoading: string
  adminStatsError: string
  adminStatsInvalidPeriod: string
  adminStatsUnavailable: string
  adminStatsForbiddenHint: string
  adminStatsAsOf: string
  adminStatsExport: string
  adminStatsCsvFrom: string
  adminStatsCsvTo: string
  adminStatsCsvSpread: string
  adminStatsCsvCount: string
  adminUsersTitle: string
  adminUsersSearchLabel: string
  adminUsersSearchPlaceholder: string
  adminUsersLoading: string
  adminUsersEmpty: string
  adminUsersError: string
  adminUsersNoApi: string
  adminUsersActionError: string
  adminUsersBlocked: string
  adminUsersActive: string
  adminUsersBlock: string
  adminUsersUnblock: string
  adminUsersRoleOwner: string
  adminUsersRoleAdmin: string
  adminUsersRoleModerator: string
  adminUsersRoleSupport: string
  adminUsersRoleUser: string
  uxRetry: string
  uxBackCatalog: string
  uxCatalogEmptyAction: string
  uxLedgerEmptyHint: string
  uxReadingUnavailable: string
  uxNetworkError: string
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
  adminRolesTitle: string
  adminRolesSearchLabel: string
  adminRolesSearchPlaceholder: string
  adminRolesRoleLabel: string
  adminRolesEmpty: string
  adminRolesNoMatch: string
  adminRolesLoading: string
  adminRolesLoadError: string
  adminRolesUnavailable: string
  adminRolesForbidden: string
  adminRolesOwnerHint: string
  adminRolesSaved: string
  adminRolesError: string
  adminRolesMakeAdmin: string
  adminRolesMakeModerator: string
  adminRolesMakeSupport: string
  adminRolesRevoke: string
  adminRolesRoleOwner: string
  adminRolesRoleAdmin: string
  adminRolesRoleModerator: string
  adminRolesRoleSupport: string
  adminRolesRoleUser: string
  adminRolesErrForbidden: string
  adminRolesErrOwnerProtected: string
  adminRolesErrCannotModifyAdmin: string
  adminRolesErrSelf: string
  adminRolesErrInvalidRole: string
  adminRolesErrUserNotFound: string
  adminNavSpreads: string
  adminNavFeatures: string
  adminContentTitle: string
  adminContentUnavailable: string
  adminContentLoading: string
  adminContentError: string
  adminContentEmpty: string
  adminContentForbidden: string
  adminContentBaseMeaning: string
  adminContentSearch: string
  adminContentCard: string
  adminContentOrientation: string
  adminContentLang: string
  adminContentOverride: string
  adminContentSave: string
  adminContentSaving: string
  adminContentSaved: string
  adminContentNoMatch: string
  adminContentErrEmpty: string
  adminContentErrTooLong: string
  adminContentErrInvalid: string
  adminContentErrMalformed: string
  adminContentErrSave: string
  adminContentOverrideError: string
  adminSpreadsTitle: string
  adminSpreadsUnavailable: string
  adminSpreadsLoading: string
  adminSpreadsError: string
  adminSpreadsEmpty: string
  adminSpreadsForbidden: string
  adminSpreadsStatusActive: string
  adminSpreadsStatusHidden: string
  adminSpreadsActivate: string
  adminSpreadsDeactivate: string
  adminSpreadsActivating: string
  adminSpreadsDeactivating: string
  adminSpreadsLabelSuffix: string
  adminSpreadsSaveLabels: string
  adminSpreadsSaving: string
  adminSpreadsUpdated: string
  adminSpreadsLabelsSaved: string
  adminSpreadsErrForbidden: string
  adminSpreadsErrUnknown: string
  adminSpreadsErrInvalid: string
  adminSpreadsErrEmptyLabel: string
  adminSpreadsErrLongLabel: string
  adminSpreadsErrSave: string
  adminTransactionsTitle: string
  adminTransactionsUnavailable: string
  adminTransactionsLoading: string
  adminTransactionsEmpty: string
  adminTransactionsError: string
  adminTransactionsErrForbidden: string
  adminTransactionsTypeAll: string
  adminTransactionsTypePurchase: string
  adminTransactionsTypeGrant: string
  adminTransactionsTypeStarsIssue: string
  adminTransactionsTypeStarsAdjust: string
  adminTransactionsTypeWeeklyClaim: string
  adminTransactionsFilterType: string
  adminTransactionsFilterUser: string
  adminTransactionsApply: string
  adminTransactionsReset: string
  adminTransactionsPrev: string
  adminTransactionsNext: string
  adminTransactionsPageInfo: string
  adminTransactionsTotal: string
  adminTransactionsExport: string
  adminTransactionsColType: string
  adminTransactionsColUser: string
  adminTransactionsColItem: string
  adminTransactionsColAmount: string
  adminTransactionsColCurrency: string
  adminTransactionsColCreated: string
  adminTogglesTitle: string
  adminTogglesLoading: string
  adminTogglesUnavailable: string
  adminTogglesError: string
  adminTogglesEmpty: string
  adminTogglesStarsSpending: string
  adminTogglesStarsSpendingHint: string
  adminTogglesSubscriptionCharging: string
  adminTogglesSubscriptionChargingHint: string
  adminTogglesConsultant: string
  adminTogglesConsultantHint: string
  adminTogglesLanguageSwitcher: string
  adminTogglesLanguageSwitcherHint: string
  adminTogglesSave: string
  adminTogglesSaving: string
  adminTogglesSaved: string
  adminTogglesForbidden: string
  adminTogglesInvalid: string
  adminTogglesSaveError: string
  adminTogglesSwitcherSection: string
  adminTogglesSwitcherMode: string
  adminTogglesSwitcherMenu: string
  adminTogglesSwitcherToggle: string
  adminTogglesSwitcherCurrent: string
  adminTogglesSwitcherForbidden: string
  adminDisplaySection: string
  adminDisplayHomeLabel: string
  adminDisplayHomeLabelHome: string
  adminDisplayHomeLabelBrand: string
  adminDisplayRevealMode: string
  adminDisplayRevealAll: string
  adminDisplayRevealStep: string
  adminDisplayThemeControl: string
  adminDisplayThemeIcon: string
  adminDisplayThemeWords: string
  adminDisplayThemeSlider: string
  adminDisplayFavoritesIcon: string
  adminDisplayFavoritesHeart: string
  adminDisplayFavoritesBookmark: string
  adminDisplayForbidden: string
  adminSettings: string
  adminSettingsOpen: string
  adminSettingsClose: string
  adminSettingsSearch: string
  adminSettingsRestore: string
  adminSettingsRedirect: string
  adminSettingsRedirectDesc: string
  adminSettingsInterface: string
  adminSettingsInterfaceDesc: string
  adminInterface1: string
  adminInterface2: string
  adminSettingsDensity: string
  adminDensityComfortable: string
  adminDensityCompact: string
  adminDensityFocus: string
  adminSettingsTheme: string
  adminSettingsThemeDesc: string
  adminSettingsSyncTheme: string
  adminSettingsSyncThemeDesc: string
  adminSettingsThemeToggle: string
  adminGroupAccess: string
  adminGroupWorkspace: string
  adminGroupSystem: string
  adminSecGeneral: string
  adminSecAppearance: string
  adminSecAudit: string
  adminSecRoles: string
  adminSecUsers: string
  adminSecGrant: string
  adminSecContent: string
  adminSecSpreads: string
  adminSecPricing: string
  adminSecFeatures: string
  adminSecStars: string
  adminSecStats: string
  adminSettingsSubscriptions: string
  adminSettingsAddPlan: string
  adminSettingsPlanName: string
  adminSettingsPlanPrice: string
  adminSettingsPlanCurrency: string
  adminSettingsPlanPeriod: string
  adminSettingsPlanMonthly: string
  adminSettingsPlanYearly: string
  adminSettingsPlanForever: string
  adminSettingsPlanSave: string
  adminSettingsPlansEmpty: string
  adminSettingsPlanDelete: string
  adminSettingsPlanError: string
  adminSettingsSaved: string
  adminSettingsLoginRedirect: string
  adminSettingsLoginRedirectDesc: string
  adminLoginRedirectHome: string
  adminLoginRedirectProfile: string
  adminLoginRedirectHistory: string
  adminLoginRedirectFavorites: string
  adminLoginRedirectConsultant: string
}

const catalogs: Record<Lang, Strings> = {
  ru: {
    appTitle: 'Таролог',
    homeLink: 'Главная',
    navAria: 'Навигация по сайту',
    readingNextCard: 'Следующая карта',
    catalogTitle: 'Каталог раскладов',
    catalogSubtitle: 'Выберите расклад — от короткого ответа на день до глубокого разбора ситуации.',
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
    profileDisplayName: 'Отображаемое имя',
    profileNamePlaceholder: 'Не указано',
    profileSaveName: 'Сохранить имя',
    profileSaved: 'Профиль сохранён.',
    profileNameTooLong: 'Имя слишком длинное (максимум 80 символов).',
    profileLanguage: 'Язык',
    profileTheme: 'Тема',
    profileHistoryLink: 'История раскладов',
    profileFavoritesLink: 'Избранное',
    profileEmail: 'Email',
    profileEmailSoon: 'Привязка в разработке',
    authTitle: 'Вход и регистрация',
    authSubtitle: 'Сохраняйте расклады, избранное и баланс звёзд в своём аккаунте.',
    authSignIn: 'Войти',
    authSignUp: 'Создать аккаунт',
    authEmail: 'Email',
    authUsername: 'Имя пользователя',
    authUsernameHint: '3–24 символа: латинские буквы, цифры и _.',
    authPassword: 'Пароль',
    authPasswordHint: 'Минимум 6 символов.',
    authSwitchToSignUp: 'Нет аккаунта? Зарегистрироваться',
    authSwitchToSignIn: 'Уже есть аккаунт? Войти',
    authUnavailable:
      'Авторизация недоступна: не настроено подключение к Supabase. Добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env.',
    authConfirmation: 'Проверьте почту и подтвердите аккаунт, затем войдите.',
    authBlocked: 'Аккаунт заблокирован администратором.',
    authSignOut: 'Выйти',
    authSigningIn: 'Входим…',
    authSigningUp: 'Создаём аккаунт…',
    authGuestCta: 'Войти или зарегистрироваться',
    authSignedInAs: 'Вы вошли в аккаунт',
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
    adminNavStars: 'Звёзды',
    adminNavStats: 'Статистика',
    adminStarsTitle: 'Звёзды',
    adminStarsLoading: 'Загрузка…',
    adminStarsEmpty: 'Пользователей пока нет.',
    adminStarsLoadError: 'Не удалось загрузить пользователей.',
    adminStarsNoApi: 'Сервис звёзд недоступен.',
    adminStarsForbidden: 'Недостаточно прав: менять звёзды могут только владелец и администратор.',
    adminStarsUser: 'Пользователь',
    adminStarsMode: 'Операция',
    adminStarsModeIssue: 'Начислить',
    adminStarsModeAdjust: 'Скорректировать',
    adminStarsAmount: 'Сумма',
    adminStarsReason: 'Причина',
    adminStarsSubmit: 'Применить',
    adminStarsPending: 'Применяем…',
    adminStarsBalance: 'Звёзды:',
    adminStarsSuccess: 'Звёзды обновлены. Новый баланс: {balance}.',
    adminStarsChangeError: 'Не удалось изменить звёзды. Попробуйте ещё раз.',
    adminStarsInvalidAmount: 'Укажите целое число, не равное нулю (начисление — больше нуля).',
    adminStarsInvalidUser: 'Выберите пользователя.',
    adminStarsInvalidReason: 'Причина слишком длинная: максимум 200 символов.',
    adminStarsInsufficient: 'Нельзя уменьшить баланс ниже нуля.',
    adminStarsOwnerProtected: 'Менять звёзды владельца может только владелец.',
    validationQuestionTooLong: 'Вопрос слишком длинный: максимум 300 символов.',
    adminPricingTitle: 'Цены и подписка',
    adminPricingLoading: 'Загрузка настроек цен…',
    adminPricingUnavailable: 'Настройки цен недоступны: нет подключения к базе.',
    adminPricingError: 'Не удалось загрузить настройки цен.',
    adminPricingSpreads: 'Цены раскладов',
    adminPricingPrice: 'Цена',
    adminPricingCurrency: 'Валюта',
    adminPricingLabel: 'Подпись цены',
    adminPricingNoPriceHint: 'Пусто — цена в каталоге скрыта.',
    adminPricingSubscription: 'Модель подписки',
    adminPricingSubscriptionPrice: 'Цена подписки',
    adminPricingSubscriptionCurrency: 'Валюта подписки',
    adminPricingPeriod: 'Период',
    adminPricingPeriodMonth: 'Месяц',
    adminPricingPeriodYear: 'Год',
    adminPricingSave: 'Сохранить',
    adminPricingSaving: 'Сохраняем…',
    adminPricingSaved: 'Настройки сохранены.',
    adminPricingInvalid: 'Проверьте цены: сумма от 0 до 1 000 000, не более 2 знаков после запятой, валюта и период из списка.',
    adminPricingForbidden: 'Недостаточно прав: сохранять могут только владелец и администратор.',
    adminPricingSaveError: 'Не удалось сохранить настройки.',
    adminPricingDemoNote: 'Оплата подписки в v1 отключена (демо-режим, только данные).',
    adminStatsTitle: 'Статистика',
    adminStatsPeriod: 'Период',
    adminStatsPeriod7d: '7 дней',
    adminStatsPeriod30d: '30 дней',
    adminStatsPeriodAll: 'Всё время',
    adminStatsDemo: 'Демо-данные: суммы не являются реальными платежами.',
    adminStatsDemoTag: 'демо',
    adminStatsRevenue: 'Выручка (демо)',
    adminStatsActiveUsers: 'Активные пользователи',
    adminStatsDraws: 'Расклады',
    adminStatsPopular: 'Популярные расклады',
    adminStatsEmptyPopular: 'За выбранный период данных нет.',
    adminStatsLoading: 'Загрузка…',
    adminStatsError: 'Не удалось загрузить статистику.',
    adminStatsInvalidPeriod: 'Некорректный период.',
    adminStatsUnavailable: 'Статистика недоступна: нет подключения к данным.',
    adminStatsForbiddenHint: 'Статистика доступна ролям владельца, администратора и модератора.',
    adminStatsAsOf: 'По состоянию на',
    adminStatsExport: 'Экспорт CSV',
    adminStatsCsvFrom: 'С',
    adminStatsCsvTo: 'По',
    adminStatsCsvSpread: 'Расклад',
    adminStatsCsvCount: 'Количество',
    adminUsersTitle: 'Пользователи',
    adminUsersSearchLabel: 'Поиск по имени или email',
    adminUsersSearchPlaceholder: 'Имя или email',
    adminUsersLoading: 'Загрузка…',
    adminUsersEmpty: 'Пользователи не найдены.',
    adminUsersError: 'Не удалось загрузить пользователей.',
    adminUsersNoApi: 'Сервис управления пользователями не подключён.',
    adminUsersActionError: 'Не удалось изменить статус пользователя.',
    adminUsersBlocked: 'Заблокирован',
    adminUsersActive: 'Активен',
    adminUsersBlock: 'Заблокировать',
    adminUsersUnblock: 'Разблокировать',
    adminUsersRoleOwner: 'Владелец',
    adminUsersRoleAdmin: 'Администратор',
    adminUsersRoleModerator: 'Модератор',
    adminUsersRoleSupport: 'Поддержка',
    adminUsersRoleUser: 'Пользователь',
    uxRetry: 'Повторить',
    uxBackCatalog: 'К каталогу',
    uxCatalogEmptyAction: 'Открыть Консультанта',
    uxLedgerEmptyHint: 'Звёзды появятся здесь после первых начислений.',
    uxReadingUnavailable: 'Расклад больше недоступен — прочтение не удалось восстановить.',
    uxNetworkError: 'Не удалось подключиться. Проверьте соединение и попробуйте ещё раз.',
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
    adminRolesTitle: 'Управление ролями',
    adminRolesSearchLabel: 'Поиск пользователей',
    adminRolesSearchPlaceholder: 'Имя или email',
    adminRolesRoleLabel: 'Роль',
    adminRolesEmpty: 'Пользователи не найдены.',
    adminRolesNoMatch: 'Ничего не найдено.',
    adminRolesLoading: 'Загрузка…',
    adminRolesLoadError: 'Не удалось загрузить пользователей.',
    adminRolesUnavailable: 'Сервис ролей недоступен.',
    adminRolesForbidden: 'Недостаточно прав для управления ролями.',
    adminRolesOwnerHint: 'Владельца нельзя изменить или лишить роли.',
    adminRolesSaved: 'Роль сохранена.',
    adminRolesError: 'Не удалось сохранить роль.',
    adminRolesMakeAdmin: 'Назначить админом',
    adminRolesMakeModerator: 'Назначить модератором',
    adminRolesMakeSupport: 'Назначить поддержкой',
    adminRolesRevoke: 'Снять роль',
    adminRolesRoleOwner: 'Владелец',
    adminRolesRoleAdmin: 'Админ',
    adminRolesRoleModerator: 'Модератор',
    adminRolesRoleSupport: 'Поддержка',
    adminRolesRoleUser: 'Пользователь',
    adminRolesErrForbidden: 'Недостаточно прав.',
    adminRolesErrOwnerProtected: 'Владельца изменить нельзя.',
    adminRolesErrCannotModifyAdmin: 'Админ не может менять других админов.',
    adminRolesErrSelf: 'Нельзя менять собственную роль.',
    adminRolesErrInvalidRole: 'Недопустимая роль.',
    adminRolesErrUserNotFound: 'Пользователь не найден.',
    adminNavSpreads: 'Расклады',
    adminNavFeatures: 'Функции',
    adminContentTitle: 'Управление контентом',
    adminContentUnavailable: 'Сервис управления контентом недоступен: нет подключения к базе.',
    adminContentLoading: 'Загрузка карт…',
    adminContentError: 'Не удалось загрузить карты.',
    adminContentEmpty: 'Карты не найдены.',
    adminContentForbidden:
      'Недостаточно прав: редактировать значения могут только владелец и администратор.',
    adminContentBaseMeaning: 'Базовое значение',
    adminContentSearch: 'Поиск карт',
    adminContentCard: 'Карта',
    adminContentOrientation: 'Позиция',
    adminContentLang: 'Язык',
    adminContentOverride: 'Новое значение',
    adminContentSave: 'Сохранить',
    adminContentSaving: 'Сохраняем…',
    adminContentSaved: 'Значение сохранено.',
    adminContentNoMatch: 'Ничего не найдено.',
    adminContentErrEmpty: 'Значение не может быть пустым.',
    adminContentErrTooLong: 'Слишком длинный текст: максимум 1000 символов.',
    adminContentErrInvalid: 'Некорректные данные: проверьте карту, позицию и язык.',
    adminContentErrMalformed: 'Повреждённые данные настроек контента.',
    adminContentErrSave: 'Не удалось сохранить значение.',
    adminContentOverrideError: 'Не удалось загрузить сохранённое значение.',
    adminSpreadsTitle: 'Расклады и подписи цен',
    adminSpreadsUnavailable: 'Сервис управления раскладами недоступен.',
    adminSpreadsLoading: 'Загрузка раскладов…',
    adminSpreadsError: 'Не удалось загрузить расклады.',
    adminSpreadsEmpty: 'Расклады не найдены.',
    adminSpreadsForbidden: 'Недостаточно прав для управления раскладами.',
    adminSpreadsStatusActive: 'Активен',
    adminSpreadsStatusHidden: 'Скрыт',
    adminSpreadsActivate: 'Включить',
    adminSpreadsDeactivate: 'Отключить',
    adminSpreadsActivating: 'Включаем…',
    adminSpreadsDeactivating: 'Отключаем…',
    adminSpreadsLabelSuffix: 'Подпись цены',
    adminSpreadsSaveLabels: 'Сохранить подписи',
    adminSpreadsSaving: 'Сохраняем…',
    adminSpreadsUpdated: 'Видимость расклада обновлена.',
    adminSpreadsLabelsSaved: 'Подписи сохранены.',
    adminSpreadsErrForbidden:
      'Недостаточно прав: менять расклады могут только владелец и администратор.',
    adminSpreadsErrUnknown: 'Неизвестный расклад.',
    adminSpreadsErrInvalid: 'Некорректные данные.',
    adminSpreadsErrEmptyLabel: 'Подпись не может быть пустой (не более 60 символов).',
    adminSpreadsErrLongLabel: 'Подпись слишком длинная (максимум 60 символов).',
    adminSpreadsErrSave: 'Не удалось сохранить изменения.',
    adminTransactionsTitle: 'Транзакции',
    adminTransactionsUnavailable: 'Журнал транзакций недоступен: нет подключения к базе.',
    adminTransactionsLoading: 'Загрузка транзакций…',
    adminTransactionsEmpty: 'Транзакций пока нет.',
    adminTransactionsError: 'Не удалось загрузить транзакции.',
    adminTransactionsErrForbidden: 'Недостаточно прав для просмотра транзакций.',
    adminTransactionsTypeAll: 'Все типы',
    adminTransactionsTypePurchase: 'Покупка',
    adminTransactionsTypeGrant: 'Выдача расклада',
    adminTransactionsTypeStarsIssue: 'Начисление звёзд',
    adminTransactionsTypeStarsAdjust: 'Корректировка звёзд',
    adminTransactionsTypeWeeklyClaim: 'Недельный расклад',
    adminTransactionsFilterType: 'Тип',
    adminTransactionsFilterUser: 'Пользователь',
    adminTransactionsApply: 'Применить',
    adminTransactionsReset: 'Сбросить',
    adminTransactionsPrev: 'Назад',
    adminTransactionsNext: 'Вперёд',
    adminTransactionsPageInfo: 'Страница',
    adminTransactionsTotal: 'Всего',
    adminTransactionsExport: 'Экспорт CSV',
    adminTransactionsColType: 'Тип',
    adminTransactionsColUser: 'Пользователь',
    adminTransactionsColItem: 'Объект',
    adminTransactionsColAmount: 'Сумма',
    adminTransactionsColCurrency: 'Валюта',
    adminTransactionsColCreated: 'Дата',
    adminTogglesTitle: 'Функции сервиса',
    adminTogglesLoading: 'Загрузка настроек функций…',
    adminTogglesUnavailable: 'Настройки функций недоступны: нет подключения к базе.',
    adminTogglesError: 'Не удалось загрузить настройки функций.',
    adminTogglesEmpty: 'Список функций пуст.',
    adminTogglesStarsSpending: 'Трата звёзд',
    adminTogglesStarsSpendingHint: 'Показывать трату звёзд в профиле (в разработке).',
    adminTogglesSubscriptionCharging: 'Списание по подписке',
    adminTogglesSubscriptionChargingHint: 'Списание оплаты подписки (в разработке, демо).',
    adminTogglesConsultant: 'Таро-консультант',
    adminTogglesConsultantHint: 'Вкладка «Таро-консультант» для пользователей.',
    adminTogglesLanguageSwitcher: 'Переключатель языка',
    adminTogglesLanguageSwitcherHint: 'Показывать переключатель языка RU/EN.',
    adminTogglesSave: 'Сохранить',
    adminTogglesSaving: 'Сохраняем…',
    adminTogglesSaved: 'Настройки функций сохранены.',
    adminTogglesForbidden:
      'Недостаточно прав: менять функции могут только владелец и администратор.',
    adminTogglesInvalid: 'Проверьте настройки функций: неизвестная функция или неверное значение.',
    adminTogglesSaveError: 'Не удалось сохранить настройки функций.',
    adminTogglesSwitcherSection: 'Настройки переключателя языка',
    adminTogglesSwitcherMode: 'Режим переключателя языка',
    adminTogglesSwitcherMenu: 'Меню',
    adminTogglesSwitcherToggle: 'Переключатель',
    adminTogglesSwitcherCurrent: 'Текущий режим',
    adminTogglesSwitcherForbidden:
      'Менять режим переключателя могут только владелец и администратор.',
    adminDisplaySection: 'Визуал и анимации',
    adminDisplayHomeLabel: 'Кнопка «Главная»',
    adminDisplayHomeLabelHome: 'Главная',
    adminDisplayHomeLabelBrand: 'Таролог',
    adminDisplayRevealMode: 'Показ карт в раскладе',
    adminDisplayRevealAll: 'Все карты сразу',
    adminDisplayRevealStep: 'По одной карте (кнопка «Следующая карта»)',
    adminDisplayThemeControl: 'Вид переключателя темы',
    adminDisplayThemeIcon: 'Иконка (клик переключает тему)',
    adminDisplayThemeWords: 'Слова',
    adminDisplayThemeSlider: 'Слайдер',
    adminDisplayFavoritesIcon: 'Иконка избранного',
    adminDisplayFavoritesHeart: 'Сердце',
    adminDisplayFavoritesBookmark: 'Закладка',
    adminDisplayForbidden:
      'Менять визуал и анимации могут только владелец и администратор.',
    adminSettings: 'Настройки',
    adminSettingsOpen: 'Открыть настройки',
    adminSettingsClose: 'Закрыть настройки',
    adminSettingsSearch: 'Поиск',
    adminSettingsRestore: 'Сбросить по умолчанию',
    adminSettingsRedirect: 'Режим переадресации',
    adminSettingsRedirectDesc:
      'Выкл: настройки открываются поверх интерфейса. Вкл: открываются отдельной страницей /admin/settings.',
    adminSettingsInterface: 'Вид админки',
    adminSettingsInterfaceDesc: 'Интерфейс 1 — плавающее меню настроек. Интерфейс 2 — отдельные страницы с верхними вкладками.',
    adminInterface1: 'Интерфейс 1',
    adminInterface2: 'Интерфейс 2',
    adminSettingsDensity: 'Плотность',
    adminDensityComfortable: 'Обычная',
    adminDensityCompact: 'Компактная',
    adminDensityFocus: 'Фокус',
    adminSettingsTheme: 'Тема админки',
    adminSettingsThemeDesc: 'Светлая, тёмная или как в системе. Не меняет тему обычного сайта.',
    adminSettingsSyncTheme: 'Одна тема для сайта и админки',
    adminSettingsSyncThemeDesc: 'Когда включено, тема сайта и тема админки меняются вместе.',
    adminSettingsThemeToggle: 'Переключить тему админки',
    adminGroupAccess: 'Доступ',
    adminGroupWorkspace: 'Рабочие разделы',
    adminGroupSystem: 'Система',
    adminSecGeneral: 'Основные',
    adminSecAppearance: 'Внешний вид',
    adminSecAudit: 'Журнал действий',
    adminSecRoles: 'Роли',
    adminSecUsers: 'Пользователи',
    adminSecGrant: 'Выдать расклад',
    adminSecContent: 'Контент',
    adminSecSpreads: 'Расклады',
    adminSecPricing: 'Цены и подписки',
    adminSecFeatures: 'Функции',
    adminSecStars: 'Звёзды',
    adminSecStats: 'Статистика',
    adminSettingsSubscriptions: 'Позиции подписок',
    adminSettingsAddPlan: 'Добавить позицию',
    adminSettingsPlanName: 'Название',
    adminSettingsPlanPrice: 'Цена',
    adminSettingsPlanCurrency: 'Валюта',
    adminSettingsPlanPeriod: 'Период',
    adminSettingsPlanMonthly: 'Месяц',
    adminSettingsPlanYearly: 'Год',
    adminSettingsPlanForever: 'Навсегда',
    adminSettingsPlanSave: 'Сохранить',
    adminSettingsPlansEmpty: 'Пока нет позиций подписок',
    adminSettingsPlanDelete: 'Удалить',
    adminSettingsPlanError: 'Проверьте название и цену',
    adminSettingsSaved: 'Сохранено',
    adminSettingsLoginRedirect: 'Куда перенаправлять после входа',
    adminSettingsLoginRedirectDesc: 'Страница, которая откроется сразу после входа или регистрации. По умолчанию — главная.',
    adminLoginRedirectHome: 'Главная (расклады)',
    adminLoginRedirectProfile: 'Профиль',
    adminLoginRedirectHistory: 'История',
    adminLoginRedirectFavorites: 'Избранное',
    adminLoginRedirectConsultant: 'Консультант',
  },
  en: {
    appTitle: 'Tarolog',
    homeLink: 'Home',
    navAria: 'Site navigation',
    readingNextCard: 'Next card',
    catalogTitle: 'Spread catalog',
    catalogSubtitle: 'Choose a spread — from a quick card of the day to a deep reading of the situation.',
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
    profileDisplayName: 'Display name',
    profileNamePlaceholder: 'Not set',
    profileSaveName: 'Save name',
    profileSaved: 'Profile saved.',
    profileNameTooLong: 'Name is too long (max 80 characters).',
    profileLanguage: 'Language',
    profileTheme: 'Theme',
    profileHistoryLink: 'Reading history',
    profileFavoritesLink: 'Favorites',
    profileEmail: 'Email',
    profileEmailSoon: 'Linking in development',
    authTitle: 'Sign in and registration',
    authSubtitle: 'Keep your readings, favorites and stars balance in one account.',
    authSignIn: 'Sign in',
    authSignUp: 'Create account',
    authEmail: 'Email',
    authUsername: 'Username',
    authUsernameHint: '3–24 characters: Latin letters, digits and _.',
    authPassword: 'Password',
    authPasswordHint: 'At least 6 characters.',
    authSwitchToSignUp: 'No account? Sign up',
    authSwitchToSignIn: 'Already have an account? Sign in',
    authUnavailable:
      'Sign-in is unavailable: Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.',
    authConfirmation: 'Check your email and confirm the account, then sign in.',
    authBlocked: 'Your account has been blocked by an administrator.',
    authSignOut: 'Sign out',
    authSigningIn: 'Signing in…',
    authSigningUp: 'Creating account…',
    authGuestCta: 'Sign in or create an account',
    authSignedInAs: 'You are signed in',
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
    adminNavStars: 'Stars',
    adminNavStats: 'Stats',
    adminStarsTitle: 'Stars',
    adminStarsLoading: 'Loading…',
    adminStarsEmpty: 'No users found.',
    adminStarsLoadError: 'Could not load users.',
    adminStarsNoApi: 'Stars service is unavailable.',
    adminStarsForbidden: 'Not enough permissions: only the owner and admin can change stars.',
    adminStarsUser: 'User',
    adminStarsMode: 'Operation',
    adminStarsModeIssue: 'Issue',
    adminStarsModeAdjust: 'Adjust',
    adminStarsAmount: 'Amount',
    adminStarsReason: 'Reason',
    adminStarsSubmit: 'Apply',
    adminStarsPending: 'Applying…',
    adminStarsBalance: 'Stars:',
    adminStarsSuccess: 'Stars updated. New balance: {balance}.',
    adminStarsChangeError: 'Could not change stars. Try again.',
    adminStarsInvalidAmount: 'Enter a non-zero integer amount (issue must be positive).',
    adminStarsInvalidUser: 'Choose a user.',
    adminStarsInvalidReason: 'Reason is too long: maximum 200 characters.',
    adminStarsInsufficient: 'Cannot reduce balance below zero.',
    adminStarsOwnerProtected: 'Only the owner can change the owner stars balance.',
    validationQuestionTooLong: 'Question is too long: maximum 300 characters.',
    adminPricingTitle: 'Pricing & subscription',
    adminPricingLoading: 'Loading pricing settings…',
    adminPricingUnavailable: 'Pricing settings are unavailable: no database connection.',
    adminPricingError: 'Could not load pricing settings.',
    adminPricingSpreads: 'Spread prices',
    adminPricingPrice: 'Price',
    adminPricingCurrency: 'Currency',
    adminPricingLabel: 'Price label',
    adminPricingNoPriceHint: 'Empty — the price is hidden in the catalog.',
    adminPricingSubscription: 'Subscription model',
    adminPricingSubscriptionPrice: 'Subscription price',
    adminPricingSubscriptionCurrency: 'Subscription currency',
    adminPricingPeriod: 'Period',
    adminPricingPeriodMonth: 'Month',
    adminPricingPeriodYear: 'Year',
    adminPricingSave: 'Save',
    adminPricingSaving: 'Saving…',
    adminPricingSaved: 'Settings saved.',
    adminPricingInvalid: 'Check the prices: amount from 0 to 1,000,000 with at most 2 decimal places, and a valid currency and period.',
    adminPricingForbidden: 'Not enough permissions: only the owner and admin can save.',
    adminPricingSaveError: 'Could not save settings.',
    adminPricingDemoNote: 'Subscription charging is disabled in v1 (demo mode, data only).',
    adminStatsTitle: 'Statistics',
    adminStatsPeriod: 'Period',
    adminStatsPeriod7d: '7 days',
    adminStatsPeriod30d: '30 days',
    adminStatsPeriodAll: 'All time',
    adminStatsDemo: 'Demo data: totals are not real payments.',
    adminStatsDemoTag: 'demo',
    adminStatsRevenue: 'Revenue (demo)',
    adminStatsActiveUsers: 'Active users',
    adminStatsDraws: 'Draws',
    adminStatsPopular: 'Popular spreads',
    adminStatsEmptyPopular: 'No data for the selected period.',
    adminStatsLoading: 'Loading…',
    adminStatsError: 'Could not load stats.',
    adminStatsInvalidPeriod: 'Invalid period.',
    adminStatsUnavailable: 'Stats unavailable: no data connection.',
    adminStatsForbiddenHint: 'Stats are available to owner, admin and moderator roles.',
    adminStatsAsOf: 'As of',
    adminStatsExport: 'Export CSV',
    adminStatsCsvFrom: 'From',
    adminStatsCsvTo: 'To',
    adminStatsCsvSpread: 'Spread',
    adminStatsCsvCount: 'Count',
    adminUsersTitle: 'Users',
    adminUsersSearchLabel: 'Search by name or email',
    adminUsersSearchPlaceholder: 'Name or email',
    adminUsersLoading: 'Loading…',
    adminUsersEmpty: 'No users found.',
    adminUsersError: 'Could not load users.',
    adminUsersNoApi: 'User management service is not connected.',
    adminUsersActionError: 'Could not change the user status.',
    adminUsersBlocked: 'Blocked',
    adminUsersActive: 'Active',
    adminUsersBlock: 'Block',
    adminUsersUnblock: 'Unblock',
    adminUsersRoleOwner: 'Owner',
    adminUsersRoleAdmin: 'Admin',
    adminUsersRoleModerator: 'Moderator',
    adminUsersRoleSupport: 'Support',
    adminUsersRoleUser: 'User',
    uxRetry: 'Retry',
    uxBackCatalog: 'Back to catalog',
    uxCatalogEmptyAction: 'Open the Consultant',
    uxLedgerEmptyHint: 'Stars will appear here once issued.',
    uxReadingUnavailable: 'This spread is no longer available — the reading could not be restored.',
    uxNetworkError: 'Could not connect. Check your connection and try again.',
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
    adminRolesTitle: 'Role management',
    adminRolesSearchLabel: 'Search users',
    adminRolesSearchPlaceholder: 'Name or email',
    adminRolesRoleLabel: 'Role',
    adminRolesEmpty: 'No users yet.',
    adminRolesNoMatch: 'No users match your search.',
    adminRolesLoading: 'Loading…',
    adminRolesLoadError: 'Could not load users.',
    adminRolesUnavailable: 'Role service is unavailable.',
    adminRolesForbidden: 'You do not have permission to manage roles.',
    adminRolesOwnerHint: 'The owner cannot be changed or demoted.',
    adminRolesSaved: 'Role saved.',
    adminRolesError: 'Could not save the role.',
    adminRolesMakeAdmin: 'Make admin',
    adminRolesMakeModerator: 'Make moderator',
    adminRolesMakeSupport: 'Make support',
    adminRolesRevoke: 'Revoke role',
    adminRolesRoleOwner: 'Owner',
    adminRolesRoleAdmin: 'Admin',
    adminRolesRoleModerator: 'Moderator',
    adminRolesRoleSupport: 'Support',
    adminRolesRoleUser: 'User',
    adminRolesErrForbidden: 'Permission denied.',
    adminRolesErrOwnerProtected: 'The owner cannot be changed.',
    adminRolesErrCannotModifyAdmin: 'Admins cannot modify other admins.',
    adminRolesErrSelf: 'You cannot change your own role.',
    adminRolesErrInvalidRole: 'Invalid role.',
    adminRolesErrUserNotFound: 'User not found.',
    adminNavSpreads: 'Spreads',
    adminNavFeatures: 'Features',
    adminContentTitle: 'Content management',
    adminContentUnavailable: 'Content management service is unavailable: no database connection.',
    adminContentLoading: 'Loading cards…',
    adminContentError: 'Could not load cards.',
    adminContentEmpty: 'No cards found.',
    adminContentForbidden: 'Not enough permissions: only the owner and admin can edit meanings.',
    adminContentBaseMeaning: 'Base meaning',
    adminContentSearch: 'Search cards',
    adminContentCard: 'Card',
    adminContentOrientation: 'Orientation',
    adminContentLang: 'Language',
    adminContentOverride: 'Override meaning',
    adminContentSave: 'Save',
    adminContentSaving: 'Saving…',
    adminContentSaved: 'Meaning saved.',
    adminContentNoMatch: 'Nothing found.',
    adminContentErrEmpty: 'Meaning cannot be empty.',
    adminContentErrTooLong: 'Text is too long: maximum 1000 characters.',
    adminContentErrInvalid: 'Invalid data: check the card, orientation and language.',
    adminContentErrMalformed: 'Stored content settings are corrupted.',
    adminContentErrSave: 'Could not save the meaning.',
    adminContentOverrideError: 'Could not load the saved meaning.',
    adminSpreadsTitle: 'Spreads & price labels',
    adminSpreadsUnavailable: 'Spread management service is unavailable.',
    adminSpreadsLoading: 'Loading spreads…',
    adminSpreadsError: 'Could not load spreads.',
    adminSpreadsEmpty: 'No spreads found.',
    adminSpreadsForbidden: 'Not enough permissions to manage spreads.',
    adminSpreadsStatusActive: 'Active',
    adminSpreadsStatusHidden: 'Hidden',
    adminSpreadsActivate: 'Activate',
    adminSpreadsDeactivate: 'Deactivate',
    adminSpreadsActivating: 'Activating…',
    adminSpreadsDeactivating: 'Deactivating…',
    adminSpreadsLabelSuffix: 'Price label',
    adminSpreadsSaveLabels: 'Save labels',
    adminSpreadsSaving: 'Saving…',
    adminSpreadsUpdated: 'Spread visibility updated.',
    adminSpreadsLabelsSaved: 'Labels saved.',
    adminSpreadsErrForbidden: 'Not enough permissions: only the owner and admin can change spreads.',
    adminSpreadsErrUnknown: 'Unknown spread.',
    adminSpreadsErrInvalid: 'Invalid data.',
    adminSpreadsErrEmptyLabel: 'Label cannot be empty (maximum 60 characters).',
    adminSpreadsErrLongLabel: 'Label is too long (maximum 60 characters).',
    adminSpreadsErrSave: 'Could not save changes.',
    adminTransactionsTitle: 'Transactions',
    adminTransactionsUnavailable: 'Transaction log is unavailable: no database connection.',
    adminTransactionsLoading: 'Loading transactions…',
    adminTransactionsEmpty: 'No transactions yet.',
    adminTransactionsError: 'Could not load transactions.',
    adminTransactionsErrForbidden: 'Not enough permissions to view transactions.',
    adminTransactionsTypeAll: 'All types',
    adminTransactionsTypePurchase: 'Purchase',
    adminTransactionsTypeGrant: 'Spread grant',
    adminTransactionsTypeStarsIssue: 'Stars issue',
    adminTransactionsTypeStarsAdjust: 'Stars adjust',
    adminTransactionsTypeWeeklyClaim: 'Weekly spread',
    adminTransactionsFilterType: 'Type',
    adminTransactionsFilterUser: 'User',
    adminTransactionsApply: 'Apply',
    adminTransactionsReset: 'Reset',
    adminTransactionsPrev: 'Previous',
    adminTransactionsNext: 'Next',
    adminTransactionsPageInfo: 'Page',
    adminTransactionsTotal: 'Total',
    adminTransactionsExport: 'Export CSV',
    adminTransactionsColType: 'Type',
    adminTransactionsColUser: 'User',
    adminTransactionsColItem: 'Item',
    adminTransactionsColAmount: 'Amount',
    adminTransactionsColCurrency: 'Currency',
    adminTransactionsColCreated: 'Created',
    adminTogglesTitle: 'Feature toggles',
    adminTogglesLoading: 'Loading feature settings…',
    adminTogglesUnavailable: 'Feature settings are unavailable: no database connection.',
    adminTogglesError: 'Could not load feature settings.',
    adminTogglesEmpty: 'No features configured.',
    adminTogglesStarsSpending: 'Stars spending',
    adminTogglesStarsSpendingHint: 'Show stars spending in the profile (in development).',
    adminTogglesSubscriptionCharging: 'Subscription charging',
    adminTogglesSubscriptionChargingHint: 'Subscription payment charging (in development, demo).',
    adminTogglesConsultant: 'Tarot Consultant',
    adminTogglesConsultantHint: 'The Tarot Consultant tab for users.',
    adminTogglesLanguageSwitcher: 'Language switcher',
    adminTogglesLanguageSwitcherHint: 'Show the RU/EN language switcher.',
    adminTogglesSave: 'Save',
    adminTogglesSaving: 'Saving…',
    adminTogglesSaved: 'Feature settings saved.',
    adminTogglesForbidden: 'Not enough permissions: only the owner and admin can change features.',
    adminTogglesInvalid: 'Check the feature settings: unknown feature or invalid value.',
    adminTogglesSaveError: 'Could not save feature settings.',
    adminTogglesSwitcherSection: 'Language switcher settings',
    adminTogglesSwitcherMode: 'Language switcher mode',
    adminTogglesSwitcherMenu: 'Menu',
    adminTogglesSwitcherToggle: 'Toggle',
    adminTogglesSwitcherCurrent: 'Current mode',
    adminTogglesSwitcherForbidden: 'Only the owner and admin can change the switcher mode.',
    adminDisplaySection: 'Visuals and animations',
    adminDisplayHomeLabel: 'Home button label',
    adminDisplayHomeLabelHome: 'Home',
    adminDisplayHomeLabelBrand: 'Tarolog',
    adminDisplayRevealMode: 'Spread card reveal',
    adminDisplayRevealAll: 'All cards at once',
    adminDisplayRevealStep: 'One card at a time ("Next card" button)',
    adminDisplayThemeControl: 'Theme control style',
    adminDisplayThemeIcon: 'Icon (click toggles the theme)',
    adminDisplayThemeWords: 'Words',
    adminDisplayThemeSlider: 'Slider',
    adminDisplayFavoritesIcon: 'Favorites icon',
    adminDisplayFavoritesHeart: 'Heart',
    adminDisplayFavoritesBookmark: 'Bookmark',
    adminDisplayForbidden: 'Only the owner and admin can change visuals and animations.',
    adminSettings: 'Settings',
    adminSettingsOpen: 'Open settings',
    adminSettingsClose: 'Close settings',
    adminSettingsSearch: 'Search',
    adminSettingsRestore: 'Restore defaults',
    adminSettingsRedirect: 'Redirect mode',
    adminSettingsRedirectDesc:
      'Off: settings open over the interface. On: settings open on the separate /admin/settings page.',
    adminSettingsInterface: 'Admin interface',
    adminSettingsInterfaceDesc: 'Interface 1 — floating settings menu. Interface 2 — separate pages with top tabs.',
    adminInterface1: 'Interface 1',
    adminInterface2: 'Interface 2',
    adminSettingsDensity: 'Density',
    adminDensityComfortable: 'Comfortable',
    adminDensityCompact: 'Compact',
    adminDensityFocus: 'Focus',
    adminSettingsTheme: 'Admin theme',
    adminSettingsThemeDesc: 'Light, dark or system. Does not change the regular site theme.',
    adminSettingsSyncTheme: 'One theme for site and admin',
    adminSettingsSyncThemeDesc: 'When on, the site theme and the admin theme change together.',
    adminSettingsThemeToggle: 'Toggle admin theme',
    adminGroupAccess: 'Access',
    adminGroupWorkspace: 'Workspace',
    adminGroupSystem: 'System',
    adminSecGeneral: 'General',
    adminSecAppearance: 'Appearance',
    adminSecAudit: 'Activity / Audit',
    adminSecRoles: 'Roles',
    adminSecUsers: 'Users',
    adminSecGrant: 'Grant a spread',
    adminSecContent: 'Content',
    adminSecSpreads: 'Spreads',
    adminSecPricing: 'Pricing & subscriptions',
    adminSecFeatures: 'Features',
    adminSecStars: 'Stars',
    adminSecStats: 'Stats',
    adminSettingsSubscriptions: 'Subscription plans',
    adminSettingsAddPlan: 'Add plan',
    adminSettingsPlanName: 'Name',
    adminSettingsPlanPrice: 'Price',
    adminSettingsPlanCurrency: 'Currency',
    adminSettingsPlanPeriod: 'Period',
    adminSettingsPlanMonthly: 'Month',
    adminSettingsPlanYearly: 'Year',
    adminSettingsPlanForever: 'Forever',
    adminSettingsPlanSave: 'Save',
    adminSettingsPlansEmpty: 'No subscription plans yet',
    adminSettingsPlanDelete: 'Delete',
    adminSettingsPlanError: 'Check the name and price',
    adminSettingsSaved: 'Saved',
    adminSettingsLoginRedirect: 'Redirect after sign-in',
    adminSettingsLoginRedirectDesc: 'The page opened right after sign-in or sign-up. Default: Home.',
    adminLoginRedirectHome: 'Home (spreads)',
    adminLoginRedirectProfile: 'Profile',
    adminLoginRedirectHistory: 'History',
    adminLoginRedirectFavorites: 'Favorites',
    adminLoginRedirectConsultant: 'Consultant',
  },
}

/**
 * Resolve a catalog for `lang` with the default language (RU) as the fallback:
 * a missing or blank translation is never shown as an empty string (FR-19 edge).
 */
export function resolveStrings(
  lang: Lang,
  source: Partial<Record<Lang, Partial<Strings>>> = catalogs,
): Strings {
  const fallback = (source[DEFAULT_LANG] ?? {}) as Partial<Strings>
  const preferred = (source[lang] ?? {}) as Partial<Strings>
  const result = { ...fallback } as Strings
  for (const key of Object.keys(fallback) as (keyof Strings)[]) {
    const value = preferred[key]
    if (typeof value === 'string' && value.trim() !== '') result[key] = value
  }
  return result
}

export const strings: Record<Lang, Strings> = {
  ru: resolveStrings('ru', catalogs),
  en: resolveStrings('en', catalogs),
}
