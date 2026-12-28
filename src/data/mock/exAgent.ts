import type { CategoryKey } from '@/data/mock/categorySentimentData'
import type { WidgetType } from '@/types'

export const EX_AGENT_NAME = 'EX agent'
export const EX_AGENT_PROMPT_VERSION = 'agent-system v2.0'
export const EX_COACH_PROMPT_VERSION = 'coach-system v1.0'

export type ToolCategory = 'read' | 'create' | 'modify' | 'destructive' | 'chain'

export type ToolName =
  | 'create_dashboard'
  | 'rename_dashboard'
  | 'duplicate_dashboard'
  | 'delete_dashboard'
  | 'share_dashboard'
  | 'set_dashboard_filters'
  | 'add_widget'
  | 'remove_widget'
  | 'configure_widget'
  | 'duplicate_widget'
  | 'move_widget'
  | 'get_widget_summary'
  | 'apply_filter'
  | 'save_filter'
  | 'clear_filters'
  | 'add_tab'
  | 'rename_tab'
  | 'export_pdf'
  | 'export_pptx'
  | 'export_csv'
  | 'get_response_rate'
  | 'get_topic_summary'
  | 'get_sentiment_breakdown'
  | 'get_driver_scores'
  | 'create_initiative'
  | 'create_task'
  | 'link_initiative_to_driver'

export type ToolDefinition = {
  name: ToolName
  description: string
  category: ToolCategory
  group: 'Dashboards' | 'Widgets' | 'Filters + tabs' | 'Exports' | 'Data read' | 'Action planning'
  permissions: string[]
  parameters: Record<string, string>
  required: string[]
}

/** Tool-call registry. Agent and Coach both call tools from this list. */
export const EX_AGENT_TOOLS: ToolDefinition[] = [
  {
    name: 'create_dashboard',
    description: 'Creates a new dashboard in the EX portal',
    category: 'create',
    group: 'Dashboards',
    permissions: ['admin'],
    parameters: { name: 'string', deployment_id: 'string', widget_ids: 'string[]' },
    required: ['name', 'deployment_id'],
  },
  {
    name: 'rename_dashboard',
    description: 'Renames an existing dashboard',
    category: 'modify',
    group: 'Dashboards',
    permissions: ['admin'],
    parameters: { dashboard_id: 'string', name: 'string' },
    required: ['dashboard_id', 'name'],
  },
  {
    name: 'duplicate_dashboard',
    description: 'Copies a dashboard with all of its tabs and widgets',
    category: 'create',
    group: 'Dashboards',
    permissions: ['admin'],
    parameters: { dashboard_id: 'string', name: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'delete_dashboard',
    description: 'Deletes a dashboard and its widgets',
    category: 'destructive',
    group: 'Dashboards',
    permissions: ['admin'],
    parameters: { dashboard_id: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'share_dashboard',
    description: 'Shares a dashboard with a group, or externally by link',
    category: 'modify',
    group: 'Dashboards',
    permissions: ['admin', 'share_external (external only)'],
    parameters: { dashboard_id: 'string', group: 'string', external: 'boolean' },
    required: ['dashboard_id'],
  },
  {
    name: 'set_dashboard_filters',
    description: 'Sets which filters viewers can use on a dashboard',
    category: 'modify',
    group: 'Dashboards',
    permissions: ['admin'],
    parameters: { dashboard_id: 'string', allowed_filter_ids: 'string[]' },
    required: ['dashboard_id', 'allowed_filter_ids'],
  },
  {
    name: 'add_widget',
    description: 'Adds a widget of any type to a dashboard tab',
    category: 'create',
    group: 'Widgets',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', tab_id: 'string', type: 'WidgetType', title: 'string', deployment_id: 'string' },
    required: ['dashboard_id', 'type'],
  },
  {
    name: 'remove_widget',
    description: 'Removes a widget from a dashboard',
    category: 'destructive',
    group: 'Widgets',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', widget_id: 'string' },
    required: ['dashboard_id', 'widget_id'],
  },
  {
    name: 'configure_widget',
    description: 'Changes a widget title, size, or settings',
    category: 'modify',
    group: 'Widgets',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', widget_id: 'string', changes: 'object' },
    required: ['dashboard_id', 'widget_id', 'changes'],
  },
  {
    name: 'duplicate_widget',
    description: 'Copies a widget on the same tab',
    category: 'create',
    group: 'Widgets',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', widget_id: 'string' },
    required: ['dashboard_id', 'widget_id'],
  },
  {
    name: 'move_widget',
    description: 'Moves a widget to the top or bottom of a tab',
    category: 'modify',
    group: 'Widgets',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', widget_id: 'string', position: "'top' | 'bottom'" },
    required: ['dashboard_id', 'widget_id', 'position'],
  },
  {
    name: 'get_widget_summary',
    description: 'Summarises what a widget currently shows',
    category: 'read',
    group: 'Widgets',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', widget_id: 'string' },
    required: ['widget_id'],
  },
  {
    name: 'apply_filter',
    description: 'Applies a filter to the current dashboard',
    category: 'modify',
    group: 'Filters + tabs',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', field: 'string', value: 'string' },
    required: ['dashboard_id', 'field', 'value'],
  },
  {
    name: 'save_filter',
    description: 'Saves the active filters as a named view',
    category: 'create',
    group: 'Filters + tabs',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', name: 'string', filters: 'ActiveFilter[]' },
    required: ['dashboard_id', 'name'],
  },
  {
    name: 'clear_filters',
    description: 'Clears all filters on the current dashboard',
    category: 'modify',
    group: 'Filters + tabs',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'add_tab',
    description: 'Adds a tab to a dashboard',
    category: 'create',
    group: 'Filters + tabs',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', name: 'string' },
    required: ['dashboard_id', 'name'],
  },
  {
    name: 'rename_tab',
    description: 'Renames a dashboard tab',
    category: 'modify',
    group: 'Filters + tabs',
    permissions: ['admin', 'dashboard_editor'],
    parameters: { dashboard_id: 'string', tab_id: 'string', name: 'string' },
    required: ['dashboard_id', 'tab_id', 'name'],
  },
  {
    name: 'export_pdf',
    description: 'Exports the current tab as PDF',
    category: 'read',
    group: 'Exports',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', tab_id: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'export_pptx',
    description: 'Exports the current tab as a PowerPoint deck',
    category: 'read',
    group: 'Exports',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', tab_id: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'export_csv',
    description: 'Exports widget data as CSV',
    category: 'read',
    group: 'Exports',
    permissions: ['viewer'],
    parameters: { dashboard_id: 'string', tab_id: 'string' },
    required: ['dashboard_id'],
  },
  {
    name: 'get_response_rate',
    description: 'Returns the response rate for a deployment',
    category: 'read',
    group: 'Data read',
    permissions: ['viewer'],
    parameters: { deployment_id: 'string' },
    required: ['deployment_id'],
  },
  {
    name: 'get_topic_summary',
    description: 'Summarises comments on a text analysis topic with verbatim quotes',
    category: 'read',
    group: 'Data read',
    permissions: ['viewer'],
    parameters: { topic: 'string', sentiment: "'negative' | 'neutral' | 'positive'" },
    required: [],
  },
  {
    name: 'get_sentiment_breakdown',
    description: 'Returns the Negative / Neutral / Positive mix for comments',
    category: 'read',
    group: 'Data read',
    permissions: ['viewer'],
    parameters: { topic: 'string' },
    required: [],
  },
  {
    name: 'get_driver_scores',
    description: 'Returns driver favorability vs the previous cycle',
    category: 'read',
    group: 'Data read',
    permissions: ['viewer'],
    parameters: { deployment_id: 'string' },
    required: [],
  },
  {
    name: 'create_initiative',
    description: 'Creates an initiative in Action planning (Coach handoff only)',
    category: 'create',
    group: 'Action planning',
    permissions: ['admin', 'manager'],
    parameters: { name: 'string', description: 'string', owner_id: 'string', target_driver_id: 'string', target_date: 'string' },
    required: ['name'],
  },
  {
    name: 'create_task',
    description: 'Adds a task to an initiative (Coach handoff only)',
    category: 'create',
    group: 'Action planning',
    permissions: ['admin', 'manager'],
    parameters: { initiative_id: 'string', name: 'string', description: 'string', assignee_id: 'string', due_date: 'string' },
    required: ['initiative_id', 'name'],
  },
  {
    name: 'link_initiative_to_driver',
    description: 'Links an initiative to the driver it targets (Coach handoff only)',
    category: 'modify',
    group: 'Action planning',
    permissions: ['admin', 'manager'],
    parameters: { initiative_id: 'string', driver_id: 'string', deployment_id: 'string' },
    required: ['initiative_id', 'driver_id'],
  },
]

export const EX_AGENT_TOOL_BY_NAME = Object.fromEntries(
  EX_AGENT_TOOLS.map((tool) => [tool.name, tool]),
) as Record<ToolName, ToolDefinition>

/** Plain-language step shown while a tool runs. */
export const TOOL_STEP_LABELS: Record<ToolName, string> = {
  create_dashboard: 'Creating the dashboard',
  rename_dashboard: 'Renaming the dashboard',
  duplicate_dashboard: 'Copying the dashboard',
  delete_dashboard: 'Checking what would be deleted',
  share_dashboard: 'Checking sharing permissions',
  set_dashboard_filters: 'Updating the allowed filters',
  add_widget: 'Setting up the widgets',
  remove_widget: 'Finding the widget',
  configure_widget: 'Updating the widget',
  duplicate_widget: 'Copying the widget',
  move_widget: 'Moving the widget',
  get_widget_summary: 'Reading the widget',
  apply_filter: 'Applying the filter',
  save_filter: 'Saving the filters',
  clear_filters: 'Clearing the filters',
  add_tab: 'Adding the tab',
  rename_tab: 'Renaming the tab',
  export_pdf: 'Preparing the PDF',
  export_pptx: 'Preparing the slides',
  export_csv: 'Preparing the CSV',
  get_response_rate: 'Looking up response rates',
  get_topic_summary: 'Reading the comments',
  get_sentiment_breakdown: 'Measuring sentiment',
  get_driver_scores: 'Comparing driver scores',
  create_initiative: 'Creating the initiative',
  create_task: 'Adding the task',
  link_initiative_to_driver: 'Linking the driver',
}

/** Starting points offered when a new dashboard request doesn't name any widgets. */
export const DASHBOARD_CONTENT_OPTIONS: Array<{ label: string; widgets: WidgetType[] }> = [
  { label: 'Engagement overview', widgets: ['response_rate', 'scorecard', 'enps'] },
  { label: 'Comments and sentiment', widgets: ['text_analysis'] },
  { label: 'Drivers and heatmap', widgets: ['driver_analysis', 'heatmap'] },
  { label: 'Start with a blank dashboard', widgets: [] },
]

/** Coaching prompts on the start screen. They sit beside the portal prompts for the current page. */
export const COACH_START_PROMPTS = [
  'I want to give feedback to the team',
  'Prepare a meeting that lands results of a survey',
]

export const WIDGET_LABELS: Record<WidgetType, string> = {
  response_rate: 'Response rate',
  scorecard: 'Scorecard',
  enps: 'eNPS',
  heatmap: 'Heatmap',
  text_analysis: 'Text analysis',
  text_report: 'Text report',
  survey_comparison: 'Survey comparison',
  time_trend: 'Time trend',
  notes: 'Notes',
  single_question: 'Single question',
  driver_analysis: 'Driver analysis',
  summary: 'Summary & Recommendations',
}

/** Phrases the Agent recognises for each widget type, longest first when matching. */
export const WIDGET_ALIASES: Array<{ type: WidgetType; aliases: string[] }> = [
  { type: 'summary', aliases: ['summary and recommendations', 'summary & recommendations', 'ai summary', 'recommendations', 'summary'] },
  { type: 'text_analysis', aliases: ['text analysis', 'sentiment analysis', 'topic analysis', 'comment analysis', 'topics'] },
  { type: 'text_report', aliases: ['text report', 'verbatim', 'comments list'] },
  { type: 'driver_analysis', aliases: ['driver analysis', 'key drivers', 'drivers'] },
  { type: 'survey_comparison', aliases: ['survey comparison', 'comparison'] },
  { type: 'response_rate', aliases: ['response rate', 'participation'] },
  { type: 'single_question', aliases: ['single question', 'question widget'] },
  { type: 'time_trend', aliases: ['time trend', 'trend'] },
  { type: 'scorecard', aliases: ['engagement score', 'scorecard', 'engagement'] },
  { type: 'heatmap', aliases: ['heatmap', 'heat map'] },
  { type: 'enps', aliases: ['enps', 'e nps', 'net promoter'] },
  { type: 'notes', aliases: ['notes', 'note'] },
]

export type AgentDeployment = {
  id: string
  surveyId: string
  name: string
  cycle: string
}

/** Deployments the Agent can bind a dashboard or widget to. */
export const AGENT_DEPLOYMENTS: AgentDeployment[] = [
  { id: 'dep_workplace_culture', surveyId: 'surv_workplace_culture', name: 'Workplace Culture', cycle: 'May 2026' },
  { id: 'dep_q1_pulse', surveyId: 'surv_q1_pulse', name: 'Q1 Pulse', cycle: 'Q1 2026' },
  { id: 'dep_annual_2025', surveyId: 'surv_annual_engagement_2025', name: 'Annual Engagement 2025', cycle: '2025' },
  { id: 'dep_exit', surveyId: 'surv_exit', name: 'Exit Survey', cycle: 'Always on' },
  { id: 'dep_onboarding_d30', surveyId: 'surv_onboarding_d30', name: 'Onboarding D30', cycle: 'Always on' },
  { id: 'dep_onboarding_d90', surveyId: 'surv_onboarding_d90', name: 'Onboarding D90', cycle: 'Always on' },
  { id: 'dep_enps_q2', surveyId: 'surv_enps_q2_2025', name: 'eNPS Q2 2025', cycle: 'Q2 2025' },
]

/** Driver favorability in the previous Workplace Culture cycle, for deltas and score-drop nudges. */
export const DRIVER_PREVIOUS_CYCLE: Record<CategoryKey, number> = {
  transparency: 51,
  technologies: 42,
  solutions: 64,
  innovation: 63,
  inclusion: 76,
  growth: 55,
}

export const DRIVER_PREVIOUS_CYCLE_LABEL = 'Nov 2025'

/** Topic mentions in the previous cycle, used to detect newly prominent topics. */
export const TOPIC_PREVIOUS_MENTIONS: Record<string, number> = {
  topic_leadership: 38,
  topic_work_life: 35,
  topic_career: 29,
  topic_collaboration: 27,
  topic_compensation: 6,
  topic_remote: 21,
  topic_recognition: 14,
  topic_tools: 12,
  topic_onboarding: 9,
  topic_benefits: 8,
}

export const SHARE_GROUPS = [
  'HR Leadership',
  'People Managers',
  'Engineering Leads',
  'Executive Team',
  'All Employees',
] as const

export const EXTERNAL_SHARE_APPROVER = {
  name: 'Priya Nair',
  role: 'HR People Ops Manager',
  permission: 'Share externally',
}

export type ManualPath = {
  keywords: string[]
  label: string
  path: string
  href: string
}

/** Out-of-scope requests: the Agent explains and offers the manual path. */
export const AGENT_MANUAL_PATHS: ManualPath[] = [
  { keywords: ['benchmark'], label: 'Benchmarking', path: 'Settings → Benchmarking', href: '/lifecycle/analytics/benchmarking' },
  { keywords: ['create survey', 'new survey', 'edit question', 'add question', 'survey question'], label: 'Surveys', path: 'Surveys → Create survey', href: '/lifecycle' },
  { keywords: ['distribute', 'send survey', 'send the survey', 'invite respondents', 'reminder email'], label: 'Distribute', path: 'Surveys → open survey → Distribute', href: '/lifecycle' },
  { keywords: ['roster', 'add employee', 'upload employees', 'employee list'], label: 'Employee roster', path: 'Employees → Roster', href: '/lifecycle/roster' },
  { keywords: ['ppt template', 'powerpoint template'], label: 'PPT templates', path: 'Settings → PPT templates', href: '/lifecycle/analytics/settings' },
  { keywords: ['org context'], label: 'Org context', path: 'Org context', href: '/lifecycle/analytics/org-context' },
  { keywords: ['branding', 'portal settings', 'logo'], label: 'Portal settings', path: 'Settings → Portal settings', href: '/lifecycle/analytics/portal-settings' },
  { keywords: ['survey comparison page', 'compare surveys'], label: 'Survey comparison', path: 'Survey comparison', href: '/lifecycle/analytics/survey-comparison' },
  { keywords: ['taxonomy', 'upload topics', 'industries'], label: 'Text analysis taxonomy', path: 'Admin → Text analysis', href: '/lifecycle/analytics/admin' },
  { keywords: ['update task', 'task status', 'invite collaborator', 'close initiative'], label: 'Action planning', path: 'Action planning → open initiative', href: '/lifecycle/analytics/action-plans' },
]

export type PromptPageType = 'home' | 'dashboard' | 'dashboard_text' | 'dashboards' | 'action_plans' | 'admin'

export type PromptSuggestion = {
  id: string
  pageTypes: PromptPageType[]
  category: ToolCategory
  template: string
}

/**
 * Prompt catalogue. Placeholders are filled from the live page context:
 * {survey_name}, {closed_survey}, {dashboard_name}, {top_topic}, {negative_topic}, {department}, {other_dashboard}
 */
export const AGENT_PROMPT_CATALOGUE: PromptSuggestion[] = [
  { id: 'p01', pageTypes: ['home', 'dashboards'], category: 'read', template: 'Show response rate for {survey_name}' },
  { id: 'p02', pageTypes: ['home', 'dashboards'], category: 'create', template: 'Create a dashboard for {survey_name}' },
  { id: 'p03', pageTypes: ['home'], category: 'read', template: 'Summarise top comments across all open surveys' },
  { id: 'p04', pageTypes: ['home', 'dashboards'], category: 'chain', template: 'Create a dashboard for {closed_survey} with engagement and text analysis, then share with HR Leadership' },
  { id: 'p05', pageTypes: ['home'], category: 'read', template: 'Which drivers dropped since last cycle?' },
  { id: 'p06', pageTypes: ['home', 'action_plans'], category: 'read', template: 'What are people saying about {negative_topic}?' },
  { id: 'p07', pageTypes: ['home'], category: 'read', template: 'Show the sentiment breakdown for all comments' },
  { id: 'p08', pageTypes: ['dashboards'], category: 'create', template: 'Duplicate {other_dashboard}' },
  { id: 'p09', pageTypes: ['dashboards'], category: 'modify', template: 'Rename {other_dashboard} to Leadership Review' },
  { id: 'p10', pageTypes: ['dashboards'], category: 'destructive', template: 'Delete {other_dashboard}' },
  { id: 'p11', pageTypes: ['dashboard', 'dashboard_text'], category: 'create', template: 'Add a text analysis widget to this dashboard' },
  { id: 'p12', pageTypes: ['dashboard', 'dashboard_text'], category: 'modify', template: 'Share this dashboard with the HR Leadership group' },
  { id: 'p13', pageTypes: ['dashboard', 'dashboard_text'], category: 'read', template: 'Export this dashboard as PPT' },
  { id: 'p14', pageTypes: ['dashboard'], category: 'read', template: 'Summarise the eNPS widget' },
  { id: 'p15', pageTypes: ['dashboard', 'dashboard_text'], category: 'modify', template: 'Filter this to {department} only' },
  { id: 'p16', pageTypes: ['dashboard'], category: 'create', template: 'Add a heatmap and a driver analysis widget' },
  { id: 'p17', pageTypes: ['dashboard'], category: 'create', template: 'Add a tab called Leadership deep dive' },
  { id: 'p18', pageTypes: ['dashboard'], category: 'modify', template: 'Rename this dashboard to {survey_name} Results' },
  { id: 'p19', pageTypes: ['dashboard'], category: 'read', template: 'Which drivers dropped since last cycle?' },
  { id: 'p20', pageTypes: ['dashboard'], category: 'modify', template: 'Only allow Department and Location filters on this dashboard' },
  { id: 'p21', pageTypes: ['dashboard'], category: 'create', template: 'Save these filters as Engineering view' },
  { id: 'p22', pageTypes: ['dashboard'], category: 'modify', template: 'Clear all filters' },
  { id: 'p23', pageTypes: ['dashboard'], category: 'read', template: 'Export this tab as CSV' },
  { id: 'p24', pageTypes: ['dashboard'], category: 'read', template: 'Export this tab as PDF' },
  { id: 'p25', pageTypes: ['dashboard'], category: 'create', template: 'Duplicate this dashboard' },
  { id: 'p26', pageTypes: ['dashboard'], category: 'modify', template: 'Move the eNPS widget to the top' },
  { id: 'p27', pageTypes: ['dashboard'], category: 'destructive', template: 'Remove the heatmap widget' },
  { id: 'p28', pageTypes: ['dashboard'], category: 'modify', template: 'Share this dashboard externally' },
  { id: 'p29', pageTypes: ['dashboard_text'], category: 'read', template: 'Summarise negative comments on {negative_topic}' },
  { id: 'p30', pageTypes: ['dashboard_text'], category: 'read', template: 'Show quotes for the {top_topic} topic' },
  { id: 'p31', pageTypes: ['dashboard_text'], category: 'read', template: 'Show the sentiment breakdown for {top_topic}' },
  { id: 'p32', pageTypes: ['dashboard_text'], category: 'modify', template: 'Turn on sentiment for the text analysis widget' },
  { id: 'p33', pageTypes: ['action_plans'], category: 'read', template: 'Which drivers dropped since last cycle?' },
  { id: 'p34', pageTypes: ['action_plans'], category: 'read', template: 'Show response rate for {survey_name}' },
  { id: 'p35', pageTypes: ['action_plans'], category: 'read', template: 'Summarise negative comments on {negative_topic}' },
  { id: 'p36', pageTypes: ['admin'], category: 'read', template: 'Show response rate for {survey_name}' },
  { id: 'p37', pageTypes: ['admin'], category: 'create', template: 'Create a dashboard for {survey_name}' },
  { id: 'p38', pageTypes: ['admin'], category: 'read', template: 'What can you do?' },
  { id: 'p39', pageTypes: ['home', 'dashboards', 'admin', 'action_plans'], category: 'read', template: 'What can you do?' },
  { id: 'p40', pageTypes: ['dashboard'], category: 'modify', template: 'Make the text analysis widget full width' },
]
