export type ExAdminRole = 'Account Admin' | 'Folder Admin' | 'Project Admin'

export type DemoAccount = {
  id: string
  name: string
  email: string
  password: string
  role: ExAdminRole
  /** What this persona can see in the prototype */
  sees: string
  /** Landing route after sign-in */
  homePath: string
  folderId?: string
  folderName?: string
  projectId?: string
  projectName?: string
}

/**
 * Demo credentials for walking the Account → Folder → Project hierarchy.
 * Password for every account: demo1234
 */
export const DEMO_PASSWORD = 'demo1234'

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'adm_acc_1',
    name: 'Utkarsh Awasthi',
    email: 'utkarsh.awasthi@questionpro.com',
    password: DEMO_PASSWORD,
    role: 'Account Admin',
    sees: 'All folders, default landing page, migration, and every Admin surface',
    homePath: '/lifecycle?folder=all-folders',
  },
  {
    id: 'adm_fld_1',
    name: 'Hannah Lee',
    email: 'hannah.lee@questionpro.example',
    password: DEMO_PASSWORD,
    role: 'Folder Admin',
    sees: 'New folks folder — projects, Share folder, Admin tab within Account Admin permissions, employee list',
    homePath: '/lifecycle',
    folderId: 'new-folks',
    folderName: 'New folks',
  },
  {
    id: 'adm_prj_1',
    name: 'Priya Nair',
    email: 'priya.nair@questionpro.example',
    password: DEMO_PASSWORD,
    role: 'Project Admin',
    sees: 'Engineering Pulse project only — Surveys and project settings inside policy',
    homePath: '/lifecycle/projects/proj_engineering_pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
  },
  {
    id: 'adm_prj_2',
    name: 'Ethan Wilson',
    email: 'ethan.wilson@questionpro.example',
    password: DEMO_PASSWORD,
    role: 'Project Admin',
    sees: 'Sales Pulse project only — Surveys and project settings inside policy',
    homePath: '/lifecycle/projects/proj_sales_pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    projectId: 'proj_sales_pulse',
    projectName: 'Sales Pulse',
  },
]

export function findDemoAccount(email: string, password: string): DemoAccount | undefined {
  const normalized = email.trim().toLowerCase()
  return DEMO_ACCOUNTS.find(
    (account) =>
      account.email.toLowerCase() === normalized && account.password === password,
  )
}

export function findDemoAccountByEmail(email: string): DemoAccount | undefined {
  const normalized = email.trim().toLowerCase()
  return DEMO_ACCOUNTS.find((account) => account.email.toLowerCase() === normalized)
}
