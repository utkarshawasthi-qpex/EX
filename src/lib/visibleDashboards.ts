import { loadDashboards } from '@/lib/mockDb'
import { getCurrentUser } from '@/lib/userContext'
import type { Dashboard } from '@/types'

/** HR admins see every dashboard. Everyone else sees global ones and their own. */
export function filterVisibleDashboards(dashboards: Dashboard[]): Dashboard[] {
  const user = getCurrentUser()
  if (user.role === 'hr_admin' && !user.isImpersonating) return dashboards
  return dashboards.filter((dashboard) => dashboard.access === 'global' || dashboard.authorEmail === user.email)
}

export function loadVisibleDashboards(): Dashboard[] {
  return filterVisibleDashboards(loadDashboards())
}
