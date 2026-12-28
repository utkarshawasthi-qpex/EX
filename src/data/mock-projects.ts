export type ProjectStatus = 'active' | 'draft' | 'archived'

/** What a project owner may do with surveys / templates. */
export type ProjectAuthoringMode =
  | 'create_edit_freely'
  | 'templates_only'
  | 'allowed_templates_only'

/** Who the project owner can send surveys to. */
export type ProjectSendAudience = 'all_folder' | 'project_cohort' | 'selected_segments'

/** How the project owner may pick message templates in Distribute. */
export type ProjectDistributionMode = 'browse_and_create' | 'assigned_only'

export type ProjectSurveyBreakdown = {
  active: number
  draft: number
  pending: number
  closed?: number
}

const OWNER_DEPARTMENT_BY_NAME: Record<string, string> = {
  'Priya Nair': 'Engineering',
  'Ethan Wilson': 'Sales',
  'Hannah Lee': 'People & HR',
  'Nora Scott': 'Operations',
  'Rajesh Kumar': 'Sales',
  'Vikram Shah': 'HR',
}

export function formatProjectOwnerDisplay(project: Project): string {
  if (project.isDefaultLegacy || project.owner === 'System' || project.owner === '—') {
    return project.owner === '—' ? 'System' : project.owner
  }
  const title = project.ownerTitle ?? OWNER_DEPARTMENT_BY_NAME[project.owner]
  if (!title) return project.owner
  return `${project.owner} · ${title}`
}

export function formatProjectCohortTooltip(project: Project): string {
  if (project.isDefaultLegacy) {
    return 'Legacy surveys target different cohorts per survey'
  }
  if (/^All\s/i.test(project.cohortLabel ?? '')) {
    return `Targets everyone in the folder (${project.cohortLabel})`
  }
  if (/\(of\s/i.test(project.cohortLabel ?? '')) {
    return `Segment within folder roster: ${project.cohortLabel}`
  }
  return project.cohortLabel ?? '—'
}

export function formatProjectCohortLabel(project: Project): string {
  if (project.isDefaultLegacy) return 'Varies per survey'
  if (project.cohortLabel) return project.cohortLabel
  return '—'
}

export type LatestActivityDisplay = {
  dimension: string
  value: string
  tone: 'amber' | 'blue' | 'green' | 'gray'
}

/** Priority: pending → scheduled → response rate → last send → legacy/default */
export function formatProjectLatestActivity(project: Project): LatestActivityDisplay {
  if (project.isDefaultLegacy) {
    return { dimension: 'Legacy', value: 'Before refactor', tone: 'gray' }
  }
  const pending = project.surveyBreakdown?.pending ?? 0
  if (pending > 0) {
    return {
      dimension: 'Pending approval',
      value: `${pending} pending`,
      tone: 'amber',
    }
  }
  const activity = project.latestActivity ?? ''
  if (/scheduled/i.test(activity)) {
    return { dimension: 'Scheduled', value: activity, tone: 'blue' }
  }
  if (/response rate/i.test(activity)) {
    return { dimension: 'Response rate', value: activity.replace(/^Response rate\s*/i, ''), tone: 'green' }
  }
  if (/last send/i.test(activity)) {
    return { dimension: 'Last send', value: activity.replace(/^Last send:\s*/i, ''), tone: 'gray' }
  }
  if (activity) {
    return { dimension: 'Activity', value: activity, tone: 'gray' }
  }
  return { dimension: 'Activity', value: '—', tone: 'gray' }
}

export function formatSurveyBreakdownSummary(project: Project): string {
  const total = project.surveyCount ?? 0
  if (project.isDefaultLegacy) return `${total} legacy`
  return total === 1 ? '1 survey' : `${total} surveys`
}

export type ProjectPolicy = {
  ownerEmployeeId: string
  ownerName: string
  authoringMode: ProjectAuthoringMode
  allowedTemplateIds: string[]
  requireApproval: boolean
  /** Folder Admin–assigned approver (roster employee). Required when requireApproval. */
  approverEmployeeId: string | null
  approverName: string | null
  canSeeRawResponses: boolean
  sendAudience: ProjectSendAudience
  distributionMode: ProjectDistributionMode
  limitSurveys: boolean
  maxSurveys: number | null
}

export interface Project {
  id: string
  name: string
  description: string
  type: string
  status: ProjectStatus
  owner: string
  createdAt: string
  updatedAt: string
  responses: number
  deployments: number
  tags: string[]
  folderId: string
  surveyCount?: number
  surveyBreakdown?: ProjectSurveyBreakdown
  cohortLabel?: string
  latestActivity?: string
  ownerTitle?: string
  isDefaultLegacy?: boolean
  createdLabel?: string
  policy: ProjectPolicy
}

export const AUTHORING_MODE_OPTIONS: { value: ProjectAuthoringMode; label: string }[] = [
  { value: 'create_edit_freely', label: 'Create & edit freely' },
  { value: 'templates_only', label: 'Create from templates only' },
  { value: 'allowed_templates_only', label: 'Use allowed templates only (no create)' },
]

export const SEND_AUDIENCE_OPTIONS: { value: ProjectSendAudience; label: string }[] = [
  { value: 'all_folder', label: 'All folder employees' },
  { value: 'project_cohort', label: 'Project cohort only' },
  { value: 'selected_segments', label: 'Selected segments' },
]

export const DISTRIBUTION_MODE_OPTIONS: { value: ProjectDistributionMode; label: string }[] = [
  { value: 'browse_and_create', label: 'Browse and create templates' },
  { value: 'assigned_only', label: 'Use assigned templates only' },
]

export function defaultProjectPolicy(
  overrides?: Partial<ProjectPolicy>,
): ProjectPolicy {
  return {
    ownerEmployeeId: '',
    ownerName: '',
    authoringMode: 'templates_only',
    allowedTemplateIds: [],
    requireApproval: false,
    approverEmployeeId: null,
    approverName: null,
    canSeeRawResponses: false,
    sendAudience: 'project_cohort',
    distributionMode: 'browse_and_create',
    limitSurveys: false,
    maxSurveys: null,
    ...overrides,
  }
}

export const DEFAULT_LEGACY_PROJECT: Project = {
  id: 'proj_default_legacy',
  name: 'Default (legacy surveys)',
  description: 'Legacy surveys from before the architecture refactor.',
  type: '—',
  status: 'active',
  owner: 'System',
  createdAt: '2025-01-01',
  createdLabel: 'Before refactor',
  updatedAt: '2026-01-01',
  responses: 1240,
  deployments: 18,
  tags: ['legacy'],
  folderId: 'new-folks',
  surveyCount: 24,
  surveyBreakdown: undefined,
  cohortLabel: 'Varies per survey',
  latestActivity: 'Before refactor',
  isDefaultLegacy: true,
  policy: defaultProjectPolicy({
    ownerEmployeeId: 'emp_017',
    ownerName: 'Hannah Lee',
    authoringMode: 'create_edit_freely',
    requireApproval: false,
    canSeeRawResponses: true,
    sendAudience: 'all_folder',
    limitSurveys: false,
  }),
}

export const MOCK_PROJECTS: Project[] = [
  {
    id: 'proj_engineering_pulse',
    name: 'Engineering Pulse',
    description: 'Ongoing pulse and onboarding checks for engineering.',
    type: 'Engagement',
    status: 'active',
    owner: 'Priya Nair',
    createdAt: '2026-01-12',
    updatedAt: '2026-03-01',
    responses: 420,
    deployments: 3,
    tags: ['engineering', 'pulse'],
    folderId: 'new-folks',
    surveyCount: 4,
    surveyBreakdown: { active: 2, draft: 1, pending: 1 },
    cohortLabel: 'All 120',
    latestActivity: '2 pending approval',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_003',
      ownerName: 'Priya Nair',
      authoringMode: 'templates_only',
      allowedTemplateIds: ['ftpl_engagement_core', 'ftpl_onboarding_d30'],
      requireApproval: true,
      approverEmployeeId: 'emp_017',
      approverName: 'Hannah Lee',
      canSeeRawResponses: false,
      sendAudience: 'project_cohort',
      distributionMode: 'assigned_only',
      limitSurveys: true,
      maxSurveys: 10,
    }),
  },
  {
    id: 'proj_sales_pulse',
    name: 'Sales Pulse',
    description: 'Sales team listening and exit checks.',
    type: 'Engagement',
    status: 'active',
    owner: 'Ethan Wilson',
    createdAt: '2026-02-03',
    updatedAt: '2026-03-10',
    responses: 180,
    deployments: 2,
    tags: ['sales'],
    folderId: 'new-folks',
    surveyCount: 2,
    surveyBreakdown: { active: 1, draft: 0, pending: 1 },
    cohortLabel: '38 sales (of 120)',
    latestActivity: 'Last send: 3 days ago',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_013',
      ownerName: 'Ethan Wilson',
      authoringMode: 'allowed_templates_only',
      allowedTemplateIds: ['ftpl_engagement_core', 'ftpl_exit_standard'],
      requireApproval: true,
      approverEmployeeId: 'emp_marcus',
      approverName: 'Marcus Chen',
      canSeeRawResponses: false,
      sendAudience: 'selected_segments',
      distributionMode: 'assigned_only',
    }),
  },
  {
    id: 'proj_allhands_engagement',
    name: 'All-hands Engagement — Company-wide listening for leadership reviews and board reporting',
    description: 'Company-wide engagement and eNPS.',
    type: 'Engagement',
    status: 'active',
    owner: 'Hannah Lee',
    createdAt: '2025-11-18',
    updatedAt: '2026-01-05',
    responses: 2500,
    deployments: 1,
    tags: ['company-wide'],
    folderId: 'new-folks',
    surveyCount: 1,
    surveyBreakdown: { active: 1, draft: 0, pending: 0 },
    cohortLabel: 'All 120',
    latestActivity: 'Response rate 76%',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_017',
      ownerName: 'Hannah Lee',
      authoringMode: 'create_edit_freely',
      allowedTemplateIds: [
        'ftpl_engagement_core',
        'ftpl_onboarding_d30',
        'ftpl_exit_standard',
        'ftpl_enps_lite',
      ],
      requireApproval: true,
      approverEmployeeId: 'emp_001',
      approverName: 'Sarah Johnson',
      canSeeRawResponses: true,
      sendAudience: 'all_folder',
      distributionMode: 'browse_and_create',
      limitSurveys: false,
    }),
  },
  {
    id: 'proj_ca500_ops',
    name: 'CA-500 Operations',
    description: 'Operations listening for CA-500 cohort.',
    type: 'Lifecycle',
    status: 'draft',
    owner: 'Nora Scott',
    createdAt: '2026-03-01',
    updatedAt: '2026-03-01',
    responses: 0,
    deployments: 0,
    tags: ['ops'],
    folderId: 'ca-500',
    surveyCount: 1,
    surveyBreakdown: { active: 0, draft: 1, pending: 0 },
    cohortLabel: '145 CA-500 employees',
    latestActivity: 'Draft survey awaiting owner',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_023',
      ownerName: 'Nora Scott',
      authoringMode: 'templates_only',
      allowedTemplateIds: ['ftpl_ops_pulse'],
      requireApproval: false,
      canSeeRawResponses: false,
      sendAudience: 'project_cohort',
      limitSurveys: true,
      maxSurveys: 5,
    }),
  },
  {
    id: 'proj_eng_legacy_default',
    name: 'Engineering Legacy Surveys',
    description: 'Q1 Pulse, Monthly Pulse, and Exit Survey from Engineering (legacy).',
    type: 'Engagement',
    status: 'active',
    owner: 'Priya Nair',
    createdAt: '2025-09-10',
    updatedAt: '2026-02-15',
    responses: 420,
    deployments: 3,
    tags: ['engineering', 'legacy'],
    folderId: 'eng-legacy',
    surveyCount: 3,
    surveyBreakdown: { active: 2, draft: 0, pending: 0, closed: 1 },
    cohortLabel: '420 engineers',
    latestActivity: 'Last send: 12 days ago',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_003',
      ownerName: 'Priya Nair',
      authoringMode: 'templates_only',
      allowedTemplateIds: ['ftpl_engagement_core', 'ftpl_exit_standard'],
      requireApproval: false,
      canSeeRawResponses: false,
      sendAudience: 'all_folder',
      limitSurveys: false,
    }),
  },
  {
    id: 'proj_sales_legacy_default',
    name: 'Sales Legacy Surveys',
    description: 'Q1 Pulse and Monthly Pulse from Sales (legacy).',
    type: 'Engagement',
    status: 'active',
    owner: 'Rajesh Kumar',
    createdAt: '2025-10-04',
    updatedAt: '2026-02-20',
    responses: 180,
    deployments: 2,
    tags: ['sales', 'legacy'],
    folderId: 'sales-legacy',
    surveyCount: 2,
    surveyBreakdown: { active: 1, draft: 1, pending: 0 },
    cohortLabel: '180 sales',
    latestActivity: 'Response rate 62%',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_013',
      ownerName: 'Rajesh Kumar',
      authoringMode: 'templates_only',
      allowedTemplateIds: ['ftpl_engagement_core'],
      requireApproval: false,
      canSeeRawResponses: false,
      sendAudience: 'all_folder',
      limitSurveys: false,
    }),
  },
  {
    id: 'proj_hr_legacy_default',
    name: 'HR Admin Legacy Surveys',
    description: 'All-hands Engagement from HR Admin (legacy) canonical directory.',
    type: 'Engagement',
    status: 'active',
    owner: 'Vikram Shah',
    createdAt: '2025-08-01',
    updatedAt: '2026-03-01',
    responses: 2500,
    deployments: 1,
    tags: ['company-wide', 'legacy'],
    folderId: 'hr-legacy',
    surveyCount: 1,
    surveyBreakdown: { active: 1, draft: 0, pending: 0 },
    cohortLabel: '2,500 employees',
    latestActivity: 'Last send: 45 days ago',
    policy: defaultProjectPolicy({
      ownerEmployeeId: 'emp_017',
      ownerName: 'Vikram Shah',
      authoringMode: 'create_edit_freely',
      allowedTemplateIds: ['ftpl_engagement_core', 'ftpl_enps_lite'],
      requireApproval: true,
      approverEmployeeId: 'emp_017',
      approverName: 'Hannah Lee',
      canSeeRawResponses: true,
      sendAudience: 'all_folder',
      limitSurveys: false,
    }),
  },
]

const ACTIVE_PROJECT_KEY = 'ex_active_project_id'
const CREATED_PROJECTS_KEY = 'ex_created_projects'

function readCreatedProjects(): Project[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(CREATED_PROJECTS_KEY)
    return raw ? (JSON.parse(raw) as Project[]) : []
  } catch {
    return []
  }
}

export function getActiveProjectId(): string | null {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem(ACTIVE_PROJECT_KEY)
}

export function setActiveProjectId(projectId: string | null): void {
  if (typeof window === 'undefined') return
  if (!projectId) {
    window.sessionStorage.removeItem(ACTIVE_PROJECT_KEY)
    return
  }
  window.sessionStorage.setItem(ACTIVE_PROJECT_KEY, projectId)
}

export function saveCreatedProject(project: Project): void {
  if (typeof window === 'undefined') return
  const created = [project, ...readCreatedProjects().filter((item) => item.id !== project.id)]
  window.sessionStorage.setItem(CREATED_PROJECTS_KEY, JSON.stringify(created))
}

export function getProjectById(projectId: string): Project | undefined {
  if (projectId === DEFAULT_LEGACY_PROJECT.id) return DEFAULT_LEGACY_PROJECT
  const found =
    readCreatedProjects().find((project) => project.id === projectId) ??
    MOCK_PROJECTS.find((project) => project.id === projectId)
  if (!found) return undefined
  // Backfill policy if an older session object is missing it.
  return {
    ...found,
    policy: defaultProjectPolicy({
      ...found.policy,
      ownerName: found.policy.ownerName || found.owner,
    }),
  }
}

export function listProjectsForFolder(folderId: string): Project[] {
  const created = readCreatedProjects().filter((project) => project.folderId === folderId)
  const seeded = MOCK_PROJECTS.filter((project) => project.folderId === folderId)
  return [...created, ...seeded]
}

export function canProjectOwnerCreateSurvey(project: Project): boolean {
  return project.policy.authoringMode !== 'allowed_templates_only'
}
