import { mockEmployees } from '@/data/mock/employees'
import type { DemoAccount, ExAdminRole } from '@/data/mock-demo-accounts'
import { DEMO_ACCOUNTS } from '@/data/mock-demo-accounts'

export type AppUserRole = 'hr_admin' | 'manager' | 'employee' | ExAdminRole

export type AppUser = {
  id: string
  name: string
  email: string
  role: AppUserRole
  department?: string
  location?: string
  jobLevel?: string
  isImpersonating?: boolean
  originalAdminName?: string
  /** EX architecture scope */
  exRole?: ExAdminRole
  folderId?: string
  folderName?: string
  projectId?: string
  projectName?: string
}

const SESSION_KEY = 'ex_session_user'
const AUTH_KEY = 'pp_authed'

const DEFAULT_ADMIN: AppUser = {
  id: 'adm_acc_1',
  name: 'Utkarsh Awasthi',
  email: 'utkarsh.awasthi@questionpro.com',
  role: 'Account Admin',
  exRole: 'Account Admin',
  isImpersonating: false,
}

function deriveJobLevel(jobTitle?: string): string | undefined {
  if (!jobTitle) return undefined
  const title = jobTitle.toLowerCase()
  if (title.includes('chief') || title.includes('vp') || title.includes('executive')) {
    return title.includes('vp') ? 'Senior VP/VP' : 'C-Suite/Exec'
  }
  if (title.includes('director')) return 'Director'
  if (title.includes('manager')) return 'Manager'
  return 'Individual Contributor'
}

function enrichUser(base: Omit<AppUser, 'department' | 'location' | 'jobLevel'>): AppUser {
  const employee = mockEmployees.find((item) => item.id === base.id)
  return {
    ...base,
    department: employee?.department,
    location: employee?.location,
    jobLevel: deriveJobLevel(employee?.jobTitle),
  }
}

export function demoAccountToUser(account: DemoAccount): AppUser {
  return enrichUser({
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    exRole: account.role,
    folderId: account.folderId,
    folderName: account.folderName,
    projectId: account.projectId,
    projectName: account.projectName,
    isImpersonating: false,
  })
}

export function setSessionUser(user: AppUser): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(AUTH_KEY, 'true')
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  window.localStorage.removeItem('pp_impersonating')
}

export function clearSessionUser(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(AUTH_KEY)
  window.localStorage.removeItem(SESSION_KEY)
  window.localStorage.removeItem('pp_impersonating')
}

function readSessionUser(): AppUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AppUser
    if (!parsed?.email || !parsed?.role) return null
    return enrichUser(parsed)
  } catch {
    return null
  }
}

export function getCurrentUser(): AppUser {
  if (typeof window === 'undefined') {
    return enrichUser(DEFAULT_ADMIN)
  }

  const impersonating = window.localStorage.getItem('pp_impersonating')
  if (impersonating) {
    const emp = JSON.parse(impersonating) as {
      id: string
      name: string
      email: string
      role?: AppUserRole
    }
    const session = readSessionUser()
    return enrichUser({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      role: emp.role || 'employee',
      isImpersonating: true,
      originalAdminName: session?.name ?? DEFAULT_ADMIN.name,
    })
  }

  const session = readSessionUser()
  if (session) return session

  // Fallback: seed Account Admin if already authed from an older session
  if (window.localStorage.getItem(AUTH_KEY) === 'true') {
    return enrichUser(DEFAULT_ADMIN)
  }

  return enrichUser(DEFAULT_ADMIN)
}

export function getExRole(user: AppUser = getCurrentUser()): ExAdminRole | null {
  if (user.exRole) return user.exRole
  if (
    user.role === 'Account Admin' ||
    user.role === 'Folder Admin' ||
    user.role === 'Project Admin'
  ) {
    return user.role
  }
  if (user.role === 'hr_admin') return 'Account Admin'
  return null
}

export function isAccountAdmin(user: AppUser = getCurrentUser()): boolean {
  return getExRole(user) === 'Account Admin' && !user.isImpersonating
}

export function isFolderAdmin(user: AppUser = getCurrentUser()): boolean {
  return getExRole(user) === 'Folder Admin' && !user.isImpersonating
}

export function isProjectAdmin(user: AppUser = getCurrentUser()): boolean {
  return getExRole(user) === 'Project Admin' && !user.isImpersonating
}

export function canManageFolder(user: AppUser = getCurrentUser()): boolean {
  const role = getExRole(user)
  return (role === 'Account Admin' || role === 'Folder Admin') && !user.isImpersonating
}

export function canAccessAdminTab(user: AppUser = getCurrentUser()): boolean {
  return canManageFolder(user)
}

/** Account Admin sets the folder envelope: capabilities and who is Folder Admin. */
export function canSetFolderCapabilities(user: AppUser = getCurrentUser()): boolean {
  return isAccountAdmin(user)
}

export function canAssignFolderAdmins(user: AppUser = getCurrentUser()): boolean {
  return isAccountAdmin(user)
}

export function isAdminContext(): boolean {
  const user = getCurrentUser()
  if (user.isImpersonating) return false
  const role = getExRole(user)
  return role === 'Account Admin' || role === 'Folder Admin' || user.role === 'hr_admin'
}

export function isEmployeeContext(): boolean {
  const user = getCurrentUser()
  return user.role === 'employee' || user.role === 'manager' || user.isImpersonating === true
}

export function isManagerUser(user: AppUser): boolean {
  if (user.role === 'manager') return true

  const employee = mockEmployees.find((item) => item.id === user.id)
  if (!employee) return false

  const hasDirectReports = mockEmployees.some(
    (item) => item.managerId === user.id && item.id !== user.id,
  )
  if (hasDirectReports) return true

  return employee.jobTitle.toLowerCase().includes('manager')
}

export function getDefaultDemoAccount(): DemoAccount {
  return DEMO_ACCOUNTS[0]
}
