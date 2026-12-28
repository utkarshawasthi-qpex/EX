import { addDays, format } from 'date-fns'
import { CATEGORY_BASELINES, CATEGORY_KEYS, type CategoryKey } from '@/data/mock/categorySentimentData'
import {
  mockENPSData,
  mockResponseRateData,
  mockTextAnalysisComments,
  mockTextAnalysisData,
  mockTextAnalysisSource,
  type TextAnalysisCommentSentiment,
  type TextAnalysisSentimentMix,
} from '@/data/mock/analyticsData'
import { EMPOWER_GOALS } from '@/data/mock/empowerIntegrationSeed'
import { mockEmployees } from '@/data/mock/employees'
import {
  AGENT_DEPLOYMENTS,
  DRIVER_PREVIOUS_CYCLE,
  DRIVER_PREVIOUS_CYCLE_LABEL,
  EX_AGENT_TOOL_BY_NAME,
  EXTERNAL_SHARE_APPROVER,
  WIDGET_LABELS,
  type ToolName,
} from '@/data/mock/exAgent'
import { DEFAULT_INITIATIVE_REMINDER_SETTINGS } from '@/lib/actionPlans/initiativeReminders'
import { actionPlanDetailPath } from '@/lib/actionPlans/paths'
import {
  addTaskToInitiative,
  getInitiativeById,
  upsertInitiative,
} from '@/lib/empowerIntegration/storage'
import { logAudit } from '@/lib/agent/audit'
import {
  appendLayoutItem,
  buildGridLayout,
  defaultWidgetLayout,
  loadDashboardTabLayout,
  removeWidgetFromTabLayout,
  saveDashboardTabLayout,
} from '@/lib/defaultWidgetLayouts'
import {
  getDashboardById,
  getDashboardTabs,
  getDashboardWidgets,
  getSurveys,
  loadDashboards,
  persistDashboard,
  saveCreatedDashboard,
  saveDashboardTabs,
  saveDashboardWidgets,
  saveDashboards,
} from '@/lib/mockDb'
import { normalizeDashboardFilterScope } from '@/lib/portalAccess'
import { getCurrentUser } from '@/lib/userContext'
import { loadVisibleDashboards } from '@/lib/visibleDashboards'
import type { AgentSurface, QuoteItem, SourceRef, ToolResult } from '@/lib/agent/types'
import type { ActiveFilter, Dashboard, DashboardTab, DashboardWidget, WidgetType } from '@/types'
import type { EmpowerInitiativeRecord, InitiativeTask } from '@/types/empowerIntegration'

const SHARES_KEY = 'ex_agent_dashboard_shares'
const SAVED_VIEWS_KEY = 'ex_agent_saved_filter_views'

type Args = Record<string, unknown>

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
}

/* ------------------------------------------------------------------ */
/* Dashboard helpers                                                   */
/* ------------------------------------------------------------------ */

export function readAllTabWidgets(dashboardId: string): { tabs: DashboardTab[]; widgets: Record<string, DashboardWidget[]> } {
  const tabs = getDashboardTabs(dashboardId)
  const widgets: Record<string, DashboardWidget[]> = {}
  tabs.forEach((tab) => {
    widgets[tab.id] = getDashboardWidgets(dashboardId, tab.id)
  })
  return { tabs, widgets }
}

export function findWidget(dashboardId: string, widgetId: string) {
  const { tabs, widgets } = readAllTabWidgets(dashboardId)
  for (const tab of tabs) {
    const widget = (widgets[tab.id] ?? []).find((item) => item.id === widgetId)
    if (widget) return { tab, widget, tabs, widgets }
  }
  return null
}

export function getShares(dashboardId: string): string[] {
  return readJson<Record<string, string[]>>(SHARES_KEY, {})[dashboardId] ?? []
}

export function deploymentById(id: string) {
  return AGENT_DEPLOYMENTS.find((deployment) => deployment.id === id) ?? AGENT_DEPLOYMENTS[0]
}

export function dashboardNameTaken(name: string, exceptId?: string) {
  const target = name.trim().toLowerCase()
  return loadDashboards().some(
    (dashboard) => dashboard.id !== exceptId && dashboard.name.trim().toLowerCase() === target,
  )
}

export function findDashboardWithWidget(type: WidgetType, preferId?: string): { dashboardId: string; widgetId: string; name: string } | null {
  const dashboards = loadVisibleDashboards()
  const ordered = preferId
    ? [...dashboards.filter((item) => item.id === preferId), ...dashboards.filter((item) => item.id !== preferId)]
    : dashboards
  for (const dashboard of ordered) {
    const { tabs, widgets } = readAllTabWidgets(dashboard.id)
    for (const tab of tabs) {
      const widget = (widgets[tab.id] ?? []).find((item) => item.type === type)
      if (widget) return { dashboardId: dashboard.id, widgetId: widget.id, name: dashboard.name }
    }
  }
  return null
}

function widgetSource(type: WidgetType, surveyName: string, preferDashboardId?: string): SourceRef {
  const found = findDashboardWithWidget(type, preferDashboardId)
  return {
    label: `${surveyName} → ${WIDGET_LABELS[type]} widget`,
    href: found ? `/lifecycle/analytics/${found.dashboardId}?widget=${found.widgetId}` : '/lifecycle/analytics/list',
    detail: found ? `On ${found.name}` : 'Not on a dashboard yet',
  }
}

function buildWidget(type: WidgetType, deploymentId: string, order: number, overrides?: Partial<DashboardWidget>): DashboardWidget {
  const deployment = deploymentById(deploymentId)
  const id = `widget_agent_${Date.now()}_${order}_${Math.random().toString(36).slice(2, 6)}`
  const base: DashboardWidget = {
    id,
    type,
    title: WIDGET_LABELS[type],
    surveyId: deployment.surveyId,
    width: defaultWidgetLayout[type].w >= 12 ? 'full' : 'half',
    order,
    config: {
      analyticsType: 'mean',
      surveyId: deployment.surveyId,
      deployment: deployment.cycle,
      questions: [],
      ...(type === 'text_analysis' ? { showSentiment: false } : {}),
    },
  }
  if (type === 'summary') {
    base.summaryConfig = {
      visibility: 'everyone',
      allowEmployeeSummaries: true,
      createdBy: getCurrentUser().id,
      isGenerating: true,
    }
  }
  return { ...base, ...overrides }
}

function addWidgetsToTab(dashboardId: string, tabId: string, newWidgets: DashboardWidget[]) {
  const { widgets } = readAllTabWidgets(dashboardId)
  const existing = widgets[tabId] ?? []
  let layout = loadDashboardTabLayout(dashboardId, tabId) ?? buildGridLayout(existing)
  const placed = newWidgets.map((widget, index) => {
    layout = appendLayoutItem(layout, widget, { insertAtTop: false })
    const item = layout[layout.length - 1]
    return { ...widget, order: existing.length + index + 1, layout: { x: item.x, y: item.y, w: item.w, h: item.h } }
  })
  saveDashboardWidgets(dashboardId, { ...widgets, [tabId]: [...existing, ...placed] })
  saveDashboardTabLayout(dashboardId, tabId, layout)
  return placed
}

/* ------------------------------------------------------------------ */
/* Data helpers                                                        */
/* ------------------------------------------------------------------ */

export function mixTotal(mix: TextAnalysisSentimentMix) {
  return mix.negative + mix.neutral + mix.positive
}

function pct(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

export type TopicMatch = { topicId: string; topicName: string; subTopicId?: string; name: string; mentions: number; sentiment: TextAnalysisSentimentMix }

export function findTopic(query: string): TopicMatch | null {
  const q = query.toLowerCase().trim()
  if (!q) return null
  for (const topic of mockTextAnalysisData.topics) {
    for (const sub of topic.subTopics ?? []) {
      if (q.includes(sub.name.toLowerCase()) || sub.name.toLowerCase() === q) {
        return { topicId: topic.id, topicName: topic.name, subTopicId: sub.id, name: sub.name, mentions: sub.mentions, sentiment: sub.sentiment }
      }
    }
  }
  for (const topic of mockTextAnalysisData.topics) {
    const name = topic.name.toLowerCase()
    const short = name.split(/\s+/).slice(0, 2).join(' ')
    const first = name.split(/[\s-]+/)[0]
    if (q.includes(name) || name.includes(q) || q.includes(short) || (first.length > 4 && q.includes(first))) {
      return { topicId: topic.id, topicName: topic.name, name: topic.name, mentions: topic.mentions, sentiment: topic.sentiment }
    }
  }
  return null
}

function quotesFor(match: TopicMatch | null, sentiment: TextAnalysisCommentSentiment | null, limit = 3): QuoteItem[] {
  const seen = new Set<string>()
  const result: QuoteItem[] = []
  for (const comment of mockTextAnalysisComments) {
    if (match && comment.topicId !== match.topicId) continue
    if (match?.subTopicId && comment.subTopicId !== match.subTopicId) continue
    if (sentiment && comment.sentiment !== sentiment) continue
    if (seen.has(comment.text)) continue
    seen.add(comment.text)
    const topicName = mockTextAnalysisData.topics.find((topic) => topic.id === comment.topicId)?.name ?? ''
    result.push({ text: comment.text, sentiment: comment.sentiment, topic: topicName })
    if (result.length >= limit) break
  }
  return result
}

export function driverRows() {
  return CATEGORY_KEYS.map((key) => {
    const current = CATEGORY_BASELINES[key].favorable
    const previous = DRIVER_PREVIOUS_CYCLE[key]
    return { key, label: CATEGORY_BASELINES[key].label, current, previous, delta: current - previous }
  })
}

/* ------------------------------------------------------------------ */
/* Tool implementations                                                */
/* ------------------------------------------------------------------ */

type ToolImpl = (args: Args, context: { currentDashboardId?: string }) => ToolResult

const IMPLEMENTATIONS: Record<ToolName, ToolImpl> = {
  create_dashboard(args) {
    const name = str(args.name).trim()
    if (dashboardNameTaken(name)) {
      return { ok: false, summary: 'Name taken', error: { kind: 'conflict', message: `the name “${name}” is already taken` } }
    }
    const user = getCurrentUser()
    const deploymentId = str(args.deployment_id, AGENT_DEPLOYMENTS[0].id)
    const types = (Array.isArray(args.widget_ids) ? args.widget_ids : []) as WidgetType[]
    const stamp = Date.now()
    const tabId = `tab_${stamp}_1`
    let layout = buildGridLayout([])
    const widgets = types.map((type, index) => {
      const widget = buildWidget(type, deploymentId, index + 1)
      layout = appendLayoutItem(layout, widget, { insertAtTop: false })
      const item = layout[layout.length - 1]
      return { ...widget, layout: { x: item.x, y: item.y, w: item.w, h: item.h } }
    })
    const dashboard: Dashboard = {
      id: `dash_agent_${stamp}`,
      name,
      access: 'private',
      authorEmail: user.email,
      createdAt: new Date().toISOString(),
      tabs: [{ id: tabId, name: 'Overview', order: 1, widgets }],
    }
    saveCreatedDashboard(dashboard)
    if (widgets.length > 0) saveDashboardTabLayout(dashboard.id, tabId, layout)
    return {
      ok: true,
      summary: `Created dashboard ${dashboard.id} with ${widgets.length} widgets`,
      data: { dashboard_id: dashboard.id, tab_id: tabId, widgets_created: widgets.map((widget) => widget.type) },
      deepLink: `/lifecycle/analytics/${dashboard.id}`,
    }
  },

  rename_dashboard(args) {
    const dashboard = getDashboardById(str(args.dashboard_id))
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const name = str(args.name).trim()
    if (dashboardNameTaken(name, dashboard.id)) {
      return { ok: false, summary: 'Name taken', error: { kind: 'conflict', message: `the name “${name}” is already taken` } }
    }
    persistDashboard({ ...dashboard, name })
    return { ok: true, summary: `Renamed to ${name}`, data: { previous: dashboard.name, name }, deepLink: `/lifecycle/analytics/${dashboard.id}` }
  },

  duplicate_dashboard(args) {
    const source = getDashboardById(str(args.dashboard_id))
    if (!source) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const name = str(args.name, `${source.name} (Copy)`).trim()
    if (dashboardNameTaken(name)) {
      return { ok: false, summary: 'Name taken', error: { kind: 'conflict', message: `the name “${name}” is already taken` } }
    }
    const stamp = Date.now()
    const { tabs, widgets } = readAllTabWidgets(source.id)
    const newId = `dash_agent_${stamp}`
    const tabIdMap: Record<string, string> = {}
    const newTabs = tabs.map((tab, index) => {
      const id = `tab_${stamp}_${index + 1}`
      tabIdMap[tab.id] = id
      return { ...tab, id, widgets: [] as DashboardWidget[] }
    })
    const newWidgets: Record<string, DashboardWidget[]> = {}
    let count = 0
    tabs.forEach((tab) => {
      const idMap: Record<string, string> = {}
      newWidgets[tabIdMap[tab.id]] = (widgets[tab.id] ?? []).map((widget, index) => {
        const id = `widget_copy_${stamp}_${tab.id}_${index}`
        idMap[widget.id] = id
        count += 1
        return { ...widget, id }
      })
      const layout = loadDashboardTabLayout(source.id, tab.id)
      if (layout) {
        saveDashboardTabLayout(newId, tabIdMap[tab.id], layout.map((item) => ({ ...item, i: idMap[item.i] ?? item.i })))
      }
    })
    const dashboard: Dashboard = {
      ...source,
      id: newId,
      name,
      isHome: false,
      access: 'private',
      authorEmail: getCurrentUser().email,
      createdAt: new Date().toISOString(),
      tabs: newTabs.map((tab) => ({ ...tab, widgets: newWidgets[tab.id] ?? [] })),
    }
    saveCreatedDashboard(dashboard)
    saveDashboardTabs(newId, dashboard.tabs)
    saveDashboardWidgets(newId, newWidgets)
    return { ok: true, summary: `Duplicated with ${count} widgets`, data: { dashboard_id: newId, widgets: count }, deepLink: `/lifecycle/analytics/${newId}` }
  },

  delete_dashboard(args) {
    const id = str(args.dashboard_id)
    const dashboard = getDashboardById(id)
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    saveDashboards(loadDashboards().filter((item) => item.id !== id))
    try {
      const createdRaw = window.sessionStorage.getItem('pp_created_dashboards')
      if (createdRaw) {
        const created = JSON.parse(createdRaw) as Dashboard[]
        window.sessionStorage.setItem('pp_created_dashboards', JSON.stringify(created.filter((item) => item.id !== id)))
      }
    } catch {
      // created list is optional
    }
    return { ok: true, summary: `Deleted ${dashboard.name}`, data: { dashboard_id: id }, deepLink: '/lifecycle/analytics/list' }
  },

  share_dashboard(args) {
    const id = str(args.dashboard_id)
    const dashboard = getDashboardById(id)
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    if (args.external === true) {
      return {
        ok: false,
        summary: 'Permission denied: share_external',
        error: {
          kind: 'permission_denied',
          message: `You don’t have permission to share externally. ${EXTERNAL_SHARE_APPROVER.name} (${EXTERNAL_SHARE_APPROVER.role}) has the “${EXTERNAL_SHARE_APPROVER.permission}” permission`,
        },
      }
    }
    const group = str(args.group, 'HR Leadership')
    const all = readJson<Record<string, string[]>>(SHARES_KEY, {})
    const current = all[id] ?? []
    all[id] = current.includes(group) ? current : [...current, group]
    writeJson(SHARES_KEY, all)
    if (dashboard.access === 'private') persistDashboard({ ...dashboard, access: 'custom' })
    return { ok: true, summary: `Shared with ${group}`, data: { group, shared_with: all[id] }, deepLink: `/lifecycle/analytics/${id}` }
  },

  set_dashboard_filters(args) {
    const dashboard = getDashboardById(str(args.dashboard_id))
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const ids = (Array.isArray(args.allowed_filter_ids) ? args.allowed_filter_ids : []) as string[]
    const { filterScope: _previous, ...rest } = dashboard
    void _previous
    persistDashboard({ ...rest, ...normalizeDashboardFilterScope(ids) })
    return { ok: true, summary: `Allowed filters: ${ids.join(', ')}`, data: { allowed_filter_ids: ids }, deepLink: `/lifecycle/analytics/${dashboard.id}` }
  },

  add_widget(args) {
    const dashboardId = str(args.dashboard_id)
    const dashboard = getDashboardById(dashboardId)
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const tabs = getDashboardTabs(dashboardId)
    const tabId = str(args.tab_id) || tabs[0]?.id
    if (!tabId) return { ok: false, summary: 'No tab', error: { kind: 'not_found', message: 'that dashboard has no tabs' } }
    const types = (Array.isArray(args.types) ? args.types : [args.type]) as WidgetType[]
    const deploymentId = str(args.deployment_id, AGENT_DEPLOYMENTS[0].id)
    const widgets = types.map((type, index) =>
      buildWidget(type, deploymentId, index + 1, {
        title: types.length === 1 && str(args.title) ? str(args.title) : WIDGET_LABELS[type],
        ...(type === 'text_analysis'
          ? { config: { ...buildWidget(type, deploymentId, 0).config, showSentiment: args.show_sentiment === true } }
          : {}),
      }),
    )
    const placed = addWidgetsToTab(dashboardId, tabId, widgets)
    return {
      ok: true,
      summary: `Added ${placed.length} widget${placed.length === 1 ? '' : 's'}`,
      data: { widget_ids: placed.map((widget) => widget.id), tab_id: tabId },
      deepLink: `/lifecycle/analytics/${dashboardId}?widget=${placed[0]?.id ?? ''}`,
    }
  },

  remove_widget(args) {
    const dashboardId = str(args.dashboard_id)
    const found = findWidget(dashboardId, str(args.widget_id))
    if (!found) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that widget' } }
    saveDashboardWidgets(dashboardId, {
      ...found.widgets,
      [found.tab.id]: (found.widgets[found.tab.id] ?? []).filter((widget) => widget.id !== found.widget.id),
    })
    removeWidgetFromTabLayout(dashboardId, found.tab.id, found.widget.id)
    return { ok: true, summary: `Removed ${found.widget.title}`, data: { widget_id: found.widget.id }, deepLink: `/lifecycle/analytics/${dashboardId}` }
  },

  configure_widget(args) {
    const dashboardId = str(args.dashboard_id)
    const found = findWidget(dashboardId, str(args.widget_id))
    if (!found) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that widget' } }
    const changes = (args.changes ?? {}) as { title?: string; size?: 'full' | 'half' | 'bigger' | 'smaller'; show_sentiment?: boolean }
    let next: DashboardWidget = { ...found.widget }
    if (changes.title) next.title = changes.title
    if (typeof changes.show_sentiment === 'boolean') next = { ...next, config: { ...(next.config ?? {}), showSentiment: changes.show_sentiment } }
    if (changes.size) {
      const layout = loadDashboardTabLayout(dashboardId, found.tab.id) ?? buildGridLayout(found.widgets[found.tab.id] ?? [])
      const updated = layout.map((item) => {
        if (item.i !== next.id) return item
        if (changes.size === 'full') return { ...item, x: 0, w: 12 }
        if (changes.size === 'half') return { ...item, w: 6 }
        if (changes.size === 'bigger') return { ...item, w: Math.min(12, item.w + 3), h: item.h + 2, x: Math.min(item.x, 12 - Math.min(12, item.w + 3)) }
        return { ...item, w: Math.max(4, item.w - 3), h: Math.max(4, item.h - 2) }
      })
      saveDashboardTabLayout(dashboardId, found.tab.id, updated)
      const item = updated.find((entry) => entry.i === next.id)
      if (item) next = { ...next, width: item.w >= 12 ? 'full' : 'half', layout: { x: item.x, y: item.y, w: item.w, h: item.h } }
    }
    saveDashboardWidgets(dashboardId, {
      ...found.widgets,
      [found.tab.id]: (found.widgets[found.tab.id] ?? []).map((widget) => (widget.id === next.id ? next : widget)),
    })
    return { ok: true, summary: `Updated ${next.title}`, data: { widget_id: next.id, changes }, deepLink: `/lifecycle/analytics/${dashboardId}?widget=${next.id}` }
  },

  duplicate_widget(args) {
    const dashboardId = str(args.dashboard_id)
    const found = findWidget(dashboardId, str(args.widget_id))
    if (!found) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that widget' } }
    const copy: DashboardWidget = {
      ...found.widget,
      id: `widget_copy_${Date.now()}`,
      title: str(args.title, `${found.widget.title} (Copy)`),
    }
    const [placed] = addWidgetsToTab(dashboardId, found.tab.id, [copy])
    return { ok: true, summary: `Duplicated ${found.widget.title}`, data: { widget_id: placed.id }, deepLink: `/lifecycle/analytics/${dashboardId}?widget=${placed.id}` }
  },

  move_widget(args) {
    const dashboardId = str(args.dashboard_id)
    const found = findWidget(dashboardId, str(args.widget_id))
    if (!found) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that widget' } }
    const position = str(args.position, 'top')
    const tabWidgets = found.widgets[found.tab.id] ?? []
    const layout = loadDashboardTabLayout(dashboardId, found.tab.id) ?? buildGridLayout(tabWidgets)
    const target = layout.find((item) => item.i === found.widget.id)
    if (!target) return { ok: false, summary: 'No layout', error: { kind: 'not_found', message: 'I couldn’t find that widget on the canvas' } }
    const others = layout.filter((item) => item.i !== target.i)
    const updated =
      position === 'top'
        ? [{ ...target, x: 0, y: 0 }, ...others.map((item) => ({ ...item, y: item.y + target.h }))]
        : [...others, { ...target, x: 0, y: Math.max(0, ...others.map((item) => item.y + item.h)) }]
    saveDashboardTabLayout(dashboardId, found.tab.id, updated)
    saveDashboardWidgets(dashboardId, {
      ...found.widgets,
      [found.tab.id]: tabWidgets.map((widget) => {
        const item = updated.find((entry) => entry.i === widget.id)
        return item ? { ...widget, layout: { x: item.x, y: item.y, w: item.w, h: item.h } } : widget
      }),
    })
    return { ok: true, summary: `Moved ${found.widget.title} to the ${position}`, data: { position }, deepLink: `/lifecycle/analytics/${dashboardId}?widget=${found.widget.id}` }
  },

  get_widget_summary(args, context) {
    const dashboardId = str(args.dashboard_id, context.currentDashboardId ?? '')
    const found = findWidget(dashboardId, str(args.widget_id))
    if (!found) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that widget' } }
    const widget = found.widget
    const surveyName = getSurveys().find((survey) => survey.id === widget.surveyId)?.title ?? 'Workplace Culture'
    const source: SourceRef = {
      label: `${surveyName} → ${widget.title}`,
      href: `/lifecycle/analytics/${dashboardId}?widget=${widget.id}`,
      detail: found.tab.name,
    }
    return { ok: true, summary: `Read ${widget.type}`, data: { type: widget.type, title: widget.title, surveyName }, sources: [source] }
  },

  apply_filter(args) {
    const filter: ActiveFilter = { fieldId: str(args.field), fieldLabel: str(args.field_label, str(args.field)), value: str(args.value) }
    return { ok: true, summary: `Filter ${filter.fieldLabel}: ${filter.value}`, data: { filter } }
  },

  save_filter(args) {
    const dashboardId = str(args.dashboard_id)
    const name = str(args.name, 'Saved view')
    const filters = (Array.isArray(args.filters) ? args.filters : []) as ActiveFilter[]
    const all = readJson<Record<string, Array<{ name: string; filters: ActiveFilter[] }>>>(SAVED_VIEWS_KEY, {})
    all[dashboardId] = [...(all[dashboardId] ?? []).filter((view) => view.name !== name), { name, filters }]
    writeJson(SAVED_VIEWS_KEY, all)
    return { ok: true, summary: `Saved view ${name}`, data: { name, filters: filters.length }, deepLink: `/lifecycle/analytics/${dashboardId}` }
  },

  clear_filters() {
    return { ok: true, summary: 'Cleared filters' }
  },

  add_tab(args) {
    const dashboardId = str(args.dashboard_id)
    const dashboard = getDashboardById(dashboardId)
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const { tabs, widgets } = readAllTabWidgets(dashboardId)
    const tab: DashboardTab = { id: `tab_${Date.now()}_${tabs.length + 1}`, name: str(args.name, `Tab ${tabs.length + 1}`), order: tabs.length + 1, widgets: [] }
    const nextTabs = [...tabs, tab]
    saveDashboardTabs(dashboardId, nextTabs)
    saveDashboardWidgets(dashboardId, { ...widgets, [tab.id]: [] })
    persistDashboard({ ...dashboard, tabs: nextTabs })
    return { ok: true, summary: `Added tab ${tab.name}`, data: { tab_id: tab.id }, deepLink: `/lifecycle/analytics/${dashboardId}` }
  },

  rename_tab(args) {
    const dashboardId = str(args.dashboard_id)
    const dashboard = getDashboardById(dashboardId)
    if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
    const tabs = getDashboardTabs(dashboardId)
    const tabId = str(args.tab_id)
    if (!tabs.some((tab) => tab.id === tabId)) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that tab' } }
    const nextTabs = tabs.map((tab) => (tab.id === tabId ? { ...tab, name: str(args.name) } : tab))
    saveDashboardTabs(dashboardId, nextTabs)
    persistDashboard({ ...dashboard, tabs: nextTabs })
    return { ok: true, summary: `Renamed tab to ${str(args.name)}`, deepLink: `/lifecycle/analytics/${dashboardId}` }
  },

  export_pdf(args) {
    return exportFile('pdf', args)
  },
  export_pptx(args) {
    return exportFile('pptx', args)
  },
  export_csv(args) {
    if (Number(args.attempt ?? 1) <= 1) {
      return { ok: false, summary: 'Timed out after 30s', error: { kind: 'timeout', message: 'the CSV export timed out while collecting widget data' } }
    }
    return exportFile('csv', args)
  },

  get_response_rate(args) {
    const deployment = deploymentById(str(args.deployment_id))
    const survey = getSurveys().find((item) => item.id === deployment.surveyId)
    if (deployment.id === 'dep_workplace_culture') {
      const lowest = [...mockResponseRateData.byLevel].sort((a, b) => a.rate - b.rate)[0]
      return {
        ok: true,
        summary: `${mockResponseRateData.overview.rate}% response rate`,
        data: {
          name: deployment.name,
          rate: mockResponseRateData.overview.rate,
          completed: mockResponseRateData.overview.completed,
          sent: mockResponseRateData.overview.sent,
          lowestLevel: lowest.level,
          lowestRate: lowest.rate,
          status: survey?.status ?? 'active',
        },
        sources: [widgetSource('response_rate', deployment.name)],
      }
    }
    if (!survey || survey.responseRate == null) {
      return { ok: false, summary: 'No data', error: { kind: 'not_found', message: `No response data found for ${deployment.name}` } }
    }
    return {
      ok: true,
      summary: `${survey.responseRate}% response rate`,
      data: { name: deployment.name, rate: survey.responseRate, status: survey.status },
      sources: [{ label: `${deployment.name} → Surveys list`, href: '/lifecycle', detail: survey.status === 'closed' ? 'Closed' : 'Collecting responses' }],
    }
  },

  get_topic_summary(args, context) {
    const topicQuery = str(args.topic)
    const sentiment = (str(args.sentiment) || null) as TextAnalysisCommentSentiment | null
    const match = topicQuery ? findTopic(topicQuery) : null
    const source = widgetSource('text_analysis', mockTextAnalysisSource.surveyName, context.currentDashboardId)
    if (topicQuery && !match) {
      return { ok: false, summary: 'No data', error: { kind: 'not_found', message: `No data found for the “${topicQuery}” topic in ${mockTextAnalysisSource.surveyName}` } }
    }
    if (!match) {
      const ranked = [...mockTextAnalysisData.topics].sort((a, b) => b.mentions - a.mentions).slice(0, 3)
      return {
        ok: true,
        summary: `Top ${ranked.length} topics`,
        data: {
          total: mockTextAnalysisComments.length,
          topics: ranked.map((topic) => ({ name: topic.name, mentions: topic.mentions, negativePct: pct(topic.sentiment.negative, topic.mentions) })),
        },
        sources: [source],
      }
    }
    const quotes = quotesFor(match, sentiment)
    if (quotes.length === 0) {
      return { ok: false, summary: 'No data', error: { kind: 'not_found', message: `No ${sentiment ?? ''} comments found for ${match.name}`.replace('  ', ' ') } }
    }
    return {
      ok: true,
      summary: `${match.mentions} comments on ${match.name}`,
      data: {
        name: match.name,
        parent: match.subTopicId ? match.topicName : undefined,
        mentions: match.mentions,
        sentimentCount: sentiment ? match.sentiment[sentiment] : undefined,
        negativePct: pct(match.sentiment.negative, match.mentions),
        positivePct: pct(match.sentiment.positive, match.mentions),
        quotes,
        subTopics: mockTextAnalysisData.topics.find((topic) => topic.id === match.topicId && !match.subTopicId)?.subTopics?.map((sub) => ({ name: sub.name, mentions: sub.mentions, negativePct: pct(sub.sentiment.negative, sub.mentions) })) ?? [],
      },
      sources: [source],
    }
  },

  get_sentiment_breakdown(args, context) {
    const topicQuery = str(args.topic)
    const match = topicQuery ? findTopic(topicQuery) : null
    if (topicQuery && !match) {
      return { ok: false, summary: 'No data', error: { kind: 'not_found', message: `No data found for the “${topicQuery}” topic` } }
    }
    const mix = match
      ? match.sentiment
      : mockTextAnalysisData.topics.reduce(
          (acc, topic) => ({ negative: acc.negative + topic.sentiment.negative, neutral: acc.neutral + topic.sentiment.neutral, positive: acc.positive + topic.sentiment.positive }),
          { negative: 0, neutral: 0, positive: 0 },
        )
    const total = mixTotal(mix)
    return {
      ok: true,
      summary: `${total} comments`,
      data: { name: match?.name ?? 'All topics', total, negative: pct(mix.negative, total), neutral: pct(mix.neutral, total), positive: pct(mix.positive, total), counts: mix },
      sources: [widgetSource('text_analysis', mockTextAnalysisSource.surveyName, context.currentDashboardId)],
    }
  },

  get_driver_scores(_args, context) {
    const rows = driverRows()
    return {
      ok: true,
      summary: `${rows.length} drivers`,
      data: { rows, previousLabel: DRIVER_PREVIOUS_CYCLE_LABEL },
      sources: [widgetSource('scorecard', 'Workplace Culture', context.currentDashboardId)],
    }
  },

  create_initiative(args) {
    const user = getCurrentUser()
    const record: EmpowerInitiativeRecord = {
      id: `init_coach_${Date.now()}`,
      title: str(args.name, 'Coach initiative'),
      description: str(args.description),
      goalId: EMPOWER_GOALS[0]?.id ?? 'goal_engagement',
      type: 'none',
      status: 'active',
      progress: 'on_track',
      createdBy: user.id,
      ownerId: user.id,
      contributors: [user.id],
      dueDate: str(args.target_date) || undefined,
      createdAt: new Date().toISOString(),
      tasks: [],
      provenance: null,
      surveyLink: null,
      dataFocus: null,
      reminderSettings: { ...DEFAULT_INITIATIVE_REMINDER_SETTINGS },
      history: [
        { at: new Date().toISOString(), event: 'Created from an EX Coach conversation' },
        ...(str(args.session_note) ? [{ at: new Date().toISOString(), event: `Coach session note: ${str(args.session_note)}` }] : []),
      ],
    }
    upsertInitiative(record)
    return { ok: true, summary: `Created ${record.id}`, data: { initiative_id: record.id }, deepLink: actionPlanDetailPath(record.id) }
  },

  create_task(args) {
    const initiativeId = str(args.initiative_id)
    if (!getInitiativeById(initiativeId)) {
      return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'the initiative was not found' } }
    }
    const assignee = str(args.assignee_id)
    const task: InitiativeTask = {
      id: `task_coach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: str(args.name),
      description: str(args.description) || undefined,
      ownerId: assignee || getCurrentUser().id,
      contributorIds: [],
      dueDate: str(args.due_date) || format(addDays(new Date(), 14), 'yyyy-MM-dd'),
      status: 'pending',
      source: 'ai_recommendation',
      provenance: null,
    }
    addTaskToInitiative(initiativeId, task)
    return { ok: true, summary: `Added task ${task.text}`, data: { task_id: task.id } }
  },

  link_initiative_to_driver(args) {
    const initiative = getInitiativeById(str(args.initiative_id))
    if (!initiative) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'the initiative was not found' } }
    const key = str(args.driver_id) as CategoryKey
    const baseline = CATEGORY_BASELINES[key]
    upsertInitiative({
      ...initiative,
      dataFocus: {
        label: baseline?.label ?? key,
        surveyName: deploymentById(str(args.deployment_id)).name,
        favorability: baseline?.favorable,
        capturedAt: new Date().toISOString(),
        source: 'survey',
      },
      history: [...initiative.history, { at: new Date().toISOString(), event: `Linked to driver ${baseline?.label ?? key}` }],
    })
    return { ok: true, summary: `Linked to ${baseline?.label ?? key}`, deepLink: actionPlanDetailPath(initiative.id) }
  },
}

function exportFile(format: 'pdf' | 'pptx' | 'csv', args: Args): ToolResult {
  const dashboard = getDashboardById(str(args.dashboard_id))
  if (!dashboard) return { ok: false, summary: 'Not found', error: { kind: 'not_found', message: 'I couldn’t find that dashboard' } }
  const safe = dashboard.name.replace(/[^\w]+/g, '_').replace(/_+$/, '')
  const fileName = `${safe}_${str(args.tab_name, 'Overview').replace(/[^\w]+/g, '_')}.${format}`
  return { ok: true, summary: `Generated ${fileName}`, data: { file_name: fileName, format } }
}

export function resolveAssigneeId(name: string): string {
  const trimmed = name.trim().toLowerCase()
  if (!trimmed || trimmed === 'you' || trimmed === 'me') return getCurrentUser().id
  const employee = mockEmployees.find((item) => `${item.firstName} ${item.lastName}`.toLowerCase() === trimmed)
  return employee?.id ?? getCurrentUser().id
}

/** Runs one registered tool against the portal stores and writes the audit entry. */
export function executeTool(
  name: ToolName,
  args: Args,
  options: { surface: AgentSurface; currentDashboardId?: string },
): { result: ToolResult; latencyMs: number } {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now()
  let result: ToolResult
  try {
    result = IMPLEMENTATIONS[name](args, { currentDashboardId: options.currentDashboardId })
  } catch (error) {
    result = { ok: false, summary: 'Unexpected error', error: { kind: 'not_found', message: error instanceof Error ? error.message : 'something went wrong' } }
  }
  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started
  const latencyMs = Math.round(elapsed + 180 + Math.random() * 420)
  const definition = EX_AGENT_TOOL_BY_NAME[name]
  logAudit({
    surface: options.surface,
    tool: name,
    category: definition.category,
    params: args,
    status: result.ok ? 'success' : result.error?.kind === 'permission_denied' ? 'permission_denied' : 'error',
    message: result.ok ? result.summary : result.error?.message ?? result.summary,
    deepLink: result.deepLink,
    latencyMs,
  })
  return { result, latencyMs }
}
