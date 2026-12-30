import { useEffect, useMemo, useState } from 'react'
import App from './App'
import type { AuthStatus } from './api/auth'
import type { Role } from './api/roles'
import {
  createAdminApis,
  createCatalogSourceFromSettings,
  createUserRuntime,
  defaultPublicSettings,
  loadPublicSettings,
  type PublicRuntime,
  type PublicSettings,
} from './api/runtime'
import { loginRedirectPath } from './api/admin/loginRedirect'

export interface LiveAppProps {
  /** Runtime built once at startup; null means the app runs without Supabase. */
  runtime?: PublicRuntime | null
}

/** Shell that binds the live Supabase runtime and forwards it to the app screens. */
export default function LiveApp({ runtime = null }: LiveAppProps = {}) {
  const [status, setStatus] = useState<AuthStatus>(() => runtime?.auth.getStatus() ?? 'signedOut')
  const [userId, setUserId] = useState<string | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [settings, setSettings] = useState<PublicSettings>(defaultPublicSettings)

  useEffect(() => {
    if (!runtime) return
    setStatus(runtime.auth.getStatus())
    const unsubscribe = runtime.auth.subscribe(setStatus)
    if (runtime.auth.getStatus() === 'unknown') void runtime.auth.restore()
    return unsubscribe
  }, [runtime])

  useEffect(() => {
    if (!runtime) return
    let alive = true
    loadPublicSettings(runtime.client).then(
      (next) => {
        if (alive) setSettings(next)
      },
      () => {
        if (alive) setSettings(defaultPublicSettings)
      },
    )
    return () => {
      alive = false
    }
  }, [runtime])

  useEffect(() => {
    if (!runtime || status !== 'signedIn') {
      setUserId(null)
      return
    }
    let alive = true
    setUserId(null)
    runtime.client.auth.getSession().then(
      (result) => {
        if (alive) setUserId(result.data.session?.user?.id ?? null)
      },
      () => {
        if (alive) setUserId(null)
      },
    )
    return () => {
      alive = false
    }
  }, [runtime, status])

  useEffect(() => {
    if (!runtime || status !== 'signedIn') {
      setRole(null)
      return
    }
    let alive = true
    runtime.roles.getRole().then(
      (result) => {
        if (alive) setRole(result.role ?? null)
      },
      () => {
        if (alive) setRole(null)
      },
    )
    return () => {
      alive = false
    }
  }, [runtime, status])

  const user = useMemo(
    () =>
      runtime && userId
        ? createUserRuntime(runtime.client, userId, settings.weeklyConfig)
        : undefined,
    [runtime, userId, settings.weeklyConfig],
  )
  const adminApis = useMemo(
    () => (runtime ? createAdminApis(runtime.client, role, userId) : undefined),
    [runtime, role, userId],
  )
  const source = useMemo(() => createCatalogSourceFromSettings(settings), [settings])

  if (!runtime) return <App signedIn={false} />

  return (
    <App
      auth={runtime.auth}
      signedIn={status === 'signedIn'}
      source={source}
      history={user?.history}
      favorites={user?.favorites}
      stars={user?.stars}
      purchase={user?.purchase}
      weekly={user?.weekly}
      profile={runtime.profile}
      language={runtime.language}
      theme={runtime.theme}
      roles={runtime.roles}
      features={settings.features}
      loginRedirect={loginRedirectPath(settings.loginRedirect)}
      overrides={settings.overrides}
      inactiveSpreads={settings.inactiveSpreads}
      adminApis={adminApis}
      currentUserId={userId ?? undefined}
    />
  )
}
