import type { AgentSurface, CoachMemory } from '@/lib/agent/types'

/** Unambiguous safety phrases. These reach the coaching guardrails whatever else is going on. */
const CRISIS =
  /suicid|self[- ]harm|(hurt|kill) (myself|themselves|himself|herself)|end (my|their|his|her) life|panic attack|can'?t cope|cannot cope|hopeless|severe burnout/

const PORTAL =
  /\b(dashboards?|widgets?|tabs?|filters?|response rates?|enps|sentiment|comments?|quotes?|topics?|drivers?|export|csv|pdf|pptx?|powerpoint|heatmap|scorecard|text analysis|benchmark\w*|roster|employee list|taxonomy|org context|what can you)\b/

const COMMAND =
  /^(please |can you |could you )?(show|create|generate|build|make|add|remove|delete|rename|duplicate|copy|share|export|download|filter|clear|summari[sz]e|open)\b/

const COACHING =
  /\b(feedback (to|from)|(give|giving|receive|receiving|respond\w*) .*feedback|(prepare|plan|run|lead)\w* .*(meeting|town hall|retro\w*|1:1|conversation|360|review)|(communicat|present|talk|speak|pitch|brief)\w* .*(leadership|executives?|c-suite|ceo)|(interpret|act)\w* .*survey|difficult (news|conversation)|bad news|burn ?out|stress\w*|well-?being|workload|overwhelmed|alignment|misaligned|coach\w*|advice|help me|i need help with|my (team|manager|direct report)|how (do|should) i|fire (him|her|them)|terminat\w+|retaliat\w*|punish)\b/

const END_SESSION = /^(end session|wrap up|end the session)$/

function normalize(text: string) {
  return text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim()
}

export function isCrisisMessage(text: string) {
  return CRISIS.test(normalize(text))
}

/** One conversation, two engines: portal actions, or coaching on a people situation. */
export function routeMessage(text: string, coach: CoachMemory, lastSurface?: AgentSurface): AgentSurface {
  const t = normalize(text)
  if (CRISIS.test(t)) return 'coach'

  const portal = PORTAL.test(t)
  const coaching = ['diagnose', 'propose', 'refine', 'handoff'].includes(coach.stage)
  if (coaching) return portal && COMMAND.test(t) ? 'agent' : 'coach'

  if (END_SESSION.test(t) && coach.stage === 'done') return 'coach'
  if (portal) return 'agent'
  if (COACHING.test(t)) return 'coach'
  return lastSurface === 'coach' && coach.stage !== 'ended' ? 'coach' : 'agent'
}
