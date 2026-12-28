import { mockEmployees } from '@/data/mock/employees'
import { mockDashboards } from '@/data/mock/dashboards'
import { mockInitiatives, mockTasks } from '@/data/mock/initiatives'
import { mockLifecycleRules } from '@/data/mock/lifecycleRules'
import { mockPptTemplates } from '@/data/mock/pptTemplates'
import { mockPrograms360, mockRaterAssignments } from '@/data/mock/raters'
import { mockSurveys } from '@/data/mock/surveys'
import type { AppUser } from '@/lib/userContext'
import {
  createDefaultSeedDashboard,
  DASHBOARDS_STORAGE_KEY,
  seedDefaultDashboardsIfNeeded,
} from '@/lib/seedDashboards'
import type {
  Dashboard,
  DashboardTab,
  DashboardWidget,
  Employee,
  EmployeeStatus,
  ID,
  Initiative,
  InitiativeStatus,
  LifecycleRule,
  LifecycleSurvey,
  PptTemplate,
  Program360,
  RaterAssignment,
  RuleStatus,
  SurveyStatus,
  SurveyType,
  Task,
  WidgetType,
} from '@/types'

const CREATED_SURVEYS_STORAGE_KEY = 'pp_created_surveys'
const SURVEY_OVERRIDES_STORAGE_KEY = 'ex_survey_overrides_v1'
const CREATED_DASHBOARDS_STORAGE_KEY = 'pp_created_dashboards'
const CREATED_INITIATIVES_STORAGE_KEY = 'pp_created_initiatives'
const LEGACY_DRIVER_ANALYSIS_TYPES = new Set(['driver_analysis_v2', 'driver_analysis_v3'])
const DRIVER_COMPARE_DASHBOARD_ID = 'dash_driver_variants_compare'

function migrateWidgetType(type: string): WidgetType {
  if (LEGACY_DRIVER_ANALYSIS_TYPES.has(type)) return 'driver_analysis'
  return type as WidgetType
}

function migrateWidget(widget: DashboardWidget): DashboardWidget {
  const type = migrateWidgetType(String(widget.type))
  return type === widget.type ? widget : { ...widget, type }
}

function migrateDashboard(dashboard: Dashboard): Dashboard {
  return {
    ...dashboard,
    tabs: dashboard.tabs.map((tab) => ({
      ...tab,
      widgets: tab.widgets.map(migrateWidget),
    })),
  }
}

function getCreatedSurveys(): LifecycleSurvey[] {
  if (typeof window === 'undefined') return []

  try {
    const storedSurveys = window.sessionStorage.getItem(CREATED_SURVEYS_STORAGE_KEY)
    return storedSurveys ? (JSON.parse(storedSurveys) as LifecycleSurvey[]) : []
  } catch {
    return []
  }
}

export function saveCreatedSurvey(survey: LifecycleSurvey): void {
  if (typeof window === 'undefined') return

  const surveys = getCreatedSurveys()
  window.sessionStorage.setItem(CREATED_SURVEYS_STORAGE_KEY, JSON.stringify([survey, ...surveys]))
}

function getSurveyOverrides(): Record<string, Partial<LifecycleSurvey>> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.sessionStorage.getItem(SURVEY_OVERRIDES_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, Partial<LifecycleSurvey>>) : {}
  } catch {
    return {}
  }
}

export function upsertSurveyOverride(id: ID, patch: Partial<LifecycleSurvey>): void {
  if (typeof window === 'undefined') return
  const current = getSurveyOverrides()
  current[id] = { ...(current[id] ?? {}), ...patch }
  window.sessionStorage.setItem(SURVEY_OVERRIDES_STORAGE_KEY, JSON.stringify(current))
}

function applySurveyOverrides(surveys: LifecycleSurvey[]): LifecycleSurvey[] {
  const overrides = getSurveyOverrides()
  return surveys.map((survey) =>
    overrides[survey.id] ? { ...survey, ...overrides[survey.id] } : survey,
  )
}

function getCreatedDashboards(): Dashboard[] {
  if (typeof window === 'undefined') return []

  try {
    const storedDashboards = window.sessionStorage.getItem(CREATED_DASHBOARDS_STORAGE_KEY)
    return storedDashboards ? (JSON.parse(storedDashboards) as Dashboard[]) : []
  } catch {
    return []
  }
}

export function saveCreatedDashboard(dashboard: Dashboard): void {
  if (typeof window === 'undefined') return

  const dashboards = getCreatedDashboards()
  window.sessionStorage.setItem(
    CREATED_DASHBOARDS_STORAGE_KEY,
    JSON.stringify([dashboard, ...dashboards.filter((item) => item.id !== dashboard.id)]),
  )

  const all = loadDashboards()
  saveDashboards([dashboard, ...all.filter((item) => item.id !== dashboard.id)])
}

export function persistDashboard(dashboard: Dashboard): void {
  if (typeof window === 'undefined') return

  const all = loadDashboards()
  const exists = all.some((item) => item.id === dashboard.id)
  saveDashboards(
    exists
      ? all.map((item) => (item.id === dashboard.id ? dashboard : item))
      : [dashboard, ...all],
  )

  const created = getCreatedDashboards()
  if (created.some((item) => item.id === dashboard.id)) {
    window.sessionStorage.setItem(
      CREATED_DASHBOARDS_STORAGE_KEY,
      JSON.stringify(created.map((item) => (item.id === dashboard.id ? dashboard : item))),
    )
  }
}

function getCreatedInitiatives(): Initiative[] {
  if (typeof window === 'undefined') return []

  try {
    const stored = window.sessionStorage.getItem(CREATED_INITIATIVES_STORAGE_KEY)
    return stored ? (JSON.parse(stored) as Initiative[]) : []
  } catch {
    return []
  }
}

export function saveCreatedInitiative(initiative: Initiative): void {
  if (typeof window === 'undefined') return

  const initiatives = getCreatedInitiatives()
  window.sessionStorage.setItem(
    CREATED_INITIATIVES_STORAGE_KEY,
    JSON.stringify([initiative, ...initiatives]),
  )
}

export function getEmployees(filters?: {
  department?: string
  status?: EmployeeStatus
  location?: string
}): Employee[] {
  return mockEmployees.filter((employee) => {
    if (filters?.department && employee.department !== filters.department) return false
    if (filters?.status && employee.status !== filters.status) return false
    if (filters?.location && employee.location !== filters.location) return false
    return true
  })
}

export function getEmployeeById(id: ID): Employee | undefined {
  return mockEmployees.find((employee) => employee.id === id)
}

export function getSurveys(filters?: {
  type?: SurveyType
  status?: SurveyStatus
  projectId?: ID
}): LifecycleSurvey[] {
  return applySurveyOverrides([...getCreatedSurveys(), ...mockSurveys]).filter((survey) => {
    if (filters?.type && survey.type !== filters.type) return false
    if (filters?.status && survey.status !== filters.status) return false
    if (filters?.projectId && survey.projectId && survey.projectId !== filters.projectId) {
      return false
    }
    return true
  })
}

const SURVEY_ID_ALIASES: Record<string, string> = {
  surv_draft_eng_pulse: 'surv_engineering_trust_check',
}

export function getSurveyById(id: ID): LifecycleSurvey | undefined {
  const resolved = SURVEY_ID_ALIASES[id] ?? id
  return applySurveyOverrides([...getCreatedSurveys(), ...mockSurveys]).find(
    (survey) => survey.id === resolved || survey.id === id,
  )
}

export function getLifecycleRules(filters?: { status?: RuleStatus }): LifecycleRule[] {
  return mockLifecycleRules.filter((rule) => {
    if (filters?.status && rule.status !== filters.status) return false
    return true
  })
}

export function getLifecycleRuleById(id: ID): LifecycleRule | undefined {
  return mockLifecycleRules.find((rule) => rule.id === id)
}

export function getInitiatives(filters?: {
  status?: InitiativeStatus
  ownerId?: ID
}): Initiative[] {
  return [...getCreatedInitiatives(), ...mockInitiatives].filter((initiative) => {
    if (filters?.status && initiative.status !== filters.status) return false
    if (filters?.ownerId && initiative.ownerId !== filters.ownerId) return false
    return true
  })
}

export function getInitiativeById(id: ID): Initiative | undefined {
  return [...getCreatedInitiatives(), ...mockInitiatives].find((initiative) => initiative.id === id)
}

export function getTasksByInitiativeId(initiativeId: ID): Task[] {
  return mockTasks.filter((task) => task.initiativeId === initiativeId)
}

export function getTaskById(id: ID): Task | undefined {
  return mockTasks.find((task) => task.id === id)
}

export function getTasksByOwnerId(ownerId: ID): Task[] {
  return mockTasks.filter((task) => task.ownerId === ownerId)
}

export function getPrograms360(): Program360[] {
  return mockPrograms360
}

export function getRatersBySubjectId(subjectId: ID): RaterAssignment[] {
  return mockRaterAssignments.filter((assignment) => assignment.subjectId === subjectId)
}

export function loadDashboards(): Dashboard[] {
  if (typeof window === 'undefined') {
    return [createDefaultSeedDashboard()]
  }

  seedDefaultDashboardsIfNeeded()

  try {
    const stored =
      typeof window !== 'undefined' ? window.localStorage.getItem(DASHBOARDS_STORAGE_KEY) : null
    if (stored) {
      const parsed = JSON.parse(stored) as Dashboard[]
      if (parsed.length > 0) {
        const withoutCompare = parsed.filter(
          (dashboard) => dashboard.id !== DRIVER_COMPARE_DASHBOARD_ID,
        )
        const migrated = withoutCompare.map(migrateDashboard)
        const changed =
          withoutCompare.length !== parsed.length ||
          migrated.some((dashboard, index) => dashboard !== withoutCompare[index])
        if (changed) saveDashboards(migrated)
        return migrated
      }
    }
  } catch {
    // fall through to default
  }

  return [createDefaultSeedDashboard()]
}

export function saveDashboards(dashboards: Dashboard[]): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(DASHBOARDS_STORAGE_KEY, JSON.stringify(dashboards))
  } catch (err) {
    console.error('Failed to save dashboards:', err)
  }
}

function getDefaultWidgets(dashboardId: ID, tabId: ID): DashboardWidget[] {
  const dashboard =
    loadDashboards().find((item) => item.id === dashboardId) ??
    mockDashboards.find((item) => item.id === dashboardId)
  if (!dashboard) return []
  const tab = dashboard.tabs.find((item) => item.id === tabId)
  return tab?.widgets ?? []
}

export function getDashboardWidgets(dashboardId: ID, tabId: ID): DashboardWidget[] {
  if (typeof window === 'undefined') {
    return getDefaultWidgets(dashboardId, tabId)
  }

  try {
    const key = `pp_dashboard_${dashboardId}_widgets`
    const stored = window.localStorage.getItem(key)
    if (!stored) {
      return getDefaultWidgets(dashboardId, tabId)
    }
    const parsed = JSON.parse(stored) as Record<string, DashboardWidget[]>
    let changed = false
    const migrated: Record<string, DashboardWidget[]> = {}
    for (const [tabId, widgets] of Object.entries(parsed)) {
      const nextWidgets = widgets.map(migrateWidget)
      if (nextWidgets.some((widget, index) => widget !== widgets[index])) changed = true
      migrated[tabId] = nextWidgets
    }
    if (changed) saveDashboardWidgets(dashboardId, migrated)
    return migrated[tabId] ?? getDefaultWidgets(dashboardId, tabId)
  } catch {
    return getDefaultWidgets(dashboardId, tabId)
  }
}

export function saveDashboardWidgets(
  dashboardId: ID,
  allTabWidgets: Record<string, DashboardWidget[]>,
): boolean {
  if (typeof window === 'undefined') return false

  try {
    const key = `pp_dashboard_${dashboardId}_widgets`
    window.localStorage.setItem(key, JSON.stringify(allTabWidgets))
    return true
  } catch (err) {
    console.error('Failed to save widgets:', err)
    return false
  }
}

export function saveDashboardTabs(dashboardId: ID, tabs: DashboardTab[]): void {
  if (typeof window === 'undefined') return

  try {
    const key = `pp_dashboard_${dashboardId}_tabs`
    window.localStorage.setItem(key, JSON.stringify(tabs))
  } catch (err) {
    console.error('Failed to save tabs:', err)
  }
}

export function getDashboardTabs(dashboardId: ID): DashboardTab[] {
  if (typeof window === 'undefined') {
    return mockDashboards.find((item) => item.id === dashboardId)?.tabs ?? []
  }

  try {
    const key = `pp_dashboard_${dashboardId}_tabs`
    const stored = window.localStorage.getItem(key)
    if (!stored) {
      const dashboard = loadDashboards().find((item) => item.id === dashboardId)
      return dashboard?.tabs ?? mockDashboards.find((item) => item.id === dashboardId)?.tabs ?? []
    }
    return JSON.parse(stored) as DashboardTab[]
  } catch {
    return mockDashboards.find((item) => item.id === dashboardId)?.tabs ?? []
  }
}

export function getVisibleDashboards(user: AppUser): Dashboard[] {
  const all = loadDashboards()

  if (user.role === 'hr_admin' && !user.isImpersonating) {
    return all
  }

  return all.filter((dashboard) => {
    switch (dashboard.access) {
      case 'global':
        return true
      case 'private':
      case 'custom':
        return dashboard.authorEmail === user.email
      default:
        return false
    }
  })
}

export function getDashboards(): Dashboard[] {
  return loadDashboards()
}

export function getDashboardById(id: ID): Dashboard | undefined {
  return (
    loadDashboards().find((dashboard) => dashboard.id === id) ??
    mockDashboards.find((dashboard) => dashboard.id === id)
  )
}

export function getPptTemplates(): PptTemplate[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem('pp_ppt_templates')
      if (stored) return JSON.parse(stored) as PptTemplate[]
    } catch {
      return mockPptTemplates
    }
  }

  return mockPptTemplates
}

export function getActivePptTemplate(): PptTemplate {
  const templates = getPptTemplates()
  return templates.find((template) => template.isActive) ?? mockPptTemplates[0]
}
