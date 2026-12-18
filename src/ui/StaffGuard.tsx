import { useEffect, useState, type ReactNode } from 'react'
import { strings } from '../i18n/strings'
import { useLang } from '../i18n/lang'
import { guestRoleApi, isStaff, type RoleApi } from '../api/roles'
import { Forbidden } from './Forbidden'

interface StaffGuardProps {
  roles?: RoleApi
  children: ReactNode
}

/**
 * Client-side RBAC gate for admin routes: staff (owner/admin/moderator/support)
 * pass, everyone else gets 403. Fails closed; server-side RLS is the real shield.
 */
export function StaffGuard({ roles, children }: StaffGuardProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const [state, setState] = useState<'loading' | 'allow' | 'deny'>('loading')

  useEffect(() => {
    let alive = true
    const api = roles ?? guestRoleApi
    api.getRole().then(
      (result) => {
        if (!alive) return
        setState(isStaff(result.role) ? 'allow' : 'deny')
      },
      () => {
        if (!alive) return
        setState('deny')
      },
    )
    return () => {
      alive = false
    }
  }, [roles])

  if (state === 'loading') return <p data-testid="staff-guard-loading">{t.adminLoading}</p>
  if (state === 'deny') return <Forbidden />
  return <>{children}</>
}
