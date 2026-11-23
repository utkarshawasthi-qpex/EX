import { getDashboardById } from '@/lib/mockDb'
import type { AgentPageContext, PageType, PageWidget } from '@/lib/agent/types'
import type { ActiveFilter } from '@/types'

export const PAGE_CONTEXT_EVENT = 'ex-agent:page-context'
export const FOCUS_WIDGET_EVENT = 'ex-agent:focus-widget'

export type PublishedDashboardContext = {
  dashboardId: string
  tabId: string
  tabName: string
  widgets: PageWidget[]
  filters: ActiveFilter[]
}

let published: PublishedDashboardContext | null = null

/** Called by the dashboard canvas so the Agent knows the live tab, widgets, and filters. */
export function publishDashboardContext(context: PublishedDashboardContext | null) {
  published = context
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PAGE_CONTEXT_EVENT))
}

const RESERVED_ANALYTICS_SEGMENTS = new Set([
  'list',
  'admin',
  'settings',
  'portal-settings',
  'org-context',
  'action-plans',
  'survey-comparison',
  'benchmarking',
  'pages',
])

export function dashboardIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/lifecycle\/analytics\/([^/]+)$/)
  if (!match || RESERVED_ANALYTICS_SEGMENTS.has(match[1])) return null
  return match[1]
}

function pageTypeFor(pathname: string): { pageType: PageType; pageLabel: string } {
  if (dashboardIdFromPath(pathname)) return { pageType: 'dashboard', pageLabel: 'Dashboard' }
  if (pathname.startsWith('/lifecycle/analytics/list') || pathname === '/lifecycle/analytics') {
    return { pageType: 'dashboards', pageLabel: 'Dashboards' }
  }
  if (pathname.startsWith('/lifecycle/analytics/action-plans')) {
    return { pageType: 'action_plans', pageLabel: 'Action planning' }
  }
  if (pathname.startsWith('/lifecycle/analytics/admin')) return { pageType: 'admin', pageLabel: 'Admin' }
  if (pathname === '/lifecycle' || pathname.startsWith('/lifecycle/surveys')) {
    return { pageType: 'surveys', pageLabel: 'Surveys' }
  }
  if (pathname === '/' || pathname === '/home') return { pageType: 'home', pageLabel: 'Home' }
  return { pageType: 'other', pageLabel: 'Portal' }
}

export function capturePageContext(pathname: string): AgentPageContext {
  const { pageType, pageLabel } = pageTypeFor(pathname)
  const dashboardId = dashboardIdFromPath(pathname)
  if (!dashboardId) return { pageType, pathname, pageLabel }

  const dashboard = getDashboardById(dashboardId)
  const live = published && published.dashboardId === dashboardId ? published : null
  const firstTab = dashboard?.tabs[0]
  return {
    pageType,
    pathname,
    pageLabel: dashboard?.name ?? pageLabel,
    dashboardId,
    dashboardName: dashboard?.name,
    tabId: live?.tabId ?? firstTab?.id,
    tabName: live?.tabName ?? firstTab?.name,
    widgets:
      live?.widgets ??
      (firstTab?.widgets ?? []).map((widget) => ({ id: widget.id, type: widget.type, title: widget.title })),
    filters: live?.filters ?? [],
  }
}

export function describeContext(context: AgentPageContext): string {
  if (context.pageType !== 'dashboard') return context.pageLabel
  const parts = [context.dashboardName ?? 'Dashboard']
  if (context.tabName) parts.push(context.tabName)
  if (context.filters && context.filters.length > 0) {
    parts.push(`${context.filters.length} filter${context.filters.length === 1 ? '' : 's'}`)
  }
  return parts.join(' · ')
}
