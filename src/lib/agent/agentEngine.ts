import { mockENPSData, mockTextAnalysisData } from '@/data/mock/analyticsData'
import { DASHBOARD_FILTER_FIELDS } from '@/data/mock/dashboardFilterFields'
import {
  AGENT_DEPLOYMENTS,
  AGENT_MANUAL_PATHS,
  EX_AGENT_TOOL_BY_NAME,
  EX_AGENT_TOOLS,
  EXTERNAL_SHARE_APPROVER,
  SHARE_GROUPS,
  TOOL_STEP_LABELS,
  WIDGET_ALIASES,
  WIDGET_LABELS,
  type ToolName,
} from '@/data/mock/exAgent'
import { logAudit } from '@/lib/agent/audit'
import { getSkipDestructiveConfirm } from '@/lib/agent/confirmPrefs'
import { buildDashboardFlow, flowToPreview } from '@/lib/agent/questionFlow'
import {
  dashboardNameTaken,
  deploymentById,
  executeTool,
  findDashboardWithWidget,
  findTopic,
  getShares,
  readAllTabWidgets,
} from '@/lib/agent/tools'
import type {
  AgentBlock,
  AgentEffect,
  AgentMemory,
  AgentPageContext,
  AgentTurn,
  ChainStep,
  ConfirmPayload,
  FlowAnswer,
  FlowQuestionId,
  PageWidget,
  PreviewPayload,
  QuestionFlow,
  SourceRef,
  ToolCallTrace,
  ToolResult,
} from '@/lib/agent/types'
import { getDashboardById } from '@/lib/mockDb'
import { loadVisibleDashboards } from '@/lib/visibleDashboards'
import { getDashboardFilterFields } from '@/lib/portalAccess'
import type { ActiveFilter, WidgetType } from '@/types'

export const EMPTY_AGENT_MEMORY: AgentMemory = { csvAttempts: 0 }

/* ------------------------------------------------------------------ */
/* Parsing helpers                                                     */
/* ------------------------------------------------------------------ */

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^\w\s&+/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function has(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(needle))
}

function hasWord(text: string, words: string[]) {
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(text))
}

function traceId() {
  return `call_${Math.random().toString(36).slice(2, 10)}`
}

export function detectWidgetTypes(text: string): WidgetType[] {
  let remaining = ` ${normalize(text)} `
  const found: WidgetType[] = []
  const entries = WIDGET_ALIASES.flatMap((entry) => entry.aliases.map((alias) => ({ type: entry.type, alias })))
    .sort((a, b) => b.alias.length - a.alias.length)
  for (const { type, alias } of entries) {
    const pattern = new RegExp(`\\b${alias.replace(/[&+]/g, '\\$&')}\\b`)
    if (pattern.test(remaining)) {
      if (!found.includes(type)) found.push(type)
      remaining = remaining.replace(pattern, ' ')
    }
  }
  return found
}

function detectDeployment(text: string): string | null {
  const t = normalize(text)
  const sorted = [...AGENT_DEPLOYMENTS].sort((a, b) => b.name.length - a.name.length)
  const exact = sorted.find((deployment) => t.includes(deployment.name.toLowerCase()))
  if (exact) return exact.id
  if (has(t, ['workplace', 'culture survey'])) return 'dep_workplace_culture'
  if (has(t, ['q1 pulse', 'q1'])) return 'dep_q1_pulse'
  if (has(t, ['annual'])) return 'dep_annual_2025'
  if (has(t, ['exit'])) return 'dep_exit'
  if (has(t, ['onboarding d90', 'd90'])) return 'dep_onboarding_d90'
  if (has(t, ['onboarding', 'd30'])) return 'dep_onboarding_d30'
  if (has(t, ['enps q2', 'q2 2025'])) return 'dep_enps_q2'
  return null
}

function mentionsUnknownSurvey(text: string): string | null {
  const match = text.match(/\b(?:for|from|on)\s+(?:the\s+)?([A-Z0-9][\w-]*(?:\s+[A-Z0-9][\w-]*){0,4})/)
  if (!match) return null
  const candidate = match[1].replace(/\s+(with|and|then|dashboard|survey)$/i, '').trim()
  if (/^(this|the|my|all|it|engineering|hr|sales)$/i.test(candidate)) return null
  return candidate
}

function extractName(original: string): string | null {
  const patterns = [
    /(?:called|named|titled|name it|call it)\s+["“']?(.+?)["”']?(?:\s+(?:with|and then|then|and share|for the)\b|[.?!]?$)/i,
    /\bto\s+["“'](.+?)["”']/i,
  ]
  for (const pattern of patterns) {
    const match = original.match(pattern)
    if (match?.[1]) return match[1].trim().replace(/[.?!]$/, '')
  }
  return null
}

function extractRenameTarget(original: string): string | null {
  const match = original.match(/\b(?:rename|change the name of|call)\b.*?\bto\s+["“']?(.+?)["”']?[.?!]?$/i)
  if (match?.[1]) return match[1].trim()
  return extractName(original)
}

function namedDashboard(text: string): { id: string; name: string } | null {
  const t = normalize(text)
  const named = loadVisibleDashboards()
    .sort((a, b) => b.name.length - a.name.length)
    .find((dashboard) => {
      // Whole words only, so "latest" doesn't match a dashboard called "test".
      const name = normalize(dashboard.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return name.length > 0 && new RegExp(`(^|\\W)${name}($|\\W)`).test(t)
    })
  return named ? { id: named.id, name: named.name } : null
}

/** Text with dashboard names, quoted names, and rename targets removed, so they aren't read as widget types. */
function widgetScanText(original: string): string {
  let scan = original.replace(/["“'][^"”']*["”']/g, ' ')
  scan = scan.replace(/\b(rename|call)\b(.*?)\bto\b.*$/i, '$1$2')
  scan = scan.replace(/\b(called|named|titled|call it|name it)\b.*$/i, ' ')
  const named = namedDashboard(scan)
  if (named) scan = normalize(scan).replace(normalize(named.name), ' ')
  return scan
}

function resolveDashboard(text: string, ctx: AgentPageContext, memory: AgentMemory): { id: string; name: string } | null {
  const t = normalize(text)
  const named = namedDashboard(text)
  if (named) return named
  if (ctx.dashboardId && (has(t, ['this', 'current', 'here']) || !memory.lastDashboardId)) {
    return { id: ctx.dashboardId, name: ctx.dashboardName ?? 'this dashboard' }
  }
  const fallbackId = memory.lastDashboardId ?? ctx.dashboardId
  if (fallbackId && hasWord(t, ['it', 'that', 'this'])) {
    const dashboard = getDashboardById(fallbackId)
    if (dashboard) return { id: dashboard.id, name: dashboard.name }
  }
  if (ctx.dashboardId) return { id: ctx.dashboardId, name: ctx.dashboardName ?? 'this dashboard' }
  return null
}

function pageWidgets(ctx: AgentPageContext, dashboardId?: string): PageWidget[] {
  if (dashboardId && dashboardId !== ctx.dashboardId) {
    const { tabs, widgets } = readAllTabWidgets(dashboardId)
    return tabs.flatMap((tab) => (widgets[tab.id] ?? []).map((widget) => ({ id: widget.id, type: widget.type, title: widget.title })))
  }
  return ctx.widgets ?? []
}

function resolveWidget(text: string, ctx: AgentPageContext, memory: AgentMemory, dashboardId?: string): PageWidget | null {
  const widgets = pageWidgets(ctx, dashboardId)
  const t = normalize(text)
  const byTitle = [...widgets].sort((a, b) => b.title.length - a.title.length).find((widget) => t.includes(normalize(widget.title)))
  if (byTitle) return byTitle
  const types = detectWidgetTypes(widgetScanText(text))
  if (types.length > 0) {
    const byType = widgets.find((widget) => widget.type === types[0])
    if (byType) return byType
  }
  if (memory.lastWidgetId && hasWord(t, ['it', 'that', 'this'])) {
    return widgets.find((widget) => widget.id === memory.lastWidgetId) ?? null
  }
  return null
}

function detectFilter(text: string): ActiveFilter | null {
  const t = ` ${normalize(text)} `
  for (const field of DASHBOARD_FILTER_FIELDS) {
    for (const value of field.values) {
      const v = normalize(value)
      if (v.length > 1 && new RegExp(`\\b${v.replace(/[<>]/g, '')}\\b`).test(t)) {
        return { fieldId: field.id, fieldLabel: field.label, value }
      }
    }
  }
  return null
}

function detectGroup(text: string): string | null {
  const t = normalize(text)
  const group = SHARE_GROUPS.find((item) => t.includes(item.toLowerCase()))
  if (group) return group
  if (has(t, ['leadership', 'hr leaders'])) return 'HR Leadership'
  if (has(t, ['managers'])) return 'People Managers'
  if (has(t, ['exec'])) return 'Executive Team'
  if (has(t, ['everyone', 'all employees', 'whole company'])) return 'All Employees'
  return null
}

function detectSentiment(text: string): 'negative' | 'neutral' | 'positive' | null {
  const t = normalize(text)
  if (has(t, ['negative', 'complain', 'concern', 'unhappy', 'frustrat'])) return 'negative'
  if (has(t, ['positive', 'praise', 'happy', 'strength', 'like most'])) return 'positive'
  if (has(t, ['neutral', 'mixed'])) return 'neutral'
  return null
}

/* ------------------------------------------------------------------ */
/* Block builders                                                      */
/* ------------------------------------------------------------------ */

function text(value: string): AgentBlock {
  return { kind: 'text', text: value }
}

function done(title: string, description: string): AgentBlock {
  return { kind: 'result', title, description }
}

function trace(name: ToolName, args: Record<string, unknown>, result: ToolResult | null, latencyMs?: number): ToolCallTrace {
  return {
    id: traceId(),
    name,
    category: EX_AGENT_TOOL_BY_NAME[name].category,
    arguments: args,
    status: result === null ? 'pending' : result.ok ? 'success' : result.error?.kind === 'permission_denied' ? 'permission_denied' : 'error',
    resultSummary: result === null ? 'Awaiting your confirmation' : result.ok ? result.summary : result.error?.message,
    latencyMs,
  }
}

function sourcesBlock(sources?: SourceRef[]): AgentBlock[] {
  return sources && sources.length > 0 ? [{ kind: 'sources', sources }] : []
}

function reloadEffects(ctx: AgentPageContext, dashboardId: string, tabId?: string): AgentEffect[] {
  if (ctx.dashboardId === dashboardId) return [{ kind: 'command', command: { type: 'reload-dashboard', dashboardId, tabId } }]
  if (ctx.pageType === 'dashboards') return [{ kind: 'command', command: { type: 'reload-dashboards' } }]
  return []
}

function run(name: ToolName, args: Record<string, unknown>, ctx: AgentPageContext) {
  const { result, latencyMs } = executeTool(name, args, { surface: 'agent', currentDashboardId: ctx.dashboardId })
  return { result, call: trace(name, args, result, latencyMs) }
}

function thinkingFor(...names: ToolName[]) {
  return ['Reading the page', ...names.map((name) => TOOL_STEP_LABELS[name])]
}

function fmtDelta(delta: number) {
  return delta > 0 ? `+${delta}` : `${delta}`
}

/* ------------------------------------------------------------------ */
/* Previews                                                            */
/* ------------------------------------------------------------------ */

function previewBlock(preview: PreviewPayload): AgentBlock {
  return { kind: 'preview', preview, status: 'pending' }
}

export function describePreview(preview: PreviewPayload): string {
  switch (preview.kind) {
    case 'create_dashboard': {
      const widgets = preview.widgets.map((type) => WIDGET_LABELS[type]).join(', ')
      const parts = [`I'll create a dashboard called **${preview.name}** on ${deploymentById(preview.deploymentId).name}`]
      parts.push(preview.widgets.length > 0 ? ` with ${preview.widgets.length} widget${preview.widgets.length === 1 ? '' : 's'}: ${widgets}.` : ' with an empty Overview tab.')
      if (preview.shareWith) parts.push(` Then I'll share it with ${preview.shareWith}.`)
      if (preview.exportAs) parts.push(` Then I'll export it as ${preview.exportAs.toUpperCase()}.`)
      return `${parts.join('')} Nothing is created until you click **Create** — edit anything first, or tell me what to change.`
    }
    case 'add_widget':
      return `I'll add ${preview.widgets.map((type) => `**${WIDGET_LABELS[type]}**`).join(' and ')} to **${preview.dashboardName}**, using ${deploymentById(preview.deploymentId).name} data. Review it below, then click **Create**.`
    case 'duplicate_dashboard':
      return `I'll copy **${preview.sourceName}** with all its tabs and widgets as **${preview.name}**. The copy will be private to you.`
    case 'duplicate_widget':
      return `I'll duplicate **${preview.widgetTitle}** on the same tab.`
    case 'add_tab':
      return `I'll add a tab called **${preview.name}** to **${preview.dashboardName}**.`
    case 'save_filter':
      return `I'll save the current filters on **${preview.dashboardName}** as a view called **${preview.name}**.`
    case 'create_initiative':
      return `Here's the initiative I'd create in Action planning.`
  }
}

function previewTurn(preview: PreviewPayload, tool: ToolName, _args: Record<string, unknown>): AgentTurn {
  return {
    thinking: thinkingFor(tool),
    // Preview only — no pending tool trace (that looked like an error before Create).
    blocks: [text(describePreview(preview)), previewBlock(preview)],
  }
}

function refinePreview(original: string, preview: PreviewPayload): PreviewPayload | null {
  const t = normalize(original)
  const name = extractName(original) ?? (has(t, ['rename it', 'change the name']) ? extractRenameTarget(original) : null)
  const deploymentId = detectDeployment(original)
  const widgets = detectWidgetTypes(widgetScanText(original))
  const removing = has(t, ['remove', 'without', 'drop', 'skip', 'no '])
  const countMatch = t.match(/\b(\d|one|two|three|four|five|six)\s+widgets?\b/)

  if (preview.kind === 'create_dashboard' || preview.kind === 'add_widget') {
    let nextWidgets = [...preview.widgets]
    if (widgets.length > 0) {
      nextWidgets = removing ? nextWidgets.filter((type) => !widgets.includes(type)) : [...new Set([...nextWidgets, ...widgets])]
    }
    if (countMatch) {
      const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }
      const target = Number.isNaN(Number(countMatch[1])) ? words[countMatch[1]] : Number(countMatch[1])
      const pool: WidgetType[] = ['scorecard', 'text_analysis', 'enps', 'response_rate', 'heatmap', 'driver_analysis', 'time_trend']
      while (nextWidgets.length < target) {
        const nextType = pool.find((type) => !nextWidgets.includes(type))
        if (!nextType) break
        nextWidgets.push(nextType)
      }
      nextWidgets = nextWidgets.slice(0, target)
    }
    if (preview.kind === 'create_dashboard') {
      const changed = name || deploymentId || widgets.length > 0 || countMatch || has(t, ['share', 'export'])
      if (!changed) return null
      return {
        ...preview,
        name: name ?? preview.name,
        deploymentId: deploymentId ?? preview.deploymentId,
        widgets: nextWidgets,
        shareWith: has(t, ['share']) ? detectGroup(original) ?? 'HR Leadership' : preview.shareWith,
        exportAs: has(t, ['export']) ? (has(t, ['pdf']) ? 'pdf' : 'pptx') : preview.exportAs,
      }
    }
    const sentiment = has(t, ['sentiment']) ? !has(t, ['no sentiment', 'without sentiment', 'turn off']) : preview.showSentiment
    if (!deploymentId && widgets.length === 0 && !countMatch && sentiment === preview.showSentiment) return null
    return { ...preview, deploymentId: deploymentId ?? preview.deploymentId, widgets: nextWidgets.length > 0 ? nextWidgets : preview.widgets, showSentiment: sentiment }
  }
  if ((preview.kind === 'duplicate_dashboard' || preview.kind === 'add_tab' || preview.kind === 'save_filter') && name) {
    return { ...preview, name }
  }
  if (preview.kind === 'duplicate_widget' && name) return { ...preview, title: name }
  return null
}

/* ------------------------------------------------------------------ */
/* Guided questions                                                    */
/* ------------------------------------------------------------------ */

/** Turns text typed into "Other" into an answer, or explains why it can't be used. */
export function resolveOtherAnswer(questionId: FlowQuestionId, value: string): { answer?: FlowAnswer; error?: string } {
  const label = value.trim()
  if (questionId === 'widgets') {
    const types = detectWidgetTypes(label)
    if (types.length === 0) return { error: 'I don’t recognise that widget. Try eNPS, heatmap, or text analysis.' }
    return { answer: { label: types.map((type) => WIDGET_LABELS[type]).join(', '), value: types.join(','), other: true } }
  }
  if (dashboardNameTaken(label)) return { error: 'That name is already in use. Try another one.' }
  return { answer: { label, value: label, other: true } }
}

/** Applies something typed while the questions are open, such as "also share it with managers". */
export function applyFlowDetail(original: string, flow: QuestionFlow): { flow: QuestionFlow; reply: string } | null {
  const before = flowToPreview(flow)
  const after = refinePreview(original, before)
  if (!after || after.kind !== 'create_dashboard') return null

  const answers = { ...flow.answers }
  const changes: string[] = []
  if (after.name !== before.name) {
    answers.name = { label: after.name, value: after.name, other: true }
    changes.push(`name it **${after.name}**`)
  }
  if (after.deploymentId !== before.deploymentId) {
    answers.survey = { label: deploymentById(after.deploymentId).name, value: after.deploymentId }
    changes.push(`use **${deploymentById(after.deploymentId).name}**`)
  }
  if (after.widgets.join(',') !== before.widgets.join(',')) {
    const label = after.widgets.map((type) => WIDGET_LABELS[type]).join(', ') || 'No widgets'
    answers.widgets = { label, value: after.widgets.join(','), other: true }
    changes.push(after.widgets.length > 0 ? `show **${label}**` : 'start with a blank dashboard')
  }
  if (after.shareWith && after.shareWith !== before.shareWith) changes.push(`share it with **${after.shareWith}**`)
  if (after.exportAs && after.exportAs !== before.exportAs) changes.push(`export it as ${after.exportAs.toUpperCase()}`)
  if (changes.length === 0) return null

  return {
    flow: { ...flow, answers, shareWith: after.shareWith, exportAs: after.exportAs },
    reply: `Got it. I'll ${changes.join(' and ')}.`,
  }
}

/* ------------------------------------------------------------------ */
/* Main intent router (simulated model + function calling)             */
/* ------------------------------------------------------------------ */

function capabilitiesTurn(): AgentTurn {
  const groups = ['Dashboards', 'Widgets', 'Filters + tabs', 'Exports', 'Data read'] as const
  const lines = groups.map((group) => {
    const tools = EX_AGENT_TOOLS.filter((tool) => tool.group === group)
    return `• **${group}** — ${tools.map((tool) => tool.description.replace(/^(Creates|Renames|Copies|Deletes|Shares|Sets|Adds|Removes|Changes|Moves|Summarises|Applies|Saves|Clears|Exports|Returns)\s/, (m) => m.toLowerCase())).slice(0, 3).join('; ')}`
  })
  return {
    thinking: ['Reading page context'],
    blocks: [
      text(
        [
          'I can run portal actions for you in plain language, using the page, dashboard, and filters you’re on.',
          '',
          ...lines,
          '',
          'I check with you before I create or delete anything.',
          'I can also coach you through a people situation, like giving feedback or preparing a team meeting.',
        ].join('\n'),
      ),
    ],
  }
}

function fallbackTurn(original: string): AgentTurn {
  const t = normalize(original)
  const manual = AGENT_MANUAL_PATHS.find((path) => has(t, path.keywords))
  logAudit({
    surface: 'agent',
    tool: 'unknown_intent',
    category: 'fallback',
    params: { message: original },
    status: 'unknown_intent',
    message: manual ? `Out of scope — manual path ${manual.path}` : 'No matching tool — logged for roadmap',
    latencyMs: 240,
  })
  if (manual) {
    return {
      thinking: ['Reading page context', 'Matching request to tools'],
      blocks: [
        text(`I can't do that yet. To do it yourself: **${manual.path}**. Want me to open that page for you?`),
        { kind: 'actions', actions: [{ kind: 'navigate', label: `Open ${manual.label}`, href: manual.href, primary: true }] },
      ],
    }
  }
  return {
    thinking: ['Reading page context', 'Matching request to tools'],
    blocks: [
      text(
        "I can't do that yet — it doesn't match any of my portal actions, so I've logged it for the roadmap. I can create and edit dashboards, widgets, tabs and filters, share and export, or answer questions about response rates, topics, sentiment, and drivers.",
      ),
      { kind: 'options', options: [{ label: 'What can you do?', send: 'What can you do?' }] },
    ],
  }
}

/** These act on what is open on screen, so the dashboard has to be opened first. */
const NEEDS_OPEN_DASHBOARD = ['filter', 'clear filters', 'save a filter', 'rename a tab']

function askForDashboard(action: string, original: string): AgentTurn {
  const dashboards = loadVisibleDashboards().slice(0, 4)
  if (NEEDS_OPEN_DASHBOARD.includes(action)) {
    return {
      thinking: ['Reading the page'],
      blocks: [
        text(`Open a dashboard first, then ask me to ${action} again.`),
        { kind: 'actions', actions: dashboards.slice(0, 3).map((dashboard) => ({ kind: 'navigate' as const, label: dashboard.name, href: `/lifecycle/analytics/${dashboard.id}` })) },
      ],
    }
  }
  const request = original.trim().replace(/[.?!]+$/, '')
  const newName = action === 'rename' ? extractRenameTarget(original) : null
  return {
    thinking: ['Reading the page'],
    blocks: [
      {
        kind: 'options',
        title: 'Which dashboard do you mean?',
        options: dashboards.map((dashboard) => ({
          label: dashboard.name,
          send: newName ? `Rename ${dashboard.name} to ${newName}` : `${request} on ${dashboard.name}`,
        })),
      },
    ],
  }
}

export function runAgentTurn(original: string, ctx: AgentPageContext, memory: AgentMemory): { turn: AgentTurn; memory: AgentMemory } {
  const t = normalize(original)
  let mem: AgentMemory = { ...memory }
  const needDashboardTurn = (action: string) => askForDashboard(action, original)

  if (!t) return { turn: { thinking: [], blocks: [text('What would you like me to do?')] }, memory: mem }

  /* Refining a pending preview ("actually make it 5 widgets") */
  if (
    mem.pendingPreview &&
    (has(t, ['actually', 'instead', 'make it', 'also add', ' too', 'rename it', 'call it', 'change the', 'without', 'use ', 'skip', 'drop the']) ||
      /^(and|plus|with|also|add|remove)\b/.test(t))
  ) {
    const refined = refinePreview(original, mem.pendingPreview)
    if (refined) {
      mem = { ...mem, pendingPreview: refined }
      return {
        turn: {
          thinking: ['Updating the preview'],
          blocks: [text(`Updated. ${describePreview(refined)}`), previewBlock(refined)],
        },
        memory: mem,
      }
    }
  }

  if (has(t, ['who said', 'who wrote', 'which employee', 'name the person', 'who complained'])) {
    return {
      turn: {
        thinking: ['Checking confidentiality rules'],
        blocks: [text("I can't identify individual respondents — comments are anonymous and I only show de-identified, aggregated data (segments under 5 responses are hidden). I can show quotes for a topic instead.")],
      },
      memory: mem,
    }
  }

  if (has(t, ['what can you', 'help', 'capabilit', 'what do you do'])) return { turn: capabilitiesTurn(), memory: mem }

  if (/^(hi|hello|hey|thanks|thank you|cheers)\b/.test(t) && t.split(' ').length <= 4) {
    return {
      turn: {
        thinking: [],
        blocks: [text(t.startsWith('thank') ? 'Anytime. Anything else on this page?' : `Hi! You're on **${ctx.dashboardName ?? ctx.pageLabel}**. What would you like to do?`)],
      },
      memory: mem,
    }
  }

  /* Exports */
  if (has(t, ['export', 'download']) && has(t, ['ppt', 'powerpoint', 'deck', 'slides', 'pdf', 'csv', 'excel', 'spreadsheet'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('export'), memory: mem }
    const format: 'pdf' | 'pptx' | 'csv' = has(t, ['pdf']) ? 'pdf' : has(t, ['csv', 'excel', 'spreadsheet']) ? 'csv' : 'pptx'
    const tool: ToolName = format === 'pdf' ? 'export_pdf' : format === 'csv' ? 'export_csv' : 'export_pptx'
    const attempt = format === 'csv' ? mem.csvAttempts + 1 : 1
    if (format === 'csv') mem = { ...mem, csvAttempts: attempt }
    const args = { dashboard_id: dashboard.id, tab_id: ctx.tabId, tab_name: ctx.tabName ?? 'Overview', ...(format === 'csv' ? { attempt } : {}) }
    const { result, call } = run(tool, args, ctx)
    mem.lastDashboardId = dashboard.id
    if (!result.ok && result.error?.kind === 'timeout') {
      return {
        turn: {
          thinking: thinkingFor(tool),
          blocks: [
            text(`I couldn't finish the export — ${result.error.message}. This usually clears on a second try.`),
            { kind: 'tools', calls: [call] },
            { kind: 'actions', actions: [{ kind: 'retry', label: 'Retry export', send: original }] },
          ],
        },
        memory: mem,
      }
    }
    const fileName = String(result.data?.file_name ?? `export.${format}`)
    return {
      turn: {
        thinking: thinkingFor(tool),
        blocks: [
          text(`Your ${format.toUpperCase()} of **${dashboard.name} → ${ctx.tabName ?? 'Overview'}** is ready${ctx.filters && ctx.filters.length > 0 ? `, with ${ctx.filters.length} filter${ctx.filters.length === 1 ? '' : 's'} applied` : ''}.`),
          { kind: 'tools', calls: [call] },
          { kind: 'actions', actions: [{ kind: 'export-download', label: `Download ${fileName}`, format, fileName }] },
        ],
      },
      memory: mem,
    }
  }

  const scanTypes = detectWidgetTypes(widgetScanText(original))

  /* Delete dashboard (destructive) */
  if (hasWord(t, ['delete', 'remove', 'trash']) && (has(t, ['dashboard']) || namedDashboard(original)) && !has(t, ['widget']) && scanTypes.length === 0) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('delete'), memory: mem }
    const { tabs, widgets } = readAllTabWidgets(dashboard.id)
    const widgetCount = tabs.reduce((sum, tab) => sum + (widgets[tab.id]?.length ?? 0), 0)
    const confirm: ConfirmPayload = { kind: 'delete_dashboard', dashboardId: dashboard.id, dashboardName: dashboard.name, widgetCount, shareCount: getShares(dashboard.id).length }
    mem.lastDashboardId = dashboard.id
    if (getSkipDestructiveConfirm()) {
      return resolveConfirm(confirm, true, ctx, mem)
    }
    return {
      turn: {
        thinking: thinkingFor('delete_dashboard'),
        blocks: [{ kind: 'confirm', confirm, status: 'pending' }],
      },
      memory: mem,
    }
  }

  /* Remove widget (destructive) */
  if (hasWord(t, ['remove', 'delete']) && (has(t, ['widget']) || scanTypes.length > 0 || hasWord(t, ['it']))) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('remove a widget'), memory: mem }
    const widget = resolveWidget(original, ctx, mem, dashboard.id)
    if (!widget) {
      const widgets = pageWidgets(ctx, dashboard.id)
      return {
        turn: {
          thinking: ['Reading page context'],
          blocks: [
            ...(widgets.length > 0 ? [] : [text(`**${dashboard.name}** has no widgets on this tab.`)]),
            ...(widgets.length > 0 ? [{ kind: 'options' as const, title: `Which widget should I remove from ${dashboard.name}?`, options: widgets.slice(0, 5).map((item) => ({ label: item.title, send: `Remove the ${item.title} widget` })) }] : []),
          ],
        },
        memory: mem,
      }
    }
    mem = { ...mem, lastDashboardId: dashboard.id, lastWidgetId: widget.id }
    const confirm: ConfirmPayload = {
      kind: 'remove_widget',
      dashboardId: dashboard.id,
      widgetId: widget.id,
      widgetTitle: widget.title,
      dashboardName: dashboard.name,
    }
    if (getSkipDestructiveConfirm()) {
      return resolveConfirm(confirm, true, ctx, mem)
    }
    return {
      turn: {
        thinking: thinkingFor('remove_widget'),
        blocks: [{ kind: 'confirm', confirm, status: 'pending' }],
      },
      memory: mem,
    }
  }

  /* Create dashboard (+ chain) */
  if (has(t, ['create', 'generate', 'new', 'build', 'make', 'set up']) && has(t, ['dashboard']) && !has(t, ['duplicate', 'copy', 'clone'])) {
    const deploymentId = detectDeployment(original)
    if (!deploymentId || scanTypes.length === 0) {
      const period = original.match(/\bQ[1-4]\b/i)?.[0].toUpperCase() ?? null
      const unknown = deploymentId ? null : mentionsUnknownSurvey(original)
      const unknownSurvey = unknown && !/^(Q[1-4]|\d{4})\b/i.test(unknown) ? unknown : null
      const target = deploymentId ? ` for ${deploymentById(deploymentId).name}` : period ? ` for ${period}` : ''
      return {
        turn: {
          working: 'I am working to generate a new dashboard',
          thinking: ['Reading your request', 'Looking up your surveys', 'Checking dashboard names already in use', 'Preparing a few questions'],
          blocks: [
            text(
              unknownSurvey
                ? `I couldn't find a survey called “${unknownSurvey}”, so I'll ask which one to use.`
                : `Perfect, I will generate a new dashboard${target}`,
            ),
          ],
          flow: buildDashboardFlow({
            period: deploymentId ? null : period,
            name: extractName(original),
            deploymentId,
            widgets: scanTypes,
            shareWith: has(t, ['share']) ? detectGroup(original) ?? 'HR Leadership' : undefined,
            exportAs: has(t, ['export']) ? (has(t, ['pdf']) ? 'pdf' : 'pptx') : undefined,
          }),
        },
        memory: { ...mem, pendingPreview: undefined, lastDeploymentId: deploymentId ?? mem.lastDeploymentId },
      }
    }
    const deployment = deploymentById(deploymentId)
    let name = extractName(original) ?? `${deployment.name} Results`
    if (dashboardNameTaken(name)) name = `${name} ${new Date().getFullYear()}`
    const preview: PreviewPayload = {
      kind: 'create_dashboard',
      name,
      deploymentId,
      widgets: scanTypes,
      shareWith: has(t, ['share']) ? detectGroup(original) ?? 'HR Leadership' : undefined,
      exportAs: has(t, ['export']) ? (has(t, ['pdf']) ? 'pdf' : 'pptx') : undefined,
    }
    mem = { ...mem, pendingPreview: preview, lastDeploymentId: deploymentId }
    return { turn: previewTurn(preview, 'create_dashboard', { name, deployment_id: deploymentId, widget_ids: preview.widgets }), memory: mem }
  }

  /* Duplicate dashboard or widget */
  if (has(t, ['duplicate', 'copy', 'clone'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('duplicate'), memory: mem }
    const widget = has(t, ['widget']) || (scanTypes.length > 0 && !has(t, ['dashboard'])) ? resolveWidget(original, ctx, mem, dashboard.id) : null
    if (widget) {
      const preview: PreviewPayload = { kind: 'duplicate_widget', dashboardId: dashboard.id, widgetId: widget.id, widgetTitle: widget.title, title: `${widget.title} (Copy)` }
      mem = { ...mem, pendingPreview: preview, lastWidgetId: widget.id, lastDashboardId: dashboard.id }
      return { turn: previewTurn(preview, 'duplicate_widget', { dashboard_id: dashboard.id, widget_id: widget.id }), memory: mem }
    }
    const name = extractName(original) ?? `${dashboard.name} (Copy)`
    const preview: PreviewPayload = { kind: 'duplicate_dashboard', sourceId: dashboard.id, sourceName: dashboard.name, name }
    mem = { ...mem, pendingPreview: preview, lastDashboardId: dashboard.id }
    return { turn: previewTurn(preview, 'duplicate_dashboard', { dashboard_id: dashboard.id, name }), memory: mem }
  }

  /* Share */
  if (hasWord(t, ['share', 'shared'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('share'), memory: mem }
    mem.lastDashboardId = dashboard.id
    const external = has(t, ['external', 'outside', 'public', 'client', 'vendor', 'partner', 'gmail', 'consultant'])
    const group = detectGroup(original)
    if (!external && !group) {
      return {
        turn: {
          thinking: ['Reading page context', 'Looking up share groups'],
          blocks: [
            { kind: 'options', title: `Who should I share ${dashboard.name} with?`, options: SHARE_GROUPS.slice(0, 4).map((item) => ({ label: item, send: `Share ${dashboard.name} with ${item}` })) },
          ],
        },
        memory: mem,
      }
    }
    const args = external ? { dashboard_id: dashboard.id, external: true } : { dashboard_id: dashboard.id, group }
    const { result, call } = run('share_dashboard', args, ctx)
    if (!result.ok && result.error?.kind === 'permission_denied') {
      return {
        turn: {
          thinking: thinkingFor('share_dashboard'),
          blocks: [
            text(`${result.error.message}. Want me to flag this request to ${EXTERNAL_SHARE_APPROVER.name.split(' ')[0]}?`),
            { kind: 'tools', calls: [call] },
            {
              kind: 'actions',
              actions: [{ kind: 'flag', label: `Flag to ${EXTERNAL_SHARE_APPROVER.name.split(' ')[0]}`, to: EXTERNAL_SHARE_APPROVER.name }],
            },
            { kind: 'options', options: [{ label: 'Share with HR Leadership instead', send: `Share ${dashboard.name} with HR Leadership` }] },
          ],
        },
        memory: mem,
      }
    }
    const sharedWith = (result.data?.shared_with as string[] | undefined) ?? []
    return {
      turn: {
        thinking: thinkingFor('share_dashboard'),
        blocks: [
          done('Shared dashboard', `**${dashboard.name}** is now shared with **${group}**.${sharedWith.length > 1 ? ` It's shared with ${sharedWith.length} groups in total: ${sharedWith.join(', ')}.` : ''}`),
          { kind: 'tools', calls: [call] },
          { kind: 'actions', actions: [{ kind: 'navigate', label: 'Open dashboard', href: `/lifecycle/analytics/${dashboard.id}` }] },
        ],
        effects: reloadEffects(ctx, dashboard.id),
      },
      memory: mem,
    }
  }

  /* Tabs */
  if (has(t, ['tab']) && hasWord(t, ['rename', 'call'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    const name = extractRenameTarget(original)
    if (!dashboard || !ctx.tabId) return { turn: needDashboardTurn('rename a tab'), memory: mem }
    if (!name) return { turn: { thinking: [], blocks: [text(`What should I rename the **${ctx.tabName}** tab to?`)] }, memory: mem }
    const { result, call } = run('rename_tab', { dashboard_id: dashboard.id, tab_id: ctx.tabId, name }, ctx)
    return {
      turn: {
        thinking: thinkingFor('rename_tab'),
        blocks: [result.ok ? done('Renamed tab', `**${ctx.tabName}** is now called **${name}**.`) : text(`I couldn't rename the tab — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
        effects: result.ok ? reloadEffects(ctx, dashboard.id, ctx.tabId) : [],
      },
      memory: mem,
    }
  }
  if (has(t, ['tab']) && has(t, ['add', 'new', 'create'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('add a tab'), memory: mem }
    const preview: PreviewPayload = { kind: 'add_tab', dashboardId: dashboard.id, dashboardName: dashboard.name, name: extractName(original) ?? 'New tab' }
    mem = { ...mem, pendingPreview: preview, lastDashboardId: dashboard.id }
    return { turn: previewTurn(preview, 'add_tab', { dashboard_id: dashboard.id, name: preview.name }), memory: mem }
  }

  /* Rename dashboard */
  if (hasWord(t, ['rename']) && !has(t, ['widget']) && scanTypes.length === 0) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('rename'), memory: mem }
    const name = extractRenameTarget(original)
    if (!name) return { turn: { thinking: [], blocks: [text(`What should I rename **${dashboard.name}** to?`)] }, memory: mem }
    const { result, call } = run('rename_dashboard', { dashboard_id: dashboard.id, name }, ctx)
    mem.lastDashboardId = dashboard.id
    return {
      turn: {
        thinking: thinkingFor('rename_dashboard'),
        blocks: result.ok
          ? [done('Renamed dashboard', `**${dashboard.name}** is now called **${name}**.`), { kind: 'tools', calls: [call] }]
          : [
              text(`I couldn't rename the dashboard — ${result.error?.message}. Try a different name?`),
              { kind: 'tools', calls: [call] },
              { kind: 'options', options: [{ label: `Use “${name} 2”`, send: `Rename ${dashboard.name} to ${name} 2` }] },
            ],
        effects: result.ok ? reloadEffects(ctx, dashboard.id) : [],
      },
      memory: mem,
    }
  }

  /* Filters */
  if (has(t, ['clear', 'remove all', 'reset']) && has(t, ['filter'])) {
    if (!ctx.dashboardId) return { turn: needDashboardTurn('clear filters'), memory: mem }
    const { call } = run('clear_filters', { dashboard_id: ctx.dashboardId }, ctx)
    return {
      turn: {
        thinking: thinkingFor('clear_filters'),
        blocks: [text(ctx.filters && ctx.filters.length > 0 ? `Cleared ${ctx.filters.length} filter${ctx.filters.length === 1 ? '' : 's'} — you're seeing everyone again.` : 'There were no filters applied, so nothing changed.'), { kind: 'tools', calls: [call] }],
        effects: [{ kind: 'command', command: { type: 'clear-filters', dashboardId: ctx.dashboardId } }],
      },
      memory: mem,
    }
  }
  if (has(t, ['save']) && has(t, ['filter', 'view'])) {
    if (!ctx.dashboardId) return { turn: needDashboardTurn('save a filter'), memory: mem }
    if (!ctx.filters || ctx.filters.length === 0) {
      return { turn: { thinking: ['Reading page context'], blocks: [text('There are no filters applied on this dashboard yet. Apply one first — for example “Filter this to Engineering only”.')] }, memory: mem }
    }
    const preview: PreviewPayload = { kind: 'save_filter', dashboardId: ctx.dashboardId, dashboardName: ctx.dashboardName ?? 'this dashboard', name: extractName(original) ?? original.match(/\bas\s+["“']?(.+?)["”']?$/i)?.[1] ?? 'Saved view', filters: ctx.filters }
    mem = { ...mem, pendingPreview: preview }
    return { turn: previewTurn(preview, 'save_filter', { dashboard_id: ctx.dashboardId, name: preview.name, filters: ctx.filters }), memory: mem }
  }
  if (has(t, ['filter']) && has(t, ['allow', 'only let', 'restrict', 'which filters', 'available filters'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('set allowed filters'), memory: mem }
    const ids = DASHBOARD_FILTER_FIELDS.filter((field) => t.includes(field.label.toLowerCase())).map((field) => field.id)
    if (ids.length === 0) {
      return { turn: { thinking: [], blocks: [text('Which filters should viewers be able to use?'), { kind: 'options', options: [{ label: 'Department and Location', send: 'Only allow Department and Location filters on this dashboard' }, { label: 'All filters', send: 'Allow Department, Location, Level and Tenure filters on this dashboard' }] }] }, memory: mem }
    }
    const { result, call } = run('set_dashboard_filters', { dashboard_id: dashboard.id, allowed_filter_ids: ids }, ctx)
    const labels = DASHBOARD_FILTER_FIELDS.filter((field) => ids.includes(field.id)).map((field) => field.label)
    return {
      turn: {
        thinking: thinkingFor('set_dashboard_filters'),
        blocks: [text(result.ok ? `Viewers of **${dashboard.name}** can now filter by ${labels.join(' and ')} only.` : `I couldn't update the filters — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
        effects: result.ok ? reloadEffects(ctx, dashboard.id) : [],
      },
      memory: mem,
    }
  }
  const filter = detectFilter(original)
  if (filter && has(t, ['filter', 'only', 'just', 'narrow', 'limit', 'focus on']) && !has(t, ['saying', 'comment', 'quote', 'topic', 'sentiment'])) {
    if (!ctx.dashboardId) return { turn: needDashboardTurn('filter'), memory: mem }
    const dashboard = getDashboardById(ctx.dashboardId)
    const allowed = getDashboardFilterFields(dashboard)
    if (!allowed.some((field) => field.id === filter.fieldId)) {
      return {
        turn: {
          thinking: ['Reading page context', 'Checking allowed filters'],
          blocks: [text(`${filter.fieldLabel} isn't an allowed filter on **${ctx.dashboardName}**. Allowed: ${allowed.map((field) => field.label).join(', ') || 'none'}.`)],
        },
        memory: mem,
      }
    }
    const { call } = run('apply_filter', { dashboard_id: ctx.dashboardId, field: filter.fieldId, field_label: filter.fieldLabel, value: filter.value }, ctx)
    const others = (ctx.filters ?? []).filter((item) => item.fieldId !== filter.fieldId)
    return {
      turn: {
        thinking: thinkingFor('apply_filter'),
        blocks: [
          text(`Filtered **${ctx.dashboardName}** to **${filter.fieldLabel}: ${filter.value}**. Every widget on the tab now shows that group only. Groups under 5 responses stay hidden.`),
          { kind: 'tools', calls: [call] },
          { kind: 'options', options: [{ label: 'Save as a view', send: `Save these filters as ${filter.value} view` }, { label: 'Clear filters', send: 'Clear all filters' }] },
        ],
        effects: [{ kind: 'command', command: { type: 'apply-filters', dashboardId: ctx.dashboardId, filters: [...others, filter] } }],
      },
      memory: mem,
    }
  }

  /* Configure widget */
  const sizeIntent = has(t, ['bigger', 'larger', 'smaller', 'full width', 'half width', 'wider', 'narrower'])
  const sentimentIntent = has(t, ['sentiment']) && has(t, ['turn on', 'enable', 'show', 'turn off', 'disable', 'hide', 'add'])
  const renameWidget = hasWord(t, ['rename']) && (has(t, ['widget']) || scanTypes.length > 0)
  if ((sizeIntent || renameWidget || (sentimentIntent && !has(t, ['breakdown']))) && !has(t, ['add a', 'add the', 'new'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('change a widget'), memory: mem }
    const widget = sentimentIntent
      ? pageWidgets(ctx, dashboard.id).find((item) => item.type === 'text_analysis') ?? null
      : resolveWidget(original, ctx, mem, dashboard.id) ?? (mem.lastWidgetId ? pageWidgets(ctx, dashboard.id).find((item) => item.id === mem.lastWidgetId) ?? null : null)
    if (!widget) {
      return { turn: { thinking: ['Reading page context'], blocks: [text(sentimentIntent ? 'There is no Text analysis widget on this tab. Want me to add one with sentiment turned on?' : 'Which widget do you mean?'), ...(sentimentIntent ? [{ kind: 'options' as const, options: [{ label: 'Add Text analysis with sentiment', send: 'Add a text analysis widget with sentiment' }] }] : [])] }, memory: mem }
    }
    const changes: Record<string, unknown> = {}
    if (sizeIntent) changes.size = has(t, ['full width', 'wider']) ? 'full' : has(t, ['half width', 'narrower']) ? 'half' : has(t, ['smaller']) ? 'smaller' : 'bigger'
    if (sentimentIntent) changes.show_sentiment = !has(t, ['turn off', 'disable', 'hide'])
    if (renameWidget) changes.title = extractRenameTarget(original) ?? widget.title
    const { result, call } = run('configure_widget', { dashboard_id: dashboard.id, widget_id: widget.id, changes }, ctx)
    mem = { ...mem, lastWidgetId: widget.id, lastDashboardId: dashboard.id }
    const what = sizeIntent
      ? changes.size === 'full' ? 'is now full width' : changes.size === 'half' ? 'is now half width' : changes.size === 'smaller' ? 'is now smaller' : 'is now bigger'
      : sentimentIntent
        ? changes.show_sentiment ? 'now shows Sentiment by topic and the Topic map' : 'is back to the topics-only view'
        : `is now called **${String(changes.title)}**`
    return {
      turn: {
        thinking: thinkingFor('configure_widget'),
        blocks: [text(result.ok ? `**${widget.title}** ${what}.` : `I couldn't update the widget — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
        effects: result.ok ? reloadEffects(ctx, dashboard.id, ctx.tabId) : [],
      },
      memory: mem,
    }
  }

  /* Move widget */
  if (hasWord(t, ['move', 'put']) && has(t, ['top', 'bottom', 'first', 'last'])) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('move a widget'), memory: mem }
    const widget = resolveWidget(original, ctx, mem, dashboard.id)
    if (!widget) return { turn: { thinking: ['Reading page context'], blocks: [text('Which widget should I move?')] }, memory: mem }
    const position = has(t, ['bottom', 'last']) ? 'bottom' : 'top'
    const { result, call } = run('move_widget', { dashboard_id: dashboard.id, widget_id: widget.id, position }, ctx)
    mem = { ...mem, lastWidgetId: widget.id }
    return {
      turn: {
        thinking: thinkingFor('move_widget'),
        blocks: [text(result.ok ? `Moved **${widget.title}** to the ${position} of the tab.` : `I couldn't move it — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
        effects: result.ok ? reloadEffects(ctx, dashboard.id, ctx.tabId) : [],
      },
      memory: mem,
    }
  }

  /* Add widget(s) */
  const widgetTypes = scanTypes
  if (has(t, ['add', 'insert', 'put', 'include']) && (has(t, ['widget']) || widgetTypes.length > 0)) {
    const dashboard = resolveDashboard(original, ctx, mem)
    if (!dashboard) return { turn: needDashboardTurn('add the widget'), memory: mem }
    if (widgetTypes.length === 0) {
      return {
        turn: {
          thinking: ['Reading page context'],
          blocks: [{ kind: 'options', title: 'Which widget should I add?', options: (['text_analysis', 'enps', 'heatmap', 'driver_analysis'] as WidgetType[]).map((type) => ({ label: WIDGET_LABELS[type], send: `Add a ${WIDGET_LABELS[type]} widget` })) }],
        },
        memory: mem,
      }
    }
    const deploymentId = detectDeployment(original) ?? mem.lastDeploymentId ?? AGENT_DEPLOYMENTS[0].id
    const preview: PreviewPayload = {
      kind: 'add_widget',
      dashboardId: dashboard.id,
      dashboardName: dashboard.name,
      tabId: dashboard.id === ctx.dashboardId ? ctx.tabId : undefined,
      deploymentId,
      widgets: widgetTypes,
      showSentiment: widgetTypes.includes('text_analysis') && has(t, ['sentiment']),
    }
    mem = { ...mem, pendingPreview: preview, lastDashboardId: dashboard.id }
    return { turn: previewTurn(preview, 'add_widget', { dashboard_id: dashboard.id, types: widgetTypes, deployment_id: deploymentId }), memory: mem }
  }

  /* Data reads */
  if (has(t, ['summar', 'what does', 'explain', 'tell me about']) && (has(t, ['widget']) || (ctx.pageType === 'dashboard' && widgetTypes.length > 0))) {
    const widget = resolveWidget(original, ctx, mem, ctx.dashboardId)
    if (!widget || !ctx.dashboardId) {
      return { turn: { thinking: ['Reading page context'], blocks: [text(ctx.dashboardId ? 'Which widget should I summarise?' : 'Open a dashboard first and I can summarise any widget on it.'), ...(ctx.widgets && ctx.widgets.length > 0 ? [{ kind: 'options' as const, options: ctx.widgets.slice(0, 4).map((item) => ({ label: item.title, send: `Summarise the ${item.title} widget` })) }] : [])] }, memory: mem }
    }
    mem = { ...mem, lastWidgetId: widget.id }
    return { turn: widgetSummaryTurn(widget, ctx), memory: mem }
  }

  if (has(t, ['response rate', 'participation', 'how many responded', 'responses so far'])) {
    const deploymentId = detectDeployment(original) ?? mem.lastDeploymentId ?? 'dep_workplace_culture'
    const { result, call } = run('get_response_rate', { deployment_id: deploymentId }, ctx)
    mem.lastDeploymentId = deploymentId
    if (!result.ok) return { turn: { thinking: thinkingFor('get_response_rate'), blocks: [text(`${result.error?.message}.`), { kind: 'tools', calls: [call] }] }, memory: mem }
    const data = result.data as { name: string; rate: number; completed?: number; sent?: number; lowestLevel?: string; lowestRate?: number; status: string }
    const lines = [`The response rate for **${data.name}** is **${data.rate}%**${data.completed != null ? ` (${data.completed} of ${data.sent} invited)` : ''}. It's ${data.status === 'closed' ? 'closed' : 'still collecting responses'}.`]
    if (data.lowestLevel) lines.push(`The lowest group is **${data.lowestLevel}** at ${data.lowestRate}%.`)
    return {
      turn: {
        thinking: thinkingFor('get_response_rate'),
        blocks: [text(lines.join(' ')), { kind: 'tools', calls: [call] }, ...sourcesBlock(result.sources)],
      },
      memory: mem,
    }
  }

  if (has(t, ['driver', 'dropped', 'drop ', 'declin', 'favorab', 'scorecard', 'engagement score']) || (has(t, ['score']) && !has(t, ['enps']))) {
    const { result, call } = run('get_driver_scores', { deployment_id: 'dep_workplace_culture' }, ctx)
    const rows = (result.data?.rows ?? []) as Array<{ label: string; current: number; previous: number; delta: number }>
    const previousLabel = String(result.data?.previousLabel ?? 'last cycle')
    const drops = rows.filter((row) => row.delta < 0).sort((a, b) => a.delta - b.delta)
    const biggest = drops[0]
    return {
      turn: {
        thinking: thinkingFor('get_driver_scores'),
        blocks: [
          text(
            biggest
              ? `${drops.length} of ${rows.length} drivers dropped since ${previousLabel}. The biggest fall is **${biggest.label}**, down ${Math.abs(biggest.delta)} points to ${biggest.current}% favorable${Math.abs(biggest.delta) > 5 ? ' — past the 5-point threshold that triggers a nudge' : ''}.`
              : `No drivers dropped since ${previousLabel}.`,
          ),
          { kind: 'stats', items: [...rows].sort((a, b) => a.delta - b.delta).map((row) => ({ label: row.label, value: `${row.current}% (${fmtDelta(row.delta)})`, tone: row.delta <= -5 ? 'negative' : row.delta < 0 ? 'neutral' : 'positive' })) },
          { kind: 'tools', calls: [call] },
          ...sourcesBlock(result.sources),
          { kind: 'options', options: biggest ? [{ label: `What are people saying about ${biggest.label}?`, send: `Show comments about ${biggest.label === 'Transparency' ? 'Leadership Communication' : biggest.label}` }] : [] },
        ],
      },
      memory: mem,
    }
  }

  if (has(t, ['enps', 'e nps', 'net promoter'])) {
    const widget = (ctx.widgets ?? []).find((item) => item.type === 'enps')
    if (widget && ctx.dashboardId) return { turn: widgetSummaryTurn(widget, ctx), memory: { ...mem, lastWidgetId: widget.id } }
    const found = findDashboardWithWidget('enps')
    return {
      turn: {
        thinking: ['Reading page context', 'Reading eNPS data'],
        blocks: [
          text(`eNPS for Workplace Culture is **${mockENPSData.score}** from ${mockENPSData.respondents} respondents — ${mockENPSData.promoters}% promoters, ${mockENPSData.passives}% passives, ${mockENPSData.detractors}% detractors. Company overall is ${mockENPSData.companyOverall}.`),
          ...sourcesBlock([{ label: 'Workplace Culture → eNPS widget', href: found ? `/lifecycle/analytics/${found.dashboardId}?widget=${found.widgetId}` : '/lifecycle/analytics/list', detail: found ? `On ${found.name}` : undefined }]),
        ],
      },
      memory: mem,
    }
  }

  if (has(t, ['sentiment']) && has(t, ['breakdown', 'split', 'mix', 'overall', 'how do people feel'])) {
    const topic = findTopic(original) ?? (has(t, ['it', 'that topic']) && mem.lastTopicId ? findTopic(mockTextAnalysisData.topics.find((item) => item.id === mem.lastTopicId)?.name ?? '') : null)
    const { result, call } = run('get_sentiment_breakdown', topic ? { topic: topic.name } : {}, ctx)
    if (!result.ok) return { turn: { thinking: thinkingFor('get_sentiment_breakdown'), blocks: [text(`${result.error?.message}.`), { kind: 'tools', calls: [call] }] }, memory: mem }
    const data = result.data as { name: string; total: number; negative: number; neutral: number; positive: number }
    if (topic) mem.lastTopicId = topic.topicId
    return {
      turn: {
        thinking: thinkingFor('get_sentiment_breakdown'),
        blocks: [
          text(`Across **${data.total} comments** on ${data.name === 'All topics' ? 'all topics' : `**${data.name}**`}: ${data.negative}% negative, ${data.neutral}% neutral, ${data.positive}% positive.`),
          { kind: 'stats', items: [{ label: 'Negative', value: `${data.negative}%`, tone: 'negative' }, { label: 'Neutral', value: `${data.neutral}%`, tone: 'neutral' }, { label: 'Positive', value: `${data.positive}%`, tone: 'positive' }] },
          { kind: 'tools', calls: [call] },
          ...sourcesBlock(result.sources),
        ],
      },
      memory: mem,
    }
  }

  const followUpTopic =
    mem.lastTopicId && detectSentiment(original) && has(t, ['what about', 'and the', 'those', 'ones', 'how about', 'show me'])
      ? mockTextAnalysisData.topics.find((item) => item.id === mem.lastTopicId)?.name
      : undefined
  if (followUpTopic || has(t, ['comment', 'quote', 'saying', 'said', 'topic', 'theme', 'feedback on', 'complain', 'verbatim']) || findTopic(original)) {
    const topic = followUpTopic ? findTopic(followUpTopic) : findTopic(original)
    const sentiment = detectSentiment(original)
    const unknownTopic = !topic && original.match(/(?:about|on|for)\s+(?:the\s+)?([A-Za-z][\w\s-]{2,30}?)(?:\s+topic)?[?.!]?$/i)?.[1]?.trim()
    const args: Record<string, unknown> = { ...(topic ? { topic: topic.name } : unknownTopic && !/^(all|open|the|everything)/i.test(unknownTopic) ? { topic: unknownTopic } : {}), ...(sentiment ? { sentiment } : {}) }
    const { result, call } = run('get_topic_summary', args, ctx)
    if (!result.ok) {
      return {
        turn: {
          thinking: thinkingFor('get_topic_summary'),
          blocks: [text(`${result.error?.message}. I won't estimate — try one of the topics that does have data.`), { kind: 'tools', calls: [call] }, { kind: 'options', options: mockTextAnalysisData.topics.slice(0, 3).map((item) => ({ label: item.name, send: `Show quotes for the ${item.name} topic` })) }],
        },
        memory: mem,
      }
    }
    if (!topic) {
      const data = result.data as { total: number; topics: Array<{ name: string; mentions: number; negativePct: number }> }
      return {
        turn: {
          thinking: thinkingFor('get_topic_summary'),
          blocks: [
            text(`${data.total} comments were classified into ${mockTextAnalysisData.topics.length} topics. The three that come up most:\n${data.topics.map((item, index) => `${index + 1}. **${item.name}** — ${item.mentions} comments, ${item.negativePct}% negative`).join('\n')}`),
            { kind: 'tools', calls: [call] },
            ...sourcesBlock(result.sources),
            { kind: 'options', options: data.topics.map((item) => ({ label: `Quotes on ${item.name.split(' ')[0]}`, send: `Show quotes for the ${item.name} topic` })) },
          ],
        },
        memory: mem,
      }
    }
    const data = result.data as { name: string; parent?: string; mentions: number; sentimentCount?: number; negativePct: number; positivePct: number; quotes: Array<{ text: string; sentiment: 'negative' | 'neutral' | 'positive'; topic: string }>; subTopics: Array<{ name: string; mentions: number; negativePct: number }> }
    mem.lastTopicId = topic.topicId
    const worstSub = [...data.subTopics].sort((a, b) => b.negativePct - a.negativePct)[0]
    const lead = sentiment
      ? `**${data.sentimentCount} of ${data.mentions}** comments on **${data.name}** are ${sentiment}.`
      : `**${data.name}**${data.parent ? ` (under ${data.parent})` : ''} came up in **${data.mentions} comments** — ${data.negativePct}% negative, ${data.positivePct}% positive.`
    const sub = !sentiment && worstSub ? ` The most negative sub-topic is **${worstSub.name}** (${worstSub.negativePct}% negative, ${worstSub.mentions} comments).` : ''
    return {
      turn: {
        thinking: thinkingFor('get_topic_summary'),
        blocks: [
          text(`${lead}${sub} Verbatim quotes:`),
          { kind: 'quotes', quotes: data.quotes },
          { kind: 'tools', calls: [call] },
          ...sourcesBlock(result.sources),
          { kind: 'options', options: [sentiment === 'positive' ? { label: 'Show negative ones', send: 'What about the negative ones?' } : { label: 'Show positive ones', send: 'What about the positive ones?' }, { label: 'Sentiment breakdown', send: `Show the sentiment breakdown for ${data.name}` }] },
        ],
      },
      memory: mem,
    }
  }

  return { turn: fallbackTurn(original), memory: mem }
}

function widgetSummaryTurn(widget: PageWidget, ctx: AgentPageContext): AgentTurn {
  const { result, call } = run('get_widget_summary', { dashboard_id: ctx.dashboardId, widget_id: widget.id }, ctx)
  const blocks: AgentBlock[] = []
  switch (widget.type) {
    case 'enps':
      blocks.push(text(`**${widget.title}** shows an eNPS of **${mockENPSData.score}** from ${mockENPSData.respondents} respondents: ${mockENPSData.promoters}% promoters, ${mockENPSData.passives}% passives, ${mockENPSData.detractors}% detractors. That's ${Math.abs(mockENPSData.companyDelta)} points below the company overall (${mockENPSData.companyOverall}).`))
      break
    case 'text_analysis': {
      const top = [...mockTextAnalysisData.topics].sort((a, b) => b.mentions - a.mentions).slice(0, 3)
      blocks.push(text(`**${widget.title}** classifies comments into ${mockTextAnalysisData.topics.length} topics. Top three: ${top.map((topic) => `**${topic.name}** (${topic.mentions})`).join(', ')}.`))
      break
    }
    case 'scorecard':
    case 'driver_analysis':
    case 'heatmap': {
      const { result: drivers } = executeTool('get_driver_scores', {}, { surface: 'agent', currentDashboardId: ctx.dashboardId })
      const rows = (drivers.data?.rows ?? []) as Array<{ label: string; current: number; delta: number }>
      const sorted = [...rows].sort((a, b) => a.current - b.current)
      blocks.push(text(`**${widget.title}** covers ${rows.length} drivers. Lowest: **${sorted[0]?.label}** at ${sorted[0]?.current}% favorable. Highest: **${sorted[sorted.length - 1]?.label}** at ${sorted[sorted.length - 1]?.current}%.`))
      break
    }
    case 'response_rate':
      blocks.push(text(`**${widget.title}** shows the Workplace Culture response rate by level. Directors are highest at 96%; ICs are lowest at 82%.`))
      break
    default:
      blocks.push(text(`**${widget.title}** is a ${WIDGET_LABELS[widget.type]} widget. I can't summarise this widget type yet — open it on the dashboard to read it.`))
  }
  blocks.push({ kind: 'tools', calls: [call] }, ...sourcesBlock(result.sources))
  return { thinking: thinkingFor('get_widget_summary'), blocks }
}

/* ------------------------------------------------------------------ */
/* Commit / confirm (second model call after the tool runs)            */
/* ------------------------------------------------------------------ */

export function buildChainForPreview(preview: PreviewPayload, ctx: AgentPageContext): { title: string; steps: ChainStep[] } | null {
  if (preview.kind !== 'create_dashboard' || (!preview.shareWith && !preview.exportAs)) return null
  const steps: ChainStep[] = [
    { id: 's1', label: 'creating dashboard', tool: 'create_dashboard', args: { name: preview.name, deployment_id: preview.deploymentId, widget_ids: [] }, status: 'pending' },
  ]
  if (preview.widgets.length > 0) {
    steps.push({ id: 's2', label: `adding ${preview.widgets.length} widget${preview.widgets.length === 1 ? '' : 's'}`, tool: 'add_widget', args: { dashboard_id: '$dashboard_id', types: preview.widgets, deployment_id: preview.deploymentId }, status: 'pending' })
  }
  if (preview.shareWith) {
    steps.push({ id: 's3', label: `sharing with ${preview.shareWith}`, tool: 'share_dashboard', args: { dashboard_id: '$dashboard_id', group: preview.shareWith }, status: 'pending' })
  }
  if (preview.exportAs) {
    steps.push({ id: 's4', label: `exporting as ${preview.exportAs.toUpperCase()}`, tool: preview.exportAs === 'pdf' ? 'export_pdf' : 'export_pptx', args: { dashboard_id: '$dashboard_id', tab_name: 'Overview' }, status: 'pending' })
  }
  void ctx
  return { title: `Creating ${preview.name}`, steps }
}

export function resolveChainArgs(args: Record<string, unknown>, bag: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(args).map(([key, value]) => [key, typeof value === 'string' && value.startsWith('$') ? bag[value.slice(1)] : value]),
  )
}

export function commitPreview(preview: PreviewPayload, ctx: AgentPageContext, memory: AgentMemory): { turn: AgentTurn; memory: AgentMemory } {
  const mem: AgentMemory = { ...memory, pendingPreview: undefined }
  const chain = buildChainForPreview(preview, ctx)
  if (chain) {
    return {
      turn: { thinking: [], blocks: [], chain: { ...chain, successText: `**${preview.kind === 'create_dashboard' ? preview.name : ''}** is ready.` } },
      memory: mem,
    }
  }

  switch (preview.kind) {
    case 'create_dashboard': {
      const args = { name: preview.name, deployment_id: preview.deploymentId, widget_ids: preview.widgets }
      const { result, call } = run('create_dashboard', args, ctx)
      if (!result.ok) {
        const suggestion = `${preview.name} ${new Date().getFullYear()}`
        const retry: PreviewPayload = { ...preview, name: suggestion }
        return {
          turn: {
            thinking: [TOOL_STEP_LABELS.create_dashboard],
            blocks: [text(`I couldn't create the dashboard — ${result.error?.message}. Try a different name? I've suggested one below.`), { kind: 'tools', calls: [call] }, previewBlock(retry)],
          },
          memory: { ...mem, pendingPreview: retry },
        }
      }
      const id = String(result.data?.dashboard_id)
      mem.lastDashboardId = id
      return {
        turn: {
          thinking: [TOOL_STEP_LABELS.create_dashboard],
          blocks: [
            done('Created dashboard', `**${preview.name}** uses ${deploymentById(preview.deploymentId).name} data${preview.widgets.length > 0 ? ` and shows ${preview.widgets.map((type) => WIDGET_LABELS[type]).join(', ')}` : ' and is blank for now'}. Only you can see it until you share it.`),
            { kind: 'tools', calls: [call] },
            { kind: 'actions', actions: [{ kind: 'navigate', label: 'Open dashboard', href: result.deepLink ?? `/lifecycle/analytics/${id}`, primary: true }] },
            ...sourcesBlock([{ label: `${deploymentById(preview.deploymentId).name} → ${preview.name}`, href: result.deepLink ?? `/lifecycle/analytics/${id}` }]),
          ],
          effects: ctx.pageType === 'dashboards' ? [{ kind: 'command', command: { type: 'reload-dashboards' } }] : [],
        },
        memory: mem,
      }
    }
    case 'add_widget': {
      const args = { dashboard_id: preview.dashboardId, tab_id: preview.tabId, types: preview.widgets, deployment_id: preview.deploymentId, show_sentiment: preview.showSentiment }
      const { result, call } = run('add_widget', args, ctx)
      const ids = (result.data?.widget_ids ?? []) as string[]
      mem.lastWidgetId = ids[ids.length - 1]
      mem.lastDashboardId = preview.dashboardId
      return {
        turn: {
          thinking: [TOOL_STEP_LABELS.add_widget],
          blocks: result.ok
            ? [
                done(preview.widgets.length === 1 ? 'Added widget' : 'Added widgets', `${preview.widgets.map((type) => `**${WIDGET_LABELS[type]}**`).join(' and ')} ${preview.widgets.length === 1 ? 'is' : 'are'} now on **${preview.dashboardName}**${preview.dashboardId === ctx.dashboardId ? '. Scroll down to see the change.' : '.'}`),
                { kind: 'tools', calls: [call] },
                ...(preview.dashboardId !== ctx.dashboardId ? [{ kind: 'actions' as const, actions: [{ kind: 'navigate' as const, label: 'Open dashboard', href: result.deepLink ?? `/lifecycle/analytics/${preview.dashboardId}`, primary: true }] }] : []),
                { kind: 'options', options: [{ label: 'Make it full width', send: 'Make it full width' }, { label: 'Move it to the top', send: 'Move it to the top' }] },
              ]
            : [text(`I couldn't add the widget — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
          effects: result.ok ? reloadEffects(ctx, preview.dashboardId, preview.tabId) : [],
        },
        memory: mem,
      }
    }
    case 'duplicate_dashboard': {
      const { result, call } = run('duplicate_dashboard', { dashboard_id: preview.sourceId, name: preview.name }, ctx)
      if (!result.ok) {
        const retry: PreviewPayload = { ...preview, name: `${preview.name} 2` }
        return { turn: { thinking: [TOOL_STEP_LABELS.duplicate_dashboard], blocks: [text(`I couldn't duplicate it — ${result.error?.message}. Try a different name?`), { kind: 'tools', calls: [call] }, previewBlock(retry)] }, memory: { ...mem, pendingPreview: retry } }
      }
      mem.lastDashboardId = String(result.data?.dashboard_id)
      return {
        turn: {
          thinking: [TOOL_STEP_LABELS.duplicate_dashboard],
          blocks: [done('Duplicated dashboard', `**${preview.name}** has ${String(result.data?.widgets)} widgets copied from ${preview.sourceName}.`), { kind: 'tools', calls: [call] }, { kind: 'actions', actions: [{ kind: 'navigate', label: 'Open copy', href: result.deepLink ?? '/lifecycle/analytics/list', primary: true }] }],
          effects: ctx.pageType === 'dashboards' ? [{ kind: 'command', command: { type: 'reload-dashboards' } }] : [],
        },
        memory: mem,
      }
    }
    case 'duplicate_widget': {
      const { result, call } = run('duplicate_widget', { dashboard_id: preview.dashboardId, widget_id: preview.widgetId, title: preview.title }, ctx)
      mem.lastWidgetId = String(result.data?.widget_id ?? preview.widgetId)
      return {
        turn: { thinking: [TOOL_STEP_LABELS.duplicate_widget], blocks: [text(result.ok ? `Duplicated **${preview.widgetTitle}** as **${preview.title}**.` : `I couldn't duplicate it — ${result.error?.message}.`), { kind: 'tools', calls: [call] }], effects: result.ok ? reloadEffects(ctx, preview.dashboardId, ctx.tabId) : [] },
        memory: mem,
      }
    }
    case 'add_tab': {
      const { result, call } = run('add_tab', { dashboard_id: preview.dashboardId, name: preview.name }, ctx)
      return {
        turn: { thinking: [TOOL_STEP_LABELS.add_tab], blocks: [result.ok ? done('Added tab', `**${preview.name}** is in the tab bar at the bottom of ${preview.dashboardName}.`) : text(`I couldn't add the tab — ${result.error?.message}.`), { kind: 'tools', calls: [call] }], effects: result.ok ? reloadEffects(ctx, preview.dashboardId, String(result.data?.tab_id)) : [] },
        memory: mem,
      }
    }
    case 'save_filter': {
      const { result, call } = run('save_filter', { dashboard_id: preview.dashboardId, name: preview.name, filters: preview.filters }, ctx)
      return {
        turn: { thinking: [TOOL_STEP_LABELS.save_filter], blocks: [text(result.ok ? `Saved **${preview.name}** (${preview.filters.map((item) => `${item.fieldLabel}: ${item.value}`).join(', ')}). Ask me to “apply ${preview.name}” any time.` : `I couldn't save the view — ${result.error?.message}.`), { kind: 'tools', calls: [call] }] },
        memory: mem,
      }
    }
    case 'create_initiative':
      return { turn: { thinking: [], blocks: [] }, memory: mem }
  }
}

export function cancelPreview(memory: AgentMemory): { turn: AgentTurn; memory: AgentMemory } {
  logAudit({ surface: 'agent', tool: memory.pendingPreview?.kind ?? 'preview', category: 'create', params: {}, status: 'cancelled', message: 'Preview cancelled by user', latencyMs: 0 })
  return { turn: { thinking: [], blocks: [text('Cancelled — nothing was created.')] }, memory: { ...memory, pendingPreview: undefined } }
}

export function resolveConfirm(confirm: ConfirmPayload, accepted: boolean, ctx: AgentPageContext, memory: AgentMemory): { turn: AgentTurn; memory: AgentMemory } {
  const tool: ToolName = confirm.kind === 'delete_dashboard' ? 'delete_dashboard' : 'remove_widget'
  if (!accepted) {
    logAudit({ surface: 'agent', tool, category: 'destructive', params: { ...confirm }, status: 'cancelled', message: 'Destructive action cancelled', latencyMs: 0 })
    return { turn: { thinking: [], blocks: [text(`Cancelled — ${confirm.kind === 'delete_dashboard' ? confirm.dashboardName : confirm.widgetTitle} is untouched.`)] }, memory }
  }
  if (confirm.kind === 'delete_dashboard') {
    const { result, call } = run('delete_dashboard', { dashboard_id: confirm.dashboardId }, ctx)
    const onIt = ctx.dashboardId === confirm.dashboardId
    return {
      turn: {
        thinking: [TOOL_STEP_LABELS.delete_dashboard],
        blocks: [result.ok ? done('Deleted dashboard', `**${confirm.dashboardName}** is gone.${onIt ? ' Taking you back to Dashboards.' : ''}`) : text(`I couldn't delete it — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
        effects: result.ok ? (onIt ? [{ kind: 'navigate', href: '/lifecycle/analytics/list' }] : ctx.pageType === 'dashboards' ? [{ kind: 'command', command: { type: 'reload-dashboards' } }] : []) : [],
      },
      memory: { ...memory, lastDashboardId: undefined },
    }
  }
  const { result, call } = run('remove_widget', { dashboard_id: confirm.dashboardId, widget_id: confirm.widgetId }, ctx)
  return {
    turn: {
      thinking: [TOOL_STEP_LABELS.remove_widget],
      blocks: [result.ok ? done('Removed widget', `**${confirm.widgetTitle}** is no longer on ${confirm.dashboardName}.`) : text(`I couldn't remove it — ${result.error?.message}.`), { kind: 'tools', calls: [call] }],
      effects: result.ok ? reloadEffects(ctx, confirm.dashboardId, ctx.tabId) : [],
    },
    memory: { ...memory, lastWidgetId: undefined },
  }
}

export function chainStepResult(step: ChainStep, bag: Record<string, unknown>, ctx: AgentPageContext, surface: 'agent' | 'coach' = 'agent') {
  const args = resolveChainArgs(step.args, bag)
  const { result, latencyMs } = executeTool(step.tool, args, { surface, currentDashboardId: ctx.dashboardId })
  return { result, args, call: trace(step.tool, args, result, latencyMs) }
}
