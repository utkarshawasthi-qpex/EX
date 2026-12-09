export type FolderSurveyTemplate = {
  id: string
  folderId: string
  name: string
  description: string
  category: string
}

/** Folder-level templates Folder Admins create and assign to projects. */
export const MOCK_FOLDER_TEMPLATES: FolderSurveyTemplate[] = [
  {
    id: 'ftpl_engagement_core',
    folderId: 'new-folks',
    name: 'Engagement core',
    description: 'Standard engagement battery for pulse programs.',
    category: 'engagement',
  },
  {
    id: 'ftpl_onboarding_d30',
    folderId: 'new-folks',
    name: 'Onboarding D30',
    description: '30-day new hire check-in.',
    category: 'onboarding',
  },
  {
    id: 'ftpl_exit_standard',
    folderId: 'new-folks',
    name: 'Exit standard',
    description: 'Exit interview template.',
    category: 'exit',
  },
  {
    id: 'ftpl_enps_lite',
    folderId: 'new-folks',
    name: 'eNPS lite',
    description: 'Short advocacy pulse.',
    category: 'pulse',
  },
  {
    id: 'ftpl_ops_pulse',
    folderId: 'ca-500',
    name: 'Ops pulse',
    description: 'Operations cohort pulse.',
    category: 'pulse',
  },
]

export function getFolderTemplates(folderId: string): FolderSurveyTemplate[] {
  return MOCK_FOLDER_TEMPLATES.filter((template) => template.folderId === folderId)
}
