import { AGENT_DEPLOYMENTS, DASHBOARD_CONTENT_OPTIONS } from '@/data/mock/exAgent'
import { dashboardNameTaken, deploymentById } from '@/lib/agent/tools'
import type { DashboardPreview, FlowAnswer, FlowQuestion, QuestionFlow } from '@/lib/agent/types'
import type { WidgetType } from '@/types'

export function currentQuarterLabel(date = new Date()) {
  return `Q${Math.floor(date.getMonth() / 3) + 1}`
}

function freeName(name: string) {
  if (!dashboardNameTaken(name)) return name
  let suffix = 2
  while (dashboardNameTaken(`${name} ${suffix}`)) suffix += 1
  return `${name} ${suffix}`
}

function nameOptions(period: string | null, surveyName: string | null): FlowAnswer[] {
  const year = new Date().getFullYear()
  const names = period
    ? [`New ${period} dashboard`, `${year} ${period} Summary`, `Last ${year} Dashboard`]
    : surveyName
      ? [`${surveyName} Results`, `${surveyName} Summary`, `${surveyName} ${year}`]
      : ['New dashboard', `${year} Summary`, `${year} Engagement Overview`]
  return names.map((name) => {
    const label = freeName(name)
    return { label, value: label }
  })
}

/** Asks only for what the request left out. */
export function buildDashboardFlow(input: {
  period: string | null
  name: string | null
  deploymentId: string | null
  widgets: WidgetType[]
  shareWith?: string
  exportAs?: 'pptx' | 'pdf'
}): QuestionFlow {
  const answers: QuestionFlow['answers'] = {}
  const questions: FlowQuestion[] = []

  if (input.name) {
    answers.name = { label: input.name, value: input.name }
  } else {
    questions.push({
      id: 'name',
      prompt: 'What should the dashboard be named?',
      options: nameOptions(input.period, input.deploymentId ? deploymentById(input.deploymentId).name : null),
      allowOther: true,
      otherPlaceholder: 'Type a name',
    })
  }

  if (input.deploymentId) {
    answers.survey = { label: deploymentById(input.deploymentId).name, value: input.deploymentId }
  } else {
    questions.push({
      id: 'survey',
      prompt: 'Which survey should it use?',
      options: AGENT_DEPLOYMENTS.map((deployment) => ({ label: deployment.name, value: deployment.id })),
      allowOther: false,
    })
  }

  if (input.widgets.length > 0) {
    answers.widgets = { label: `${input.widgets.length} widgets`, value: input.widgets.join(',') }
  } else {
    questions.push({
      id: 'widgets',
      prompt: 'What should it show?',
      options: DASHBOARD_CONTENT_OPTIONS.map((option) => ({ label: option.label, value: option.widgets.join(',') })),
      allowOther: true,
      otherPlaceholder: 'For example, eNPS and heatmap',
    })
  }

  return {
    kind: 'create_dashboard',
    questions,
    answers,
    index: 0,
    collapsed: false,
    shareWith: input.shareWith,
    exportAs: input.exportAs,
  }
}

export function isFlowComplete(flow: QuestionFlow) {
  return flow.questions.every((question) => Boolean(flow.answers[question.id]))
}

export function flowToPreview(flow: QuestionFlow): DashboardPreview {
  return {
    kind: 'create_dashboard',
    name: flow.answers.name?.value ?? '',
    deploymentId: flow.answers.survey?.value ?? '',
    widgets: (flow.answers.widgets?.value ?? '').split(',').filter(Boolean) as WidgetType[],
    shareWith: flow.shareWith,
    exportAs: flow.exportAs,
  }
}

export function describeAnswers(flow: QuestionFlow) {
  return flow.questions.map((question) => flow.answers[question.id]?.label).filter(Boolean).join(' · ')
}
