export type FolderCapabilityKey =
  | 'projectCreation'
  | 'surveyApprovalWorkflow'
  | 'surveyTemplatesAndCreation'
  | 'responseDataAndReports'
  | 'module360'
  | 'actionPlanningModule'
  | 'aiFeaturesBundle'
  | 'managerPortal'

export type FolderCapabilityItem = {
  key: FolderCapabilityKey
  label: string
  description: string
  defaultEnabled: boolean
  badge?: string
}

export const FOLDER_CAPABILITY_DEFINITIONS: FolderCapabilityItem[] = [
  {
    key: 'projectCreation',
    label: 'Project creation',
    description: 'Allow Projects to be created in this folder',
    defaultEnabled: true,
  },
  {
    key: 'surveyApprovalWorkflow',
    label: 'Survey approval workflow',
    description: 'Projects can require approval before surveys are sent',
    defaultEnabled: true,
  },
  {
    key: 'surveyTemplatesAndCreation',
    label: 'Survey templates & creation',
    description: 'Projects can access the folder template library and create templates',
    defaultEnabled: true,
  },
  {
    key: 'responseDataAndReports',
    label: 'Response data & reports',
    description: 'Project Owners can see raw response data by default (Project settings can override)',
    defaultEnabled: false,
  },
  {
    key: 'module360',
    label: '360 module',
    description: 'Projects can run 360 feedback cycles',
    defaultEnabled: false,
  },
  {
    key: 'actionPlanningModule',
    label: 'Action Planning module',
    description: 'Projects can create action plans from results',
    defaultEnabled: true,
  },
  {
    key: 'aiFeaturesBundle',
    label: 'AI features bundle',
    description: 'TextAI, Coach, AI Report Builder available in Projects (consumes AI credits)',
    defaultEnabled: true,
  },
  {
    key: 'managerPortal',
    label: 'Manager Portal',
    description: 'Managers can access the manager-scoped view',
    defaultEnabled: false,
    badge: 'Phase 2',
  },
]

export type FolderCapabilitiesState = Record<FolderCapabilityKey, boolean>

export const DEFAULT_FOLDER_CAPABILITIES: FolderCapabilitiesState = {
  projectCreation: true,
  surveyApprovalWorkflow: true,
  surveyTemplatesAndCreation: true,
  responseDataAndReports: false,
  module360: false,
  actionPlanningModule: true,
  aiFeaturesBundle: true,
  managerPortal: false,
}

export type AdminUserEntry = {
  id: string
  name: string
  email: string
  role: 'Account Admin' | 'Folder Admin' | 'Project Admin'
  folderId?: string
  projectId?: string
  projectName?: string
}

export const SEEDED_ACCOUNT_ADMINS: AdminUserEntry[] = [
  {
    id: 'adm_acc_1',
    name: 'Utkarsh Awasthi',
    email: 'utkarsh.awasthi@questionpro.com',
    role: 'Account Admin',
  },
]

export const SEEDED_FOLDER_ADMINS: AdminUserEntry[] = [
  {
    id: 'adm_fld_1',
    name: 'Hannah Lee',
    email: 'hannah.lee@questionpro.example',
    role: 'Folder Admin',
    folderId: 'new-folks',
  },
]

export const SEEDED_PROJECT_ADMINS: AdminUserEntry[] = [
  {
    id: 'adm_prj_1',
    name: 'Priya Nair',
    email: 'priya.nair@questionpro.example',
    role: 'Project Admin',
    folderId: 'new-folks',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
  },
  {
    id: 'adm_prj_2',
    name: 'Ethan Wilson',
    email: 'ethan.wilson@questionpro.example',
    role: 'Project Admin',
    folderId: 'new-folks',
    projectId: 'proj_sales_pulse',
    projectName: 'Sales Pulse',
  },
  {
    id: 'adm_prj_3',
    name: 'Hannah Lee',
    email: 'hannah.lee@questionpro.example',
    role: 'Project Admin',
    folderId: 'new-folks',
    projectId: 'proj_allhands_engagement',
    projectName: 'All-hands Engagement',
  },
]

export type FolderTemplateAdminRow = {
  id: string
  folderId: string
  name: string
  description: string
  projectsUsing: number
  lastUpdated: string
}

export const SEEDED_ADMIN_TEMPLATES: FolderTemplateAdminRow[] = [
  {
    id: 'ftpl_engagement_core',
    folderId: 'new-folks',
    name: 'Engagement core',
    description: 'Standard engagement battery for pulse programs.',
    projectsUsing: 3,
    lastUpdated: 'Dec 7, 2026',
  },
  {
    id: 'ftpl_onboarding_d30',
    folderId: 'new-folks',
    name: 'Onboarding D30',
    description: '30-day new hire check-in.',
    projectsUsing: 2,
    lastUpdated: 'Nov 24, 2026',
  },
  {
    id: 'ftpl_exit_standard',
    folderId: 'new-folks',
    name: 'Exit standard',
    description: 'Exit interview template.',
    projectsUsing: 2,
    lastUpdated: 'Nov 12, 2026',
  },
  {
    id: 'ftpl_enps_lite',
    folderId: 'new-folks',
    name: 'eNPS lite',
    description: 'Short advocacy pulse.',
    projectsUsing: 1,
    lastUpdated: 'Oct 30, 2026',
  },
]

export type AuditLogEntry = {
  id: string
  timestamp: string
  actor: string
  action: string
  target: string
}

export const SEEDED_AUDIT_LOG: AuditLogEntry[] = [
  {
    id: 'aud_360_1',
    timestamp: 'Dec 17, 2026 09:14',
    actor: 'Hannah Lee',
    action: 'Submitted 360 cycle for approval',
    target: '360 Review-7 — All-hands Engagement',
  },
  {
    id: 'aud_360_2',
    timestamp: 'Dec 16, 2026 15:22',
    actor: 'Vikram Shah',
    action: 'Requested changes on 360 cycle',
    target: '360 Review-7 — All-hands Engagement',
  },
  {
    id: 'aud_1',
    timestamp: 'Dec 9, 2026 14:32',
    actor: 'Hannah Lee',
    action: 'Enabled Survey approval workflow',
    target: 'Engineering Pulse',
  },
  {
    id: 'aud_2',
    timestamp: 'Dec 9, 2026 10:05',
    actor: 'Utkarsh Awasthi',
    action: 'Created Project',
    target: 'Sales Pulse',
  },
  {
    id: 'aud_3',
    timestamp: 'Dec 8, 2026 16:40',
    actor: 'Hannah Lee',
    action: 'Added Project Admin',
    target: 'Ethan Wilson to Sales Pulse',
  },
  {
    id: 'aud_4',
    timestamp: 'Dec 7, 2026 11:18',
    actor: 'Hannah Lee',
    action: 'Updated Folder template',
    target: 'Engagement core',
  },
  {
    id: 'aud_5',
    timestamp: 'Dec 6, 2026 09:50',
    actor: 'Utkarsh Awasthi',
    action: 'Updated Folder capabilities',
    target: 'New folks',
  },
  {
    id: 'aud_6',
    timestamp: 'Dec 11, 2026 08:42',
    actor: 'Hannah Lee',
    action: 'Approved survey',
    target: 'Q4 Engagement Pulse — Engineering Pulse',
  },
  {
    id: 'aud_7',
    timestamp: 'Dec 10, 2026 16:18',
    actor: 'Priya Nair',
    action: 'Submitted survey for approval',
    target: 'New hire 90-day check-in — Engineering Pulse',
  },
  {
    id: 'aud_8',
    timestamp: 'Dec 10, 2026 11:05',
    actor: 'Hannah Lee',
    action: 'Requested changes on survey',
    target: 'Manager effectiveness pulse — Sales Pulse',
  },
  {
    id: 'aud_9',
    timestamp: 'Dec 9, 2026 15:30',
    actor: 'Hannah Lee',
    action: 'Recorded approval decision',
    target: 'All-hands eNPS — All-hands Engagement',
  },
]

export type FolderTemplateCategory =
  | 'Engagement'
  | 'Lifecycle'
  | 'Pulse'
  | 'Exit'
  | 'Onboarding'
  | 'Custom'

export type TemplateQuestionCategory = {
  id: string
  name: string
  description: string
}

export type FolderTemplateDraft = {
  name: string
  description: string
  category: FolderTemplateCategory
  icon: string
  questionCategories: TemplateQuestionCategory[]
  estCompletionMinutes: 5 | 10 | 15 | 20 | 30
  languages: string[]
  allProjects: boolean
  projectIds: string[]
  allowProjectAdminRequestAccess: boolean
}

export function defaultFolderTemplateDraft(
  partial?: Partial<FolderTemplateDraft>,
): FolderTemplateDraft {
  return {
    name: partial?.name ?? '',
    description: partial?.description ?? '',
    category: partial?.category ?? 'Engagement',
    icon: partial?.icon ?? 'wm-assignment',
    questionCategories: partial?.questionCategories ?? [],
    estCompletionMinutes: partial?.estCompletionMinutes ?? 10,
    languages: partial?.languages ?? ['English'],
    allProjects: partial?.allProjects ?? true,
    projectIds: partial?.projectIds ?? [],
    allowProjectAdminRequestAccess: partial?.allowProjectAdminRequestAccess ?? true,
  }
}

const TEMPLATE_DETAILS_KEY = 'ex_folder_template_details_v1'
const ADMIN_TEMPLATES_KEY = 'ex_folder_admin_templates_v1'

export function loadAdminTemplates(): FolderTemplateAdminRow[] {
  if (typeof window === 'undefined') return [...SEEDED_ADMIN_TEMPLATES]
  try {
    const raw = window.localStorage.getItem(ADMIN_TEMPLATES_KEY)
    if (!raw) return [...SEEDED_ADMIN_TEMPLATES]
    const parsed = JSON.parse(raw) as FolderTemplateAdminRow[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...SEEDED_ADMIN_TEMPLATES]
  } catch {
    return [...SEEDED_ADMIN_TEMPLATES]
  }
}

export function saveAdminTemplates(rows: FolderTemplateAdminRow[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ADMIN_TEMPLATES_KEY, JSON.stringify(rows))
}

export function loadTemplateDetails(): Record<string, FolderTemplateDraft> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(TEMPLATE_DETAILS_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, FolderTemplateDraft>
  } catch {
    return {}
  }
}

export function saveTemplateDetails(details: Record<string, FolderTemplateDraft>): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(TEMPLATE_DETAILS_KEY, JSON.stringify(details))
}

const CAPABILITIES_KEY = 'ex_folder_capabilities_v1'
const FOLDER_ADMINS_KEY = 'ex_folder_admins_v1'
const PROJECT_ADMINS_KEY = 'ex_project_admins_v1'

export function loadFolderCapabilities(): FolderCapabilitiesState {
  if (typeof window === 'undefined') return { ...DEFAULT_FOLDER_CAPABILITIES }
  try {
    const raw = window.localStorage.getItem(CAPABILITIES_KEY)
    if (!raw) return { ...DEFAULT_FOLDER_CAPABILITIES }
    return { ...DEFAULT_FOLDER_CAPABILITIES, ...(JSON.parse(raw) as Partial<FolderCapabilitiesState>) }
  } catch {
    return { ...DEFAULT_FOLDER_CAPABILITIES }
  }
}

export function saveFolderCapabilities(next: FolderCapabilitiesState): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(CAPABILITIES_KEY, JSON.stringify(next))
}

export function loadFolderAdmins(): AdminUserEntry[] {
  if (typeof window === 'undefined') return SEEDED_FOLDER_ADMINS
  try {
    const raw = window.localStorage.getItem(FOLDER_ADMINS_KEY)
    if (!raw) return SEEDED_FOLDER_ADMINS
    const parsed = JSON.parse(raw) as AdminUserEntry[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_FOLDER_ADMINS
  } catch {
    return SEEDED_FOLDER_ADMINS
  }
}

export function saveFolderAdmins(admins: AdminUserEntry[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(FOLDER_ADMINS_KEY, JSON.stringify(admins))
}

export function loadProjectAdmins(): AdminUserEntry[] {
  if (typeof window === 'undefined') return SEEDED_PROJECT_ADMINS
  try {
    const raw = window.localStorage.getItem(PROJECT_ADMINS_KEY)
    if (!raw) return SEEDED_PROJECT_ADMINS
    const parsed = JSON.parse(raw) as AdminUserEntry[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_PROJECT_ADMINS
  } catch {
    return SEEDED_PROJECT_ADMINS
  }
}

export function saveProjectAdmins(admins: AdminUserEntry[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(PROJECT_ADMINS_KEY, JSON.stringify(admins))
}
