import { mockTextAnalysisData } from '@/data/mock/analyticsData'
import { AGENT_PROMPT_CATALOGUE, COACH_START_PROMPTS, type PromptPageType } from '@/data/mock/exAgent'
import { currentQuarterLabel } from '@/lib/agent/questionFlow'
import type { AgentPageContext } from '@/lib/agent/types'
import { getSurveys } from '@/lib/mockDb'
import { loadVisibleDashboards } from '@/lib/visibleDashboards'

function placeholderValues(ctx: AgentPageContext): Record<string, string> {
  const surveys = getSurveys()
  const active = surveys.find((survey) => survey.title === 'Workplace Culture') ?? surveys.find((survey) => survey.status === 'active')
  const closed = surveys.find((survey) => survey.status === 'closed')
  const topics = [...mockTextAnalysisData.topics].sort((a, b) => b.mentions - a.mentions)
  const negative = [...mockTextAnalysisData.topics]
    .filter((topic) => topic.mentions >= 20)
    .sort((a, b) => b.sentiment.negative / b.mentions - a.sentiment.negative / a.mentions)[0]
  const other = loadVisibleDashboards().find((dashboard) => dashboard.id !== ctx.dashboardId)
  return {
    survey_name: active?.title ?? 'Workplace Culture',
    closed_survey: closed?.title ?? 'Q1 Pulse',
    dashboard_name: ctx.dashboardName ?? 'this dashboard',
    top_topic: topics[0]?.name ?? 'Leadership Communication',
    negative_topic: negative?.name ?? 'Compensation',
    department: 'Engineering',
    other_dashboard: other?.name ?? 'Engagement Insights',
  }
}

function pageTypesFor(ctx: AgentPageContext): PromptPageType[] {
  if (ctx.pageType === 'dashboard') {
    const hasText = (ctx.widgets ?? []).some((widget) => widget.type === 'text_analysis')
    return hasText ? ['dashboard_text', 'dashboard'] : ['dashboard']
  }
  if (ctx.pageType === 'dashboards') return ['dashboards']
  if (ctx.pageType === 'action_plans') return ['action_plans']
  if (ctx.pageType === 'admin') return ['admin']
  return ['home']
}

/** The four prompts on the start screen: two for coaching, two for the current page. */
export function startPrompts(ctx: AgentPageContext): string[] {
  const portal =
    ctx.pageType === 'dashboard' || ctx.pageType === 'action_plans'
      ? suggestPrompts(ctx, 2)
      : [
          `Show the response rate for ${placeholderValues(ctx).survey_name}`,
          `Generate a new dashboard for ${currentQuarterLabel()}`,
        ]
  return [...COACH_START_PROMPTS, ...portal]
}

/** Picks the top suggestions for the current page and fills placeholders with real values. */
export function suggestPrompts(ctx: AgentPageContext, limit = 4): string[] {
  const values = placeholderValues(ctx)
  const types = pageTypesFor(ctx)
  const candidates = types.flatMap((type) => AGENT_PROMPT_CATALOGUE.filter((prompt) => prompt.pageTypes.includes(type)))
  const widgetTypes = new Set((ctx.widgets ?? []).map((widget) => widget.type))
  const relevant = candidates.filter((prompt) => {
    if (prompt.template.includes('eNPS widget') || prompt.template.includes('eNPS widget to the top')) return widgetTypes.has('enps')
    if (prompt.template.includes('heatmap widget')) return widgetTypes.has('heatmap')
    if (prompt.template.includes('text analysis widget full width') || prompt.template.includes('sentiment for the text analysis')) return widgetTypes.has('text_analysis')
    if (prompt.template.includes('Save these filters')) return (ctx.filters ?? []).length > 0
    if (prompt.template.includes('Clear all filters')) return (ctx.filters ?? []).length > 0
    return true
  })
  const picked: string[] = []
  const usedCategories = new Set<string>()
  for (const prompt of relevant) {
    if (picked.length >= limit) break
    if (usedCategories.has(prompt.category)) continue
    usedCategories.add(prompt.category)
    picked.push(prompt.template)
  }
  for (const prompt of relevant) {
    if (picked.length >= limit) break
    if (!picked.includes(prompt.template)) picked.push(prompt.template)
  }
  return [...new Set(picked.map((template) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? key)))]
}
