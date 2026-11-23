import { addDays, differenceInCalendarDays, isBefore, parseISO, startOfDay } from 'date-fns'
import { mockTextAnalysisData } from '@/data/mock/analyticsData'
import { TOPIC_PREVIOUS_MENTIONS, DRIVER_PREVIOUS_CYCLE_LABEL } from '@/data/mock/exAgent'
import { NUDGE_PRIORITY, NUDGE_RULES, type NudgeTriggerType } from '@/data/mock/exCoach'
import { logAudit } from '@/lib/agent/audit'
import { driverRows } from '@/lib/agent/tools'
import type { Nudge, NudgePreferences } from '@/lib/agent/types'
import { getAllInitiativesRaw, seedEmpowerIntegrationIfNeeded } from '@/lib/empowerIntegration/storage'
import { getSurveys } from '@/lib/mockDb'

const NUDGES_KEY = 'ex_coach_nudges'
const PREFS_KEY = 'ex_coach_nudge_prefs'
export const NUDGES_EVENT = 'ex-coach:nudges-updated'

type NudgeState = { nudges: Nudge[]; evaluatedOn?: string }

const DEFAULT_PREFS: NudgePreferences = { channel: 'both', emailUnsubscribed: false }

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
  window.dispatchEvent(new CustomEvent(NUDGES_EVENT))
}

export function getNudgePreferences(): NudgePreferences {
  return { ...DEFAULT_PREFS, ...read<Partial<NudgePreferences>>(PREFS_KEY, {}) }
}

export function setNudgePreferences(prefs: NudgePreferences) {
  write(PREFS_KEY, prefs)
}

function channelsFor(prefs: NudgePreferences): Array<'portal' | 'email'> {
  const portal = prefs.channel === 'both' || prefs.channel === 'portal'
  const email = (prefs.channel === 'both' || prefs.channel === 'email') && !prefs.emailUnsubscribed
  return [...(portal ? (['portal'] as const) : []), ...(email ? (['email'] as const) : [])]
}

/* ------------------------------------------------------------------ */
/* Trigger evaluation (daily job / event listeners in production)      */
/* ------------------------------------------------------------------ */

type Candidate = Omit<Nudge, 'id' | 'status' | 'generatedAt' | 'channels' | 'priority'>

function evaluateTriggers(): Candidate[] {
  const candidates: Candidate[] = []

  const drop = driverRows()
    .filter((row) => row.delta < -NUDGE_RULES.scoreDropThreshold)
    .sort((a, b) => a.delta - b.delta)[0]
  if (drop) {
    candidates.push({
      trigger: 'score_drop',
      dedupeKey: `score_drop:dep_workplace_culture:${drop.key}`,
      headline: `${drop.label} dropped ${Math.abs(drop.delta)} points`,
      message: `${drop.label} dropped ${Math.abs(drop.delta)} points vs. ${DRIVER_PREVIOUS_CYCLE_LABEL} in Workplace Culture (${drop.previous}% → ${drop.current}% favorable). Want to look at what people are saying?`,
      cta: 'Talk it through',
      context: { driver: drop.key, driverLabel: drop.label, delta: drop.delta, current: drop.current, previous: drop.previous, survey: 'Workplace Culture' },
    })
  }

  seedEmpowerIntegrationIfNeeded()
  const today = startOfDay(new Date())
  const overdueByInitiative = getAllInitiativesRaw()
    .filter((initiative) => initiative.status === 'active' || initiative.status === 'new')
    .map((initiative) => ({
      initiative,
      overdue: initiative.tasks.filter((task) => task.status !== 'completed' && task.dueDate && isBefore(parseISO(task.dueDate), today)).length,
    }))
    .filter((item) => item.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue)
  if (overdueByInitiative[0]) {
    const { initiative, overdue } = overdueByInitiative[0]
    candidates.push({
      trigger: 'overdue_tasks',
      dedupeKey: `overdue_tasks:${initiative.id}`,
      headline: `${overdue} overdue task${overdue === 1 ? '' : 's'} on ${initiative.title}`,
      message: `You have ${overdue} overdue task${overdue === 1 ? '' : 's'} on your “${initiative.title}” initiative. Want to update them or talk through what's stuck?`,
      cta: "Talk through what's stuck",
      context: { initiativeId: initiative.id, initiativeTitle: initiative.title, overdue },
    })
  }

  const emerging = mockTextAnalysisData.topics
    .map((topic) => ({ topic, negativePct: Math.round((topic.sentiment.negative / topic.mentions) * 100) }))
    .filter(
      ({ topic, negativePct }) =>
        topic.mentions > NUDGE_RULES.newTopicMinMentions &&
        negativePct > NUDGE_RULES.newTopicMinNegativePct &&
        (TOPIC_PREVIOUS_MENTIONS[topic.id] ?? 0) < 10,
    )
    .sort((a, b) => b.negativePct - a.negativePct)[0]
  if (emerging) {
    candidates.push({
      trigger: 'new_topic',
      dedupeKey: `new_topic:${emerging.topic.id}`,
      headline: `${emerging.topic.name} is a new negative topic`,
      message: `${emerging.topic.name} is a new topic this cycle — ${emerging.negativePct}% negative, ${emerging.topic.mentions} mentions (up from ${TOPIC_PREVIOUS_MENTIONS[emerging.topic.id] ?? 0}). Want to explore?`,
      cta: 'Explore the topic',
      context: { topicId: emerging.topic.id, topicName: emerging.topic.name, negativePct: emerging.negativePct, mentions: emerging.topic.mentions },
    })
  }

  const surveys = getSurveys()
  const closed = surveys.find((survey) => survey.status === 'closed')
  if (closed) {
    candidates.push({
      trigger: 'survey_closed',
      dedupeKey: `survey_closed:${closed.id}`,
      headline: `${closed.title} just closed`,
      message: `Your ${closed.title} just closed with ${closed.responseRate ?? 0}% response rate. The top topics are ready — want to see them?`,
      cta: 'See the results',
      context: { surveyId: closed.id, survey: closed.title, rate: closed.responseRate ?? 0 },
    })
  }

  const high = surveys
    .filter((survey) => survey.status === 'active' && (survey.responseRate ?? 0) >= NUDGE_RULES.highResponseRatePct)
    .sort((a, b) => (b.responseRate ?? 0) - (a.responseRate ?? 0))[0]
  if (high) {
    candidates.push({
      trigger: 'high_response_rate',
      dedupeKey: `high_response_rate:${high.id}`,
      headline: `${high.title} hit ${high.responseRate}% response rate`,
      message: `${high.title} hit ${high.responseRate}% response rate. You have enough data to start looking at findings now.`,
      cta: 'Start looking at findings',
      context: { surveyId: high.id, survey: high.title, rate: high.responseRate ?? 0 },
    })
  }

  return candidates
}

/* ------------------------------------------------------------------ */
/* Rate limit + delivery                                               */
/* ------------------------------------------------------------------ */

function deliver(state: NudgeState, candidates: Candidate[], prefs: NudgePreferences): NudgeState {
  const now = new Date()
  const nudges = [...state.nudges]
  const recentKeys = new Set(
    nudges
      .filter((nudge) => differenceInCalendarDays(now, parseISO(nudge.generatedAt)) < NUDGE_RULES.duplicateCooldownDays)
      .map((nudge) => nudge.dedupeKey),
  )
  const sentThisWeek = nudges.filter(
    (nudge) => nudge.sentAt && differenceInCalendarDays(now, parseISO(nudge.sentAt)) < 7,
  ).length
  let capacity = Math.max(0, NUDGE_RULES.weeklyCap - sentThisWeek)
  const channels = channelsFor(prefs)

  const ranked = candidates
    .filter((candidate) => !recentKeys.has(candidate.dedupeKey))
    .sort((a, b) => NUDGE_PRIORITY[a.trigger] - NUDGE_PRIORITY[b.trigger])

  ranked.forEach((candidate, index) => {
    const base: Nudge = {
      ...candidate,
      id: `nudge_${Date.now()}_${index}`,
      priority: NUDGE_PRIORITY[candidate.trigger],
      generatedAt: now.toISOString(),
      status: 'rate_limited',
      channels: [],
    }
    if (prefs.channel === 'off' || channels.length === 0) {
      nudges.push({ ...base, holdReason: 'Nudges are turned off in your preferences' })
      logAudit({ surface: 'nudge', tool: candidate.trigger, category: 'nudge', params: candidate.context, status: 'rate_limited', message: 'Held — nudges turned off', latencyMs: 0, tokensIn: 0, tokensOut: 0 })
      return
    }
    if (capacity <= 0) {
      nudges.push({ ...base, holdReason: `Weekly cap of ${NUDGE_RULES.weeklyCap} reached — higher-priority nudges went first` })
      logAudit({ surface: 'nudge', tool: candidate.trigger, category: 'nudge', params: candidate.context, status: 'rate_limited', message: 'Held by weekly cap', latencyMs: 0, tokensIn: 0, tokensOut: 0 })
      return
    }
    capacity -= 1
    nudges.push({ ...base, status: 'unread', sentAt: now.toISOString(), channels })
    logAudit({
      surface: 'nudge',
      tool: candidate.trigger,
      category: 'nudge',
      params: candidate.context,
      status: 'sent',
      message: `${candidate.headline} — sent via ${channels.join(' + ')}`,
      latencyMs: 640,
      tokensIn: 420,
      tokensOut: 60,
    })
  })

  return { nudges, evaluatedOn: now.toISOString().slice(0, 10) }
}

function wakeSnoozed(state: NudgeState): NudgeState {
  const now = new Date()
  let changed = false
  const nudges = state.nudges.map((nudge) => {
    if (nudge.status === 'snoozed' && nudge.snoozedUntil && isBefore(parseISO(nudge.snoozedUntil), now)) {
      changed = true
      return { ...nudge, status: 'unread' as const, snoozedUntil: undefined }
    }
    return nudge
  })
  return changed ? { ...state, nudges } : state
}

/** Runs the daily evaluation once per day and returns the inbox. */
export function syncNudges(): Nudge[] {
  if (typeof window === 'undefined') return []
  let state = wakeSnoozed(read<NudgeState>(NUDGES_KEY, { nudges: [] }))
  const today = new Date().toISOString().slice(0, 10)
  if (state.evaluatedOn !== today) {
    state = deliver(state, evaluateTriggers(), getNudgePreferences())
  }
  write(NUDGES_KEY, state)
  return state.nudges
}

export function loadNudges(): Nudge[] {
  return read<NudgeState>(NUDGES_KEY, { nudges: [] }).nudges
}

function update(id: string, patch: (nudge: Nudge) => Nudge) {
  const state = read<NudgeState>(NUDGES_KEY, { nudges: [] })
  write(NUDGES_KEY, { ...state, nudges: state.nudges.map((nudge) => (nudge.id === id ? patch(nudge) : nudge)) })
}

export function markNudgeRead(id: string) {
  update(id, (nudge) => (nudge.status === 'unread' ? { ...nudge, status: 'read' } : nudge))
}

export function dismissNudge(id: string) {
  update(id, (nudge) => ({ ...nudge, status: 'dismissed' }))
  logAudit({ surface: 'nudge', tool: 'dismiss', category: 'nudge', params: { nudge_id: id }, status: 'success', message: 'Nudge dismissed', latencyMs: 0, tokensIn: 0, tokensOut: 0 })
}

export function snoozeNudge(id: string) {
  update(id, (nudge) => ({ ...nudge, status: 'snoozed', snoozedUntil: addDays(new Date(), NUDGE_RULES.snoozeDays).toISOString() }))
  logAudit({ surface: 'nudge', tool: 'snooze', category: 'nudge', params: { nudge_id: id, days: NUDGE_RULES.snoozeDays }, status: 'success', message: `Nudge snoozed for ${NUDGE_RULES.snoozeDays} days`, latencyMs: 0, tokensIn: 0, tokensOut: 0 })
}

export function markEmailOpened(id: string) {
  update(id, (nudge) => ({ ...nudge, emailOpened: true }))
}

/** Prototype helper: clears history so the daily job runs again. */
export function resetNudges() {
  write(NUDGES_KEY, { nudges: [] })
  return syncNudges()
}

export function unreadNudgeCount(nudges: Nudge[]) {
  return nudges.filter((nudge) => nudge.status === 'unread' && nudge.channels.includes('portal')).length
}

export function triggerForNudge(nudge: Nudge): NudgeTriggerType {
  return nudge.trigger
}
