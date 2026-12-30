import type { RolesAdminApi } from '../../api/admin/rolesAdmin'
import type { UsersAdminApi } from '../../api/admin/usersAdmin'
import type { GrantsAdminApi } from '../../api/admin/grantsAdmin'
import type { PricingAdminApi } from '../../api/admin/pricingAdmin'
import type { StatsAdminApi } from '../../api/admin/statsAdmin'
import type { ContentAdminApi } from '../../api/admin/contentAdmin'
import type { SpreadsAdminApi } from '../../api/admin/spreadsAdmin'
import type { TogglesAdminApi } from '../../api/admin/togglesAdmin'
import type { TransactionsAdminApi } from '../../api/admin/transactionsAdmin'
import type { StarsAdminApi } from '../../api/admin/starsAdmin'
import type { SubscriptionPlansApi } from '../../api/admin/subscriptionPlans'
import type { AdminPrefsApi } from '../../api/adminPrefs'
import type { LoginRedirectApi } from '../../api/admin/loginRedirect'

export interface AdminApis {
  rolesAdmin?: RolesAdminApi
  usersAdmin?: UsersAdminApi
  grantsAdmin?: GrantsAdminApi
  pricingAdmin?: PricingAdminApi
  statsAdmin?: StatsAdminApi
  contentAdmin?: ContentAdminApi
  spreadsAdmin?: SpreadsAdminApi
  togglesAdmin?: TogglesAdminApi
  transactionsAdmin?: TransactionsAdminApi
  starsAdmin?: StarsAdminApi
  subscriptionPlansAdmin?: SubscriptionPlansApi
  adminPrefs?: AdminPrefsApi
  loginRedirectAdmin?: LoginRedirectApi
}
