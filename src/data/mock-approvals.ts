import type { SurveyStatus } from '@/types'

export type ApprovalItemKind = 'survey' | '360'

export type ApprovalQueueItem = {
  id: string
  itemId: string
  itemName: string
  kind: ApprovalItemKind
  projectId: string
  projectName: string
  folderId: string
  folderName: string
  submittedBy: string
  submittedAt: string
  daysWaiting: number
  status: Extract<
    SurveyStatus,
    'pending_approval' | 'approved' | 'changes_requested' | 'scheduled' | 'active' | 'draft'
  >
  submitterNote?: string
  changeRequestNote?: string
  approvedAt?: string
  requestedAt?: string
  detailHref: string
  approverName: string
}

export const APPROVAL_PERSONAS = [
  {
    id: 'hannah',
    name: 'Hannah Lee',
    label: 'Hannah Lee (Approver)',
    role: 'Approver',
  },
  {
    id: 'utkarsh',
    name: 'Utkarsh Awasthi',
    label: 'Utkarsh (Account Admin)',
    role: 'Account Admin',
  },
  {
    id: 'vikram',
    name: 'Vikram Shah',
    label: 'Vikram Shah (Folder Admin, Acme)',
    role: 'Folder Admin',
  },
] as const

export const SEEDED_APPROVAL_QUEUE: ApprovalQueueItem[] = [
  {
    id: 'appr_1',
    itemId: 'surv_workplace_culture',
    itemName: 'Workplace Culture',
    kind: 'survey',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Priya Nair',
    submittedAt: '2d ago',
    daysWaiting: 2,
    status: 'pending_approval',
    submitterNote: 'Ready for Q2 listening. Audience is Engineering cohort only.',
    detailHref: '/lifecycle/surveys/surv_workplace_culture/edit',
    approverName: 'Hannah Lee',
  },
  {
    id: 'appr_2',
    itemId: 'surv_pulse_check_q4',
    itemName: 'Pulse check Q4',
    kind: 'survey',
    projectId: 'proj_sales_pulse',
    projectName: 'Sales Pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Ethan Wilson',
    submittedAt: '4h ago',
    daysWaiting: 0,
    status: 'pending_approval',
    submitterNote: 'Quick pulse before end-of-quarter kickoff.',
    detailHref: '/lifecycle/surveys/surv_pulse_check_q4/edit',
    approverName: 'Marcus Chen',
  },
  {
    id: 'appr_3',
    itemId: 'surv360_review_7',
    itemName: '360 Review - 7',
    kind: '360',
    projectId: 'proj_allhands_engagement',
    projectName: 'All-hands Engagement',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Hannah Lee',
    submittedAt: '1d ago',
    daysWaiting: 1,
    status: 'pending_approval',
    submitterNote: 'Leadership cohort cycle for H1.',
    detailHref: '/360/surveys/surv360_review_7/edit',
    approverName: 'Vikram Shah',
  },
  {
    id: 'appr_4',
    itemId: 'surv_onboarding_d30',
    itemName: 'Onboarding D30',
    kind: 'survey',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Priya Nair',
    submittedAt: '12d ago',
    daysWaiting: 0,
    status: 'approved',
    approvedAt: 'Dec 6, 2026',
    detailHref: '/lifecycle/surveys/surv_onboarding_d30/edit',
    approverName: 'Hannah Lee',
  },
  {
    id: 'appr_5',
    itemId: 'surv_annual_engagement_2025',
    itemName: 'Annual Engagement 2025',
    kind: 'survey',
    projectId: 'proj_allhands_engagement',
    projectName: 'All-hands Engagement',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Hannah Lee',
    submittedAt: '20d ago',
    daysWaiting: 0,
    status: 'approved',
    approvedAt: 'Nov 28, 2026',
    detailHref: '/lifecycle/surveys/surv_annual_engagement_2025/edit',
    approverName: 'Hannah Lee',
  },
  {
    id: 'appr_6',
    itemId: 'surv_exit',
    itemName: 'Exit Survey',
    kind: 'survey',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Priya Nair',
    submittedAt: '5d ago',
    daysWaiting: 0,
    status: 'changes_requested',
    requestedAt: 'Dec 8, 2026',
    changeRequestNote:
      'Please remove question 7 — it duplicates Q1 Pulse. Soften the leadership trust wording.',
    detailHref: '/lifecycle/surveys/surv_exit/edit',
    approverName: 'Hannah Lee',
  },
  {
    id: 'appr_7',
    itemId: 'surv360_newhire_90',
    itemName: '360 Review - New hire 90',
    kind: '360',
    projectId: 'proj_engineering_pulse',
    projectName: 'Engineering Pulse',
    folderId: 'new-folks',
    folderName: 'New folks',
    submittedBy: 'Priya Nair',
    submittedAt: '8d ago',
    daysWaiting: 0,
    status: 'changes_requested',
    requestedAt: 'Dec 5, 2026',
    changeRequestNote: 'Add peer relationship coverage before launch.',
    detailHref: '/360/surveys/surv360_newhire_90/edit',
    approverName: 'Hannah Lee',
  },
]

export function getFolderApprovalStats(items = loadApprovalQueue()) {
  return {
    pending: items.filter((i) => i.status === 'pending_approval').length,
    approvedThisMonth: items.filter((i) => i.status === 'approved').length,
    changesRequestedThisMonth: items.filter((i) => i.status === 'changes_requested').length,
    avgApprovalHours: 28,
  }
}

/** @deprecated Prefer getFolderApprovalStats() for live counts */
export const FOLDER_APPROVAL_STATS = {
  pending: 3,
  approvedThisMonth: 2,
  changesRequestedThisMonth: 2,
  avgApprovalHours: 28,
}

const QUEUE_KEY = 'ex_approval_queue_v2'

export function loadApprovalQueue(): ApprovalQueueItem[] {
  if (typeof window === 'undefined') return SEEDED_APPROVAL_QUEUE
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY)
    if (!raw) return SEEDED_APPROVAL_QUEUE.map((item) => ({ ...item }))
    const parsed = JSON.parse(raw) as ApprovalQueueItem[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_APPROVAL_QUEUE.map((item) => ({ ...item }))
  } catch {
    return SEEDED_APPROVAL_QUEUE.map((item) => ({ ...item }))
  }
}

export function saveApprovalQueue(items: ApprovalQueueItem[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
}

export function countPendingApprovals(items: ApprovalQueueItem[] = loadApprovalQueue()): number {
  return items.filter((item) => item.status === 'pending_approval').length
}
