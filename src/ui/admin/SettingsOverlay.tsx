import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import type { AdminApis } from './adminApis'
import {
  getAdminPrefs,
  restoreDefaultAdminPrefs,
  setAdminDensity,
  setAdminInterface,
  setAdminRedirectMode,
  setAdminSyncTheme,
  subscribeAdminPrefs,
  type AdminDensity,
  type AdminPrefs,
} from './adminPrefs'
import {
  getFavoritesIconMode,
  getHomeLabelMode,
  getReadingRevealMode,
  getThemeControlMode,
  setFavoritesIconMode,
  setHomeLabelMode,
  setReadingRevealMode,
  setThemeControlMode,
} from '../displayPrefs'
import type { ThemeMode } from '../../theme/theme'
import RolesPage from '../../pages/admin/RolesPage'
import UsersPage from '../../pages/admin/UsersPage'
import GrantPage from '../../pages/admin/GrantPage'
import PricingPage from '../../pages/admin/PricingPage'
import StatsPage from '../../pages/admin/StatsPage'
import ContentPage from '../../pages/admin/ContentPage'
import SpreadsAdminPage from '../../pages/admin/SpreadsAdminPage'
import TogglesPage from '../../pages/admin/TogglesPage'
import TransactionsPage from '../../pages/admin/TransactionsPage'
import StarsPage from '../../pages/admin/StarsPage'
import SubscriptionPlansEditor from './SubscriptionPlansEditor'
import type { UsersAdminApi } from '../../api/admin/usersAdmin'
import type { TransactionsAdminApi } from '../../api/admin/transactionsAdmin'
import {
  LOGIN_REDIRECT_TARGETS,
  type LoginRedirectApi,
  type LoginRedirectTarget,
} from '../../api/admin/loginRedirect'

export type SettingsSectionId =
  | 'general'
  | 'appearance'
  | 'audit'
  | 'roles'
  | 'users'
  | 'grant'
  | 'content'
  | 'spreads'
  | 'pricing'
  | 'features'
  | 'stars'
  | 'stats'

interface SectionMeta {
  id: SettingsSectionId
  label: (t: (typeof strings)['ru']) => string
}

interface SectionGroup {
  key: string
  title?: (t: (typeof strings)['ru']) => string
  items: SectionMeta[]
}

const GROUPS: SectionGroup[] = [
  {
    key: 'top',
    items: [
      { id: 'general', label: (t) => t.adminSecGeneral },
      { id: 'appearance', label: (t) => t.adminSecAppearance },
      { id: 'audit', label: (t) => t.adminSecAudit },
    ],
  },
  {
    key: 'access',
    title: (t) => t.adminGroupAccess,
    items: [
      { id: 'roles', label: (t) => t.adminSecRoles },
      { id: 'users', label: (t) => t.adminSecUsers },
      { id: 'grant', label: (t) => t.adminSecGrant },
    ],
  },
  {
    key: 'workspace',
    title: (t) => t.adminGroupWorkspace,
    items: [
      { id: 'content', label: (t) => t.adminSecContent },
      { id: 'spreads', label: (t) => t.adminSecSpreads },
      { id: 'pricing', label: (t) => t.adminSecPricing },
      { id: 'features', label: (t) => t.adminSecFeatures },
    ],
  },
  {
    key: 'system',
    title: (t) => t.adminGroupSystem,
    items: [
      { id: 'stars', label: (t) => t.adminSecStars },
      { id: 'stats', label: (t) => t.adminSecStats },
    ],
  },
]

const ICONS: Record<SettingsSectionId, ReactNode> = {
  general: <path d="M4 7h16M4 12h16M4 17h10" />,
  appearance: <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10L5.6 18.4" />,
  audit: <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />,
  roles: <path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z" />,
  users: <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.5-5 5-5s5 2 5 5m3 0c0-2.5 1.5-4.5 4-5" />,
  grant: <path d="M12 5v14M5 12h14" />,
  content: <path d="M4 5h16v14H4zM8 9h8M8 13h6" />,
  spreads: <path d="M6 4h9l3 3v13H6zM9 12h6M9 16h4" />,
  pricing: <path d="M4 7h16v10H4zM8 12h8" />,
  features: <path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  stars: <path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.8z" />,
  stats: <path d="M5 20V10m6 10V4m6 16v-7" />,
}

function SectionIcon({ id }: { id: SettingsSectionId }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[id]}
    </svg>
  )
}

function row(title: string, description: string | undefined, control: ReactNode, testId: string) {
  return (
    <div className="adm-row" key={testId} data-testid={testId}>
      <div className="adm-row-text">
        <div className="adm-row-title">{title}</div>
        {description ? <div className="adm-row-desc">{description}</div> : null}
      </div>
      <div className="adm-row-control">{control}</div>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label,
  testId,
  disabled,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  testId: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      disabled={disabled}
      className={`adm-toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="adm-toggle-knob" />
    </button>
  )
}

function DisplaySelect({
  label,
  testId,
  value,
  onChange,
  options,
}: {
  label: string
  testId: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <select
      className="adm-select"
      aria-label={label}
      data-testid={testId}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function TransactionsPane({
  api,
  usersAdmin,
  currentRole,
}: {
  api?: TransactionsAdminApi
  usersAdmin?: UsersAdminApi
  currentRole: Role | null
}) {
  const [labels, setLabels] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!usersAdmin) return
    let alive = true
    usersAdmin
      .listUsers()
      .then(
        (result) => {
          if (!alive) return
          const map: Record<string, string> = {}
          for (const user of result.rows) {
            const match = /^([^@]+)@tarolog\.local$/i.exec(user.email)
            map[user.id] = match ? match[1] : user.displayName || user.email
          }
          setLabels(map)
        },
        () => {},
      )
    return () => {
      alive = false
    }
  }, [usersAdmin])
  return (
    <TransactionsPage
      api={api}
      currentRole={currentRole}
      resolveActor={(userId) => (userId ? labels[userId] : undefined)}
    />
  )
}

function redirectLabel(target: LoginRedirectTarget, t: (typeof strings)['ru']): string {
  switch (target) {
    case 'profile':
      return t.adminLoginRedirectProfile
    case 'history':
      return t.adminLoginRedirectHistory
    case 'favorites':
      return t.adminLoginRedirectFavorites
    case 'consultant':
      return t.adminLoginRedirectConsultant
    default:
      return t.adminLoginRedirectHome
  }
}

function LoginRedirectRow({
  api,
  currentRole,
}: {
  api?: LoginRedirectApi
  currentRole: Role | null
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [target, setTarget] = useState<LoginRedirectTarget>('home')
  const [status, setStatus] = useState('')
  const canSave = currentRole === 'owner' || currentRole === 'admin'

  useEffect(() => {
    if (!api) return
    let alive = true
    api.get().then(
      (result) => {
        if (alive) setTarget(result.target)
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [api])

  const change = (value: string) => {
    const next = (LOGIN_REDIRECT_TARGETS as readonly string[]).includes(value)
      ? (value as LoginRedirectTarget)
      : 'home'
    setTarget(next)
    setStatus('')
    if (!api || !canSave) return
    api.save(next, currentRole).then(
      (result) => setStatus(result.ok ? t.adminSettingsSaved : t.adminSettingsPlanError),
      () => setStatus(t.adminSettingsPlanError),
    )
  }

  return row(
    t.adminSettingsLoginRedirect,
    t.adminSettingsLoginRedirectDesc,
    <div className="adm-row-inline">
      <DisplaySelect
        label={t.adminSettingsLoginRedirect}
        testId="settings-login-redirect"
        value={target}
        onChange={change}
        options={LOGIN_REDIRECT_TARGETS.map((value) => ({
          value,
          label: redirectLabel(value, t),
        }))}
      />
      {status ? <span data-testid="settings-login-redirect-status">{status}</span> : null}
    </div>,
    'row-login-redirect',
  )
}

export interface SettingsOverlayProps {
  variant?: 'overlay' | 'page'
  role: Role | null
  apis?: AdminApis
  currentUserId?: string
  adminTheme: ThemeMode
  onAdminThemeChange: (mode: ThemeMode) => void
  onThemeToggle: () => void
  onClose?: () => void
  initialSection?: SettingsSectionId
  onSectionChange?: (section: SettingsSectionId) => void
}

export default function SettingsOverlay({
  variant = 'overlay',
  role,
  apis,
  currentUserId = '',
  adminTheme,
  onAdminThemeChange,
  onThemeToggle,
  onClose,
  initialSection = 'general',
  onSectionChange,
}: SettingsOverlayProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const [section, setSection] = useState<SettingsSectionId>(initialSection)
  const [query, setQuery] = useState('')
  const [prefs, setPrefs] = useState<AdminPrefs>(() => getAdminPrefs())
  const [displayTick, setDisplayTick] = useState(0)

  useEffect(() => subscribeAdminPrefs(() => setPrefs(getAdminPrefs())), [])

  const pickSection = (id: SettingsSectionId) => {
    setSection(id)
    onSectionChange?.(id)
  }

  const activeLabel = useMemo(() => {
    for (const group of GROUPS) {
      const found = group.items.find((item) => item.id === section)
      if (found) return found.label(t)
    }
    return t.adminSecGeneral
  }, [section, t])

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return GROUPS
    return GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.label(t).toLowerCase().includes(q)),
    })).filter((group) => group.items.length > 0)
  }, [query, t])

  const restoreDefaults = () => {
    restoreDefaultAdminPrefs()
    setHomeLabelMode('home')
    setReadingRevealMode('all')
    setThemeControlMode('icon')
    setFavoritesIconMode('heart')
    setDisplayTick((n) => n + 1)
  }

  const renderGeneral = () => {
    const homeMode = getHomeLabelMode()
    const revealMode = getReadingRevealMode()
    const themeControl = getThemeControlMode()
    const favoritesIcon = getFavoritesIconMode()
    void displayTick
    return (
      <>
        {row(
          t.adminDisplayHomeLabel,
          undefined,
          <DisplaySelect
            label={t.adminDisplayHomeLabel}
            testId="settings-home-label"
            value={homeMode}
            onChange={(v) => setHomeLabelMode(v === 'brand' ? 'brand' : 'home')}
            options={[
              { value: 'home', label: t.adminDisplayHomeLabelHome },
              { value: 'brand', label: t.adminDisplayHomeLabelBrand },
            ]}
          />,
          'row-home-label',
        )}
        {row(
          t.adminDisplayRevealMode,
          undefined,
          <DisplaySelect
            label={t.adminDisplayRevealMode}
            testId="settings-reveal-mode"
            value={revealMode}
            onChange={(v) => setReadingRevealMode(v === 'step' ? 'step' : 'all')}
            options={[
              { value: 'all', label: t.adminDisplayRevealAll },
              { value: 'step', label: t.adminDisplayRevealStep },
            ]}
          />,
          'row-reveal-mode',
        )}
        {row(
          t.adminDisplayThemeControl,
          undefined,
          <DisplaySelect
            label={t.adminDisplayThemeControl}
            testId="settings-theme-control"
            value={themeControl}
            onChange={(v) =>
              setThemeControlMode(v === 'words' || v === 'slider' ? v : 'icon')
            }
            options={[
              { value: 'icon', label: t.adminDisplayThemeIcon },
              { value: 'words', label: t.adminDisplayThemeWords },
              { value: 'slider', label: t.adminDisplayThemeSlider },
            ]}
          />,
          'row-theme-control',
        )}
        {row(
          t.adminDisplayFavoritesIcon,
          undefined,
          <DisplaySelect
            label={t.adminDisplayFavoritesIcon}
            testId="settings-favorites-icon"
            value={favoritesIcon}
            onChange={(v) => setFavoritesIconMode(v === 'bookmark' ? 'bookmark' : 'heart')}
            options={[
              { value: 'heart', label: t.adminDisplayFavoritesHeart },
              { value: 'bookmark', label: t.adminDisplayFavoritesBookmark },
            ]}
          />,
          'row-favorites-icon',
        )}
        {row(
          t.adminSettingsRedirect,
          t.adminSettingsRedirectDesc,
          <Toggle
            checked={prefs.redirectMode}
            onChange={(v) => setAdminRedirectMode(v)}
            label={t.adminSettingsRedirect}
            testId="settings-redirect-mode"
          />,
          'row-redirect-mode',
        )}
        <LoginRedirectRow api={apis?.loginRedirectAdmin} currentRole={role} />
      </>
    )
  }

  const renderAppearance = () => (
    <>
      {row(
        t.adminSettingsInterface,
        t.adminSettingsInterfaceDesc,
        <DisplaySelect
          label={t.adminSettingsInterface}
          testId="settings-interface"
          value={prefs.interfaceVersion}
          onChange={(v) => setAdminInterface(v === 'v2' ? 'v2' : 'v1')}
          options={[
            { value: 'v1', label: t.adminInterface1 },
            { value: 'v2', label: t.adminInterface2 },
          ]}
        />,
        'row-interface',
      )}
      {row(
        t.adminSettingsDensity,
        undefined,
        <DisplaySelect
          label={t.adminSettingsDensity}
          testId="settings-density"
          value={prefs.density}
          onChange={(v) =>
            setAdminDensity(
              v === 'compact' || v === 'focus' ? (v as AdminDensity) : 'comfortable',
            )
          }
          options={[
            { value: 'comfortable', label: t.adminDensityComfortable },
            { value: 'compact', label: t.adminDensityCompact },
            { value: 'focus', label: t.adminDensityFocus },
          ]}
        />,
        'row-density',
      )}
      {row(
        t.adminSettingsTheme,
        t.adminSettingsThemeDesc,
        <div className="adm-row-inline">
          <DisplaySelect
            label={t.adminSettingsTheme}
            testId="settings-admin-theme"
            value={prefs.syncTheme ? 'sync' : adminTheme}
            onChange={(v) => {
              if (v !== 'sync') onAdminThemeChange(v === 'light' ? 'light' : 'dark')
            }}
            options={[
              { value: 'dark', label: t.themeDark },
              { value: 'light', label: t.themeLight },
              ...(prefs.syncTheme ? [{ value: 'sync', label: t.adminSettingsSyncTheme }] : []),
            ]}
          />
          <button
            type="button"
            className="adm-btn"
            data-testid="settings-theme-toggle"
            onClick={onThemeToggle}
          >
            {t.adminSettingsThemeToggle}
          </button>
        </div>,
        'row-admin-theme',
      )}
      {row(
        t.adminSettingsSyncTheme,
        t.adminSettingsSyncThemeDesc,
        <Toggle
          checked={prefs.syncTheme}
          onChange={(v) => setAdminSyncTheme(v)}
          label={t.adminSettingsSyncTheme}
          testId="settings-sync-theme"
        />,
        'row-sync-theme',
      )}
    </>
  )

  const renderPane = () => {
    switch (section) {
      case 'general':
        return renderGeneral()
      case 'appearance':
        return renderAppearance()
      case 'audit':
        return (
          <TransactionsPane
            api={apis?.transactionsAdmin}
            usersAdmin={apis?.usersAdmin}
            currentRole={role}
          />
        )
      case 'roles':
        return (
          <RolesPage
            api={apis?.rolesAdmin}
            currentRole={role}
            currentUserId={currentUserId}
          />
        )
      case 'users':
        return <UsersPage api={apis?.usersAdmin} currentRole={role} />
      case 'grant':
        return (
          <GrantPage
            api={apis?.grantsAdmin}
            currentRole={role}
            staffId={currentUserId}
          />
        )
      case 'content':
        return <ContentPage api={apis?.contentAdmin} currentRole={role} />
      case 'spreads':
        return <SpreadsAdminPage api={apis?.spreadsAdmin} currentRole={role} />
      case 'pricing':
        return (
          <>
            <PricingPage api={apis?.pricingAdmin} currentRole={role} />
            <SubscriptionPlansEditor
              api={apis?.subscriptionPlansAdmin}
              currentRole={role}
            />
          </>
        )
      case 'features':
        return <TogglesPage api={apis?.togglesAdmin} currentRole={role} />
      case 'stars':
        return <StarsPage api={apis?.starsAdmin} currentRole={role} />
      case 'stats':
        return <StatsPage api={apis?.statsAdmin} currentRole={role} />
      default:
        return null
    }
  }

  const panel = (
    <div
      className={`adm-settings${variant === 'page' ? ' is-page' : ''}`}
      data-testid={variant === 'page' ? 'admin-settings-page' : 'admin-settings-overlay'}
      role={variant === 'page' ? 'region' : 'dialog'}
      aria-modal={variant === 'page' ? undefined : true}
      aria-label={t.adminSettings}
      onClick={(e) => e.stopPropagation()}
    >
      <aside className="adm-settings-side">
        <div className="adm-search">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            data-testid="settings-search"
            aria-label={t.adminSettingsSearch}
            placeholder={t.adminSettingsSearch}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <nav className="adm-settings-nav" data-testid="settings-nav">
          {filteredGroups.map((group) => (
            <div key={group.key} className="adm-nav-group">
              {group.title ? <div className="adm-nav-group-title">{group.title(t)}</div> : null}
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`adm-nav-item${section === item.id ? ' is-active' : ''}`}
                  data-testid={`settings-nav-${item.id}`}
                  aria-current={section === item.id ? 'page' : undefined}
                  onClick={() => pickSection(item.id)}
                >
                  <SectionIcon id={item.id} />
                  <span>{item.label(t)}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="adm-settings-main">
        <header className="adm-settings-crumbs" data-testid="settings-breadcrumbs">
          <span>{t.adminSettings}</span>
          <span className="adm-crumb-sep">/</span>
          <strong>{activeLabel}</strong>
        </header>
        <div className="adm-settings-content" data-testid="settings-content">
          {renderPane()}
        </div>
        <footer className="adm-settings-footer">
          <button
            type="button"
            className="adm-btn"
            data-testid="settings-restore"
            onClick={restoreDefaults}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5" />
            </svg>
            <span>{t.adminSettingsRestore}</span>
          </button>
          <button
            type="button"
            className="adm-icon-btn"
            data-testid="settings-close"
            aria-label={t.adminSettingsClose}
            onClick={onClose}
          >
            ×
          </button>
        </footer>
      </main>
    </div>
  )

  if (variant === 'page') return <div className="adm-settings-page-wrap">{panel}</div>

  return (
    <div className="adm-settings-backdrop" data-testid="settings-backdrop" onClick={onClose}>
      {panel}
    </div>
  )
}
