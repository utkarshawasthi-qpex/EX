import type { ToolCategory, ToolName } from '@/data/mock/exAgent'
import type { CoachTopicId, NudgeTriggerType } from '@/data/mock/exCoach'
import type { ExAgentCommand } from '@/lib/exAgent'
import type { ActiveFilter, WidgetType } from '@/types'

export type AgentSurface = 'agent' | 'coach'

export type PageType =
  | 'home'
  | 'dashboard'
  | 'dashboards'
  | 'action_plans'
  | 'admin'
  | 'surveys'
  | 'other'

export type PageWidget = { id: string; type: WidgetType; title: string }

/** Captured on every message — the user never restates where they are. */
export type AgentPageContext = {
  pageType: PageType
  pathname: string
  pageLabel: string
  dashboardId?: string
  dashboardName?: string
  tabId?: string
  tabName?: string
  widgets?: PageWidget[]
  filters?: ActiveFilter[]
}

export type SourceRef = {
  label: string
  href: string
  detail?: string
}

export type ToolErrorKind = 'conflict' | 'permission_denied' | 'not_found' | 'timeout'

export type ToolResult = {
  ok: boolean
  summary: string
  data?: Record<string, unknown>
  deepLink?: string
  sources?: SourceRef[]
  error?: { kind: ToolErrorKind; message: string }
}

export type ToolCallTrace = {
  id: string
  name: ToolName
  category: ToolCategory
  arguments: Record<string, unknown>
  status: 'success' | 'error' | 'permission_denied' | 'pending'
  resultSummary?: string
  latencyMs?: number
}

export type QuoteItem = { text: string; sentiment: 'negative' | 'neutral' | 'positive'; topic: string }

export type StatItem = { label: string; value: string; tone?: 'positive' | 'negative' | 'neutral' }

export type ChoiceOption = { label: string; send: string }

export type ActionButton =
  | { kind: 'navigate'; label: string; href: string; primary?: boolean }
  | { kind: 'retry'; label: string; send: string }
  | { kind: 'flag'; label: string; to: string }
  | { kind: 'export-download'; label: string; format: 'pdf' | 'pptx' | 'csv'; fileName: string }

/* ------------------------------ Previews ------------------------------ */

export type DashboardPreview = {
  kind: 'create_dashboard'
  name: string
  deploymentId: string
  widgets: WidgetType[]
  shareWith?: string
  exportAs?: 'pptx' | 'pdf'
}

export type WidgetPreview = {
  kind: 'add_widget'
  dashboardId: string
  dashboardName: string
  tabId?: string
  deploymentId: string
  widgets: WidgetType[]
  showSentiment: boolean
}

export type DuplicateDashboardPreview = {
  kind: 'duplicate_dashboard'
  sourceId: string
  sourceName: string
  name: string
}

export type DuplicateWidgetPreview = {
  kind: 'duplicate_widget'
  dashboardId: string
  widgetId: string
  widgetTitle: string
  title: string
}

export type TabPreview = {
  kind: 'add_tab'
  dashboardId: string
  dashboardName: string
  name: string
}

export type SaveFilterPreview = {
  kind: 'save_filter'
  dashboardId: string
  dashboardName: string
  name: string
  filters: ActiveFilter[]
}

export type InitiativeTaskDraft = {
  id: string
  name: string
  description: string
  assignee: string
  dueDate: string
}

export type InitiativePreview = {
  kind: 'create_initiative'
  name: string
  description: string
  driver: string
  driverLabel: string
  targetMetric: string
  targetDate: string
  tasks: InitiativeTaskDraft[]
  sessionSummary: string
}

export type PreviewPayload =
  | DashboardPreview
  | WidgetPreview
  | DuplicateDashboardPreview
  | DuplicateWidgetPreview
  | TabPreview
  | SaveFilterPreview
  | InitiativePreview

export type ConfirmPayload =
  | { kind: 'delete_dashboard'; dashboardId: string; dashboardName: string; widgetCount: number; shareCount: number }
  | { kind: 'remove_widget'; dashboardId: string; widgetId: string; widgetTitle: string; dashboardName: string }

export type ChainStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

export type ChainStep = {
  id: string
  label: string
  tool: ToolName
  args: Record<string, unknown>
  status: ChainStepStatus
  detail?: string
}

export type CoachApproachCard = {
  id: string
  index: number
  title: string
  summary: string
  tradeoff: string
}

export type AgentBlock =
  | { kind: 'text'; text: string }
  | { kind: 'stats'; items: StatItem[] }
  | { kind: 'quotes'; quotes: QuoteItem[] }
  | { kind: 'sources'; sources: SourceRef[] }
  | { kind: 'tools'; calls: ToolCallTrace[] }
  /** With a title the options render as an "Action required" card; without one they are quick replies. */
  | { kind: 'options'; options: ChoiceOption[]; title?: string }
  | { kind: 'result'; title: string; description: string }
  | { kind: 'actions'; actions: ActionButton[] }
  | { kind: 'preview'; preview: PreviewPayload; status: 'pending' | 'committed' | 'cancelled' | 'superseded' }
  | { kind: 'confirm'; confirm: ConfirmPayload; status: 'pending' | 'confirmed' | 'cancelled' }
  | { kind: 'steps'; title: string; steps: ChainStep[] }
  | { kind: 'approaches'; approaches: CoachApproachCard[] }
  | { kind: 'plan'; title: string; steps: string[] }
  | { kind: 'resources' }
  | { kind: 'nudge'; nudgeId: string; trigger: NudgeTriggerType; headline: string }
  | { kind: 'session-feedback'; rating?: 'up' | 'down'; flagged?: boolean }

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  blocks: AgentBlock[]
  createdAt: string
  /** Which engine answered. Both share one conversation. */
  surface?: AgentSurface
  thinking?: string[]
  /** Heading shown while the steps are running. */
  working?: string
  /** The request to run again. Only set on replies that changed nothing. */
  regenerate?: string
  feedback?: 'up' | 'down'
  flagged?: boolean
}

/* --------------------------- Question flow ---------------------------- */

export type FlowQuestionId = 'name' | 'survey' | 'widgets'

export type FlowAnswer = { label: string; value: string; other?: boolean }

export type FlowQuestion = {
  id: FlowQuestionId
  prompt: string
  options: FlowAnswer[]
  allowOther: boolean
  otherPlaceholder?: string
}

/** Guided questions docked above the composer until the user confirms. */
export type QuestionFlow = {
  kind: 'create_dashboard'
  questions: FlowQuestion[]
  answers: Partial<Record<FlowQuestionId, FlowAnswer>>
  index: number
  collapsed: boolean
  shareWith?: string
  exportAs?: 'pptx' | 'pdf'
}

/** What the simulated model loop returns for one user turn. */
export type AgentTurn = {
  thinking: string[]
  working?: string
  flow?: QuestionFlow
  blocks: AgentBlock[]
  effects?: AgentEffect[]
  chain?: { title: string; steps: ChainStep[]; successText?: string }
}

export type AgentEffect =
  | { kind: 'navigate'; href: string }
  | { kind: 'toast'; variant: 'success' | 'error' | 'info'; message: string }
  | { kind: 'command'; command: ExAgentCommand }

/* ------------------------------ Memory ------------------------------ */

export type AgentMemory = {
  lastDashboardId?: string
  lastWidgetId?: string
  lastTopicId?: string
  lastDeploymentId?: string
  pendingPreviewMessageId?: string
  pendingPreview?: PreviewPayload
  csvAttempts: number
}

export type CoachStage = 'pick' | 'diagnose' | 'propose' | 'refine' | 'handoff' | 'done' | 'ended'

export type CoachMemory = {
  sessionId: string
  topicId?: CoachTopicId
  stage: CoachStage
  questionIndex: number
  answers: string[]
  chosenApproachIds: string[]
  steps: { name: string; description: string }[]
  nudgeId?: string
  nudgeTrigger?: NudgeTriggerType
  groundingLine?: string
  groundingDriver?: string
  groundingTopic?: string
  initiativeId?: string
  startedAt: string
}

export type NudgeStatus = 'unread' | 'read' | 'dismissed' | 'snoozed' | 'rate_limited'

export type Nudge = {
  id: string
  trigger: NudgeTriggerType
  dedupeKey: string
  headline: string
  message: string
  cta: string
  priority: number
  status: NudgeStatus
  generatedAt: string
  sentAt?: string
  snoozedUntil?: string
  channels: Array<'portal' | 'email'>
  holdReason?: string
  context: Record<string, string | number>
  emailOpened?: boolean
}

export type NudgePreferences = {
  channel: 'both' | 'portal' | 'email' | 'off'
  emailUnsubscribed: boolean
}

export type AuditEntry = {
  id: string
  at: string
  userId: string
  userName: string
  surface: AgentSurface | 'nudge'
  tool: string
  category: ToolCategory | 'nudge' | 'session' | 'fallback'
  params: Record<string, unknown>
  status: 'success' | 'error' | 'permission_denied' | 'cancelled' | 'unknown_intent' | 'sent' | 'rate_limited'
  message: string
  deepLink?: string
  latencyMs: number
  tokensIn: number
  tokensOut: number
}
