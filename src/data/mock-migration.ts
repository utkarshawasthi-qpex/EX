export type MigrationPathChoice = 'consolidate' | 'keep_separate' | 'exclude'

export type LegacyFolderRecord = {
  id: string
  name: string
  employees: number
  folderAdmin: string
  surveyCount: number
  surveys: string[]
  duplicationStatus: string
  isLegacyDuplicate: boolean
  isCanonical?: boolean
  defaultPath: MigrationPathChoice
}

export const MIGRATION_FOLDERS: LegacyFolderRecord[] = [
  {
    id: 'eng-legacy',
    name: 'Engineering (legacy)',
    employees: 420,
    folderAdmin: 'Priya Nair',
    surveyCount: 3,
    surveys: ['Q1 Pulse', 'Monthly Pulse', 'Exit Survey'],
    duplicationStatus: '420 duplicated with HR Admin',
    isLegacyDuplicate: true,
    defaultPath: 'consolidate',
  },
  {
    id: 'sales-legacy',
    name: 'Sales (legacy)',
    employees: 180,
    folderAdmin: 'Rajesh Kumar',
    surveyCount: 2,
    surveys: ['Q1 Pulse', 'Monthly Pulse'],
    duplicationStatus: '180 duplicated with HR Admin',
    isLegacyDuplicate: true,
    defaultPath: 'consolidate',
  },
  {
    id: 'hr-legacy',
    name: 'HR Admin (legacy)',
    employees: 2500,
    folderAdmin: 'Vikram Shah',
    surveyCount: 1,
    surveys: ['All-hands Engagement'],
    duplicationStatus: 'Canonical list',
    isLegacyDuplicate: true,
    isCanonical: true,
    defaultPath: 'consolidate',
  },
  {
    id: 'new-folks',
    name: 'New folks',
    employees: 120,
    folderAdmin: 'Hannah Lee',
    surveyCount: 24,
    surveys: ['Workplace Culture', 'Onboarding D30', 'eNPS Q3 2026'],
    duplicationStatus: '—',
    isLegacyDuplicate: false,
    defaultPath: 'keep_separate',
  },
  {
    id: 'ca-500',
    name: 'CA-500',
    employees: 145,
    folderAdmin: 'Nora Scott',
    surveyCount: 1,
    surveys: ['CA-500 engagement census'],
    duplicationStatus: '—',
    isLegacyDuplicate: false,
    defaultPath: 'keep_separate',
  },
]

export type EmployeeConflictWinner = 'HR Admin' | 'Engineering' | 'Sales'

export type EmployeeConflictRow = {
  id: string
  employeeName: string
  field: string
  engineeringValue: string
  salesValue: string
  hrAdminValue: string
  defaultWinner: EmployeeConflictWinner
  isMismatch?: boolean
}

export const EMPLOYEE_CONFLICT_ROWS: EmployeeConflictRow[] = [
  {
    id: 'conf_1',
    employeeName: 'Daniel Brooks',
    field: 'Manager',
    engineeringValue: 'Marcus Chen',
    salesValue: '—',
    hrAdminValue: 'Marcus Chen',
    defaultWinner: 'HR Admin',
  },
  {
    id: 'conf_2',
    employeeName: 'Amelia Garcia',
    field: 'Department',
    engineeringValue: 'Engineering',
    salesValue: '—',
    hrAdminValue: 'Engineering',
    defaultWinner: 'HR Admin',
  },
  {
    id: 'conf_3',
    employeeName: 'Priya Nair',
    field: 'Start date',
    engineeringValue: 'Jan 15 2020',
    salesValue: '—',
    hrAdminValue: 'Jan 12 2020',
    defaultWinner: 'HR Admin',
    isMismatch: true,
  },
  {
    id: 'conf_4',
    employeeName: 'Noah Patel',
    field: 'Status',
    engineeringValue: 'Active',
    salesValue: '—',
    hrAdminValue: 'On leave',
    defaultWinner: 'HR Admin',
    isMismatch: true,
  },
  {
    id: 'conf_5',
    employeeName: 'Elena Morris',
    field: 'Location',
    engineeringValue: 'Unassigned',
    salesValue: '—',
    hrAdminValue: 'San Francisco',
    defaultWinner: 'HR Admin',
    isMismatch: true,
  },
]

export type EmailTemplateConflictRow = {
  id: string
  templateName: string
  variantSource: string
  options: string[]
  defaultWinner: string
}

export const EMAIL_TEMPLATE_CONFLICTS: EmailTemplateConflictRow[] = [
  {
    id: 'etpl_1',
    templateName: 'Engagement invite',
    variantSource: '3 variants (Engineering, Sales, HR Admin)',
    options: ['Union all', 'Pick Engineering', 'Pick Sales', 'Pick HR Admin'],
    defaultWinner: 'Union all',
  },
  {
    id: 'etpl_2',
    templateName: 'Reminder email',
    variantSource: '2 variants (Engineering, HR Admin)',
    options: ['Union all', 'Pick Engineering', 'Pick HR Admin'],
    defaultWinner: 'Union all',
  },
  {
    id: 'etpl_3',
    templateName: 'Exit survey invite',
    variantSource: '2 variants (Engineering, HR Admin)',
    options: ['Pick HR Admin', 'Pick Engineering', 'Union all'],
    defaultWinner: 'Pick HR Admin',
  },
]

export type BrandingVariant = {
  id: 'hr-admin' | 'engineering' | 'sales'
  folderLabel: string
  badge?: string
  primaryColor: string
  accentColor: string
  logoText: string
  tagline: string
}

export const BRANDING_VARIANTS: BrandingVariant[] = [
  {
    id: 'hr-admin',
    folderLabel: 'HR Admin',
    badge: 'Canonical',
    primaryColor: '#041f49',
    accentColor: '#1B87E6',
    logoText: 'ACME',
    tagline: 'Acme Inc. People & Culture',
  },
  {
    id: 'engineering',
    folderLabel: 'Engineering',
    primaryColor: '#1e293b',
    accentColor: '#0ea5e9',
    logoText: 'ACME ENG',
    tagline: 'Engineering Experience',
  },
  {
    id: 'sales',
    folderLabel: 'Sales',
    primaryColor: '#1e3a5f',
    accentColor: '#2563eb',
    logoText: 'ACME GTM',
    tagline: 'Revenue & Sales Listening',
  },
]

export type CapabilityDiffRow = {
  id: string
  capability: string
  engineering: boolean
  sales: boolean
  hrAdmin: boolean
  mergedDefault: boolean
}

export const CAPABILITY_DIFF_ROWS: CapabilityDiffRow[] = [
  {
    id: 'cdiff_1',
    capability: 'Survey approval workflow',
    engineering: false,
    sales: false,
    hrAdmin: true,
    mergedDefault: true,
  },
  {
    id: 'cdiff_2',
    capability: 'Survey templates & creation',
    engineering: true,
    sales: true,
    hrAdmin: true,
    mergedDefault: true,
  },
  {
    id: 'cdiff_3',
    capability: 'Response data & reports (raw)',
    engineering: false,
    sales: false,
    hrAdmin: true,
    mergedDefault: true,
  },
  {
    id: 'cdiff_4',
    capability: 'Action Planning module',
    engineering: true,
    sales: false,
    hrAdmin: true,
    mergedDefault: true,
  },
  {
    id: 'cdiff_5',
    capability: 'AI features bundle',
    engineering: true,
    sales: true,
    hrAdmin: true,
    mergedDefault: true,
  },
]

export type MappedRoleOption =
  | 'Folder Admin'
  | 'Project Admin'
  | 'Approver'
  | 'Read-only'

export type AdminRoleMappingRow = {
  id: string
  person: string
  email: string
  currentAccess: string
  defaultNewRole: MappedRoleOption
  scope: string
}

export const ADMIN_ROLE_MAPPING_ROWS: AdminRoleMappingRow[] = [
  {
    id: 'map_1',
    person: 'Priya Nair',
    email: 'priya.nair@acme.com',
    currentAccess: 'Folder Admin (Engineering legacy)',
    defaultNewRole: 'Project Admin',
    scope: 'Engineering Pulse Project (within merged Acme Inc. folder)',
  },
  {
    id: 'map_2',
    person: 'Rajesh Kumar',
    email: 'rajesh.kumar@acme.com',
    currentAccess: 'Folder Admin (Sales legacy)',
    defaultNewRole: 'Project Admin',
    scope: 'Sales Pulse Project (within merged Acme Inc. folder)',
  },
  {
    id: 'map_3',
    person: 'Vikram Shah',
    email: 'vikram.shah@acme.com',
    currentAccess: 'Folder Admin (HR Admin legacy)',
    defaultNewRole: 'Folder Admin',
    scope: 'Acme Inc. (merged folder) — full control',
  },
  {
    id: 'map_4',
    person: 'Hannah Lee',
    email: 'hannah.lee@acme.com',
    currentAccess: '—',
    defaultNewRole: 'Approver',
    scope: 'All Projects in Acme Inc. (Approver set at folder level)',
  },
]

export const UNMAPPED_USER_OPTIONS = [
  'Keep as read-only',
  'Prompt me per user',
  'Revoke access',
] as const

export type UnmappedUserPolicy = (typeof UNMAPPED_USER_OPTIONS)[number]
