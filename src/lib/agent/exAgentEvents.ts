/** Cross-component events so header notifications can open the Coach. */

export const OPEN_COACH_NUDGE_EVENT = 'ex-agent:open-coach-nudge'
export const OPEN_EX_AGENT_EVENT = 'ex-agent:open'

export function openCoachNudge(nudgeId: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(OPEN_COACH_NUDGE_EVENT, { detail: { nudgeId } }))
}

export function openExAgent(tab: 'agent' | 'coach' = 'agent') {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(OPEN_EX_AGENT_EVENT, { detail: { tab } }))
}
