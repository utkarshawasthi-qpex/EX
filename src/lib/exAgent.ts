import type { ActiveFilter } from '@/types'

export const EX_AGENT_EVENT = 'ex-agent:command'
export const EX_AGENT_PENDING_KEY = 'ex_agent_pending_command'

export type ExAgentCommand =
  | { type: 'open-create-survey' }
  | { type: 'open-create-360' }
  | { type: 'open-create-dashboard' }
  | { type: 'open-add-widget' }
  | { type: 'open-export-ppt' }
  | { type: 'open-share-dashboard' }
  | { type: 'open-dashboard-filters' }
  | { type: 'open-create-initiative' }
  | { type: 'open-admin-tab'; tab: 'download-center' | 'text-analysis' | 'agent-audit' }
  | { type: 'open-upload-taxonomy' }
  | { type: 'search-employees'; query: string }
  | { type: 'search-surveys'; query: string }
  | { type: 'search-dashboards'; query: string }
  | { type: 'reload-dashboard'; dashboardId: string; tabId?: string }
  | { type: 'reload-dashboards' }
  | { type: 'apply-filters'; dashboardId: string; filters: ActiveFilter[] }
  | { type: 'clear-filters'; dashboardId: string }

export function queueExAgentCommand(command: ExAgentCommand) {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(EX_AGENT_PENDING_KEY, JSON.stringify(command))
}

export function peekExAgentCommand(): ExAgentCommand | null {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(EX_AGENT_PENDING_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as ExAgentCommand
  } catch {
    return null
  }
}

export function consumeExAgentCommand(): ExAgentCommand | null {
  const command = peekExAgentCommand()
  if (command && typeof window !== 'undefined') {
    window.sessionStorage.removeItem(EX_AGENT_PENDING_KEY)
  }
  return command
}

export function dispatchExAgentCommand(command: ExAgentCommand) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<ExAgentCommand>(EX_AGENT_EVENT, { detail: command }))
}

export function deliverExAgentCommand(command: ExAgentCommand, options?: { alreadyOnPage?: boolean }) {
  if (options?.alreadyOnPage) {
    dispatchExAgentCommand(command)
    return
  }
  queueExAgentCommand(command)
  window.setTimeout(() => dispatchExAgentCommand(command), 350)
}
