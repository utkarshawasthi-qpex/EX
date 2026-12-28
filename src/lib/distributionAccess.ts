import type { DirectoryEmployee } from '@/data/mock-employee-directory'
import {
  emailTemplatesForFolder,
  emailTemplatesForProject,
  type FolderEmailTemplateRow,
} from '@/data/mock-email-templates'
import {
  getProjectById,
  SEND_AUDIENCE_OPTIONS,
  type Project,
} from '@/data/mock-projects'
import type { LifecycleMailTemplate } from '@/data/mock/lifecycleMail'
import { getSurveyById } from '@/lib/mockDb'
import { canManageFolder, getCurrentUser } from '@/lib/userContext'

export type DistributeTemplateScope = 'assigned' | 'survey' | 'folder' | 'sms' | 'slack'

export function resolveLifecycleProject(surveyId: string): Project | undefined {
  const survey = getSurveyById(surveyId)
  if (survey?.projectId) return getProjectById(survey.projectId)
  const user = getCurrentUser()
  if (user.projectId) return getProjectById(user.projectId)
  return getProjectById('proj_engineering_pulse')
}

export function resolve360Project(projectId?: string): Project | undefined {
  if (projectId) return getProjectById(projectId)
  const user = getCurrentUser()
  if (user.projectId) return getProjectById(user.projectId)
  return getProjectById('proj_allhands_engagement')
}

export function canCreateDistributeTemplates(project?: Project): boolean {
  if (!project) return canManageFolder()
  if (canManageFolder()) return true
  return project.policy.distributionMode === 'browse_and_create'
}

export function canBrowseFolderLibrary(project?: Project): boolean {
  if (canManageFolder()) return true
  return project?.policy.distributionMode === 'browse_and_create'
}

export function assignedFolderTemplates(project?: Project): FolderEmailTemplateRow[] {
  if (!project) return emailTemplatesForFolder('new-folks')
  return emailTemplatesForProject(project.folderId, project.id)
}

export function folderLibraryTemplates(project?: Project): FolderEmailTemplateRow[] {
  return emailTemplatesForFolder(project?.folderId ?? 'new-folks')
}

export function folderTemplateToLifecycle(
  row: FolderEmailTemplateRow,
  kind: LifecycleMailTemplate['kind'],
): LifecycleMailTemplate {
  return {
    id: row.id,
    name: row.name,
    kind,
    templateType: row.type,
    type: 'Default',
    language: 'English',
    subject: row.subject,
    body: row.body,
  }
}

export type Survey360MailTemplate = {
  id: string
  name: string
  templateType: string
  type: 'Default' | 'Custom'
  language: string
  subject: string
  body: string
  scope: 'assigned' | 'survey' | 'folder'
}

export function folderTemplateTo360(
  row: FolderEmailTemplateRow,
  scope: Survey360MailTemplate['scope'],
): Survey360MailTemplate {
  return {
    id: row.id,
    name: row.name,
    templateType: row.type,
    type: 'Default',
    language: 'English',
    subject: row.subject,
    body: row.body,
    scope,
  }
}

export function sendAudienceLabel(project?: Project): string {
  const value = project?.policy.sendAudience ?? 'all_folder'
  return SEND_AUDIENCE_OPTIONS.find((option) => option.value === value)?.label ?? 'All folder employees'
}

function projectDepartment(project: Project): string | null {
  if (project.policy.sendAudience === 'all_folder') return null
  const haystack = `${project.id} ${project.name} ${project.tags.join(' ')}`.toLowerCase()
  if (haystack.includes('engineering')) return 'Engineering'
  if (haystack.includes('sales')) return 'Sales'
  if (haystack.includes('ops') || haystack.includes('operation')) return 'Operations'
  return null
}

export function employeesForProjectAudience(
  employees: DirectoryEmployee[],
  project?: Project,
): DirectoryEmployee[] {
  if (!project) return employees
  const department = projectDepartment(project)
  if (!department) return employees
  const matched = employees.filter((employee) => employee.department === department)
  return matched.length > 0 ? matched : employees
}
