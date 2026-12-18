export type EmailTemplateType = 'Invite' | 'Reminder' | 'Thank you' | 'Approval' | 'Custom'

export type FolderEmailTemplateRow = {
  id: string
  folderId: string
  name: string
  type: EmailTemplateType
  description: string
  senderName: string
  senderEmail: string
  subject: string
  body: string
  allProjects: boolean
  projectIds: string[]
  projectsUsing: number
  lastUpdated: string
}

export const EMAIL_PLACEHOLDERS = [
  { token: '{{first_name}}', label: 'First name' },
  { token: '{{last_name}}', label: 'Last name' },
  { token: '{{survey_name}}', label: 'Survey name' },
  { token: '{{survey_link}}', label: 'Survey link' },
  { token: '{{due_date}}', label: 'Due date' },
  { token: '{{company_name}}', label: 'Company name' },
  { token: '{{project_name}}', label: 'Project name' },
  { token: '{{approver_name}}', label: 'Approver name' },
  { token: '{{requester_name}}', label: 'Requester name' },
  { token: '{{decision_note}}', label: 'Decision note' },
] as const

export const SEEDED_FOLDER_EMAIL_TEMPLATES: FolderEmailTemplateRow[] = [
  {
    id: 'etpl_default_invite',
    folderId: 'new-folks',
    name: 'Default invitation',
    type: 'Invite',
    description: 'Standard invite sent when a survey is first distributed.',
    senderName: 'People & Culture',
    senderEmail: 'people@questionpro.example',
    subject: 'We want your feedback — {{survey_name}}',
    body: `Hi {{first_name}},

Your voice matters. Please take a few minutes to complete {{survey_name}} for {{project_name}}.

Start here: {{survey_link}}

This survey closes on {{due_date}}. Responses are confidential.

Thank you,
{{company_name}}`,
    allProjects: true,
    projectIds: [],
    projectsUsing: 4,
    lastUpdated: 'Dec 8, 2026',
  },
  {
    id: 'etpl_reminder_gentle',
    folderId: 'new-folks',
    name: 'Reminder — gentle',
    type: 'Reminder',
    description: 'Friendly nudge for employees who have not started.',
    senderName: 'People & Culture',
    senderEmail: 'people@questionpro.example',
    subject: 'Friendly reminder: {{survey_name}}',
    body: `Hi {{first_name}},

Just a quick reminder that {{survey_name}} is still open. It only takes a few minutes.

Continue here: {{survey_link}}

Thank you for helping us improve,
{{company_name}}`,
    allProjects: true,
    projectIds: [],
    projectsUsing: 3,
    lastUpdated: 'Nov 30, 2026',
  },
  {
    id: 'etpl_reminder_urgent',
    folderId: 'new-folks',
    name: 'Reminder — urgent',
    type: 'Reminder',
    description: 'Final reminder before the survey closes.',
    senderName: 'People & Culture',
    senderEmail: 'people@questionpro.example',
    subject: 'Final reminder — {{survey_name}} closes {{due_date}}',
    body: `Hi {{first_name}},

{{survey_name}} closes on {{due_date}}. If you have not responded yet, please do so today.

Take the survey: {{survey_link}}

Thanks,
{{company_name}}`,
    allProjects: false,
    projectIds: ['proj_engineering_pulse', 'proj_sales_pulse'],
    projectsUsing: 2,
    lastUpdated: 'Nov 22, 2026',
  },
  {
    id: 'etpl_thank_you',
    folderId: 'new-folks',
    name: 'Thank you',
    type: 'Thank you',
    description: 'Sent after an employee submits their survey.',
    senderName: 'People & Culture',
    senderEmail: 'people@questionpro.example',
    subject: 'Thank you for completing {{survey_name}}',
    body: `Hi {{first_name}},

Thank you for sharing your feedback on {{survey_name}}. Your input directly shapes how we support teams at {{company_name}}.

We appreciate your time.`,
    allProjects: true,
    projectIds: [],
    projectsUsing: 4,
    lastUpdated: 'Nov 18, 2026',
  },
  {
    id: 'etpl_approval_requested',
    folderId: 'new-folks',
    name: 'Approval requested',
    type: 'Approval',
    description: 'Notifies the approver when a survey is submitted for review.',
    senderName: 'QuestionPro EX',
    senderEmail: 'notifications@questionpro.example',
    subject: 'Approval needed: {{survey_name}}',
    body: `Hi {{approver_name}},

{{requester_name}} submitted {{survey_name}} in {{project_name}} for your approval.

Review the survey in the approval queue before it can be sent to employees.

{{decision_note}}`,
    allProjects: true,
    projectIds: [],
    projectsUsing: 2,
    lastUpdated: 'Dec 5, 2026',
  },
  {
    id: 'etpl_approval_decision',
    folderId: 'new-folks',
    name: 'Approval decision',
    type: 'Approval',
    description: 'Notifies the Project Owner when an approver approves or requests changes.',
    senderName: 'QuestionPro EX',
    senderEmail: 'notifications@questionpro.example',
    subject: 'Update on {{survey_name}} approval',
    body: `Hi {{requester_name}},

{{approver_name}} reviewed {{survey_name}} in {{project_name}}.

Note from approver:
{{decision_note}}

Open the survey to view details and next steps.`,
    allProjects: false,
    projectIds: ['proj_engineering_pulse', 'proj_allhands_engagement'],
    projectsUsing: 2,
    lastUpdated: 'Dec 3, 2026',
  },
]

const EMAIL_TEMPLATES_KEY = 'ex_folder_email_templates_v1'

export function loadFolderEmailTemplates(): FolderEmailTemplateRow[] {
  if (typeof window === 'undefined') {
    return SEEDED_FOLDER_EMAIL_TEMPLATES.map((row) => ({ ...row, projectIds: [...row.projectIds] }))
  }
  try {
    const raw = window.localStorage.getItem(EMAIL_TEMPLATES_KEY)
    if (!raw) {
      return SEEDED_FOLDER_EMAIL_TEMPLATES.map((row) => ({ ...row, projectIds: [...row.projectIds] }))
    }
    const parsed = JSON.parse(raw) as FolderEmailTemplateRow[]
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : SEEDED_FOLDER_EMAIL_TEMPLATES.map((row) => ({ ...row, projectIds: [...row.projectIds] }))
  } catch {
    return SEEDED_FOLDER_EMAIL_TEMPLATES.map((row) => ({ ...row, projectIds: [...row.projectIds] }))
  }
}

export function saveFolderEmailTemplates(rows: FolderEmailTemplateRow[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(EMAIL_TEMPLATES_KEY, JSON.stringify(rows))
}