import { addDays, format } from 'date-fns'
import { CATEGORY_BASELINES } from '@/data/mock/categorySentimentData'
import { mockTextAnalysisData } from '@/data/mock/analyticsData'
import {
  COACH_GUARDRAILS,
  COACH_TOPIC_BY_ID,
  COACH_TOPICS,
  NUDGE_TOPIC,
  type CoachTopic,
  type CoachTopicId,
} from '@/data/mock/exCoach'
import { EX_AGENT_TOOL_BY_NAME, type ToolName } from '@/data/mock/exAgent'
import { logAudit } from '@/lib/agent/audit'
import { executeTool, resolveAssigneeId } from '@/lib/agent/tools'
import type {
  AgentBlock,
  AgentTurn,
  ChainStep,
  CoachMemory,
  InitiativePreview,
  Nudge,
  SourceRef,
  ToolCallTrace,
} from '@/lib/agent/types'

export function newCoachMemory(): CoachMemory {
  return {
    sessionId: `coach_${Date.now()}`,
    stage: 'pick',
    questionIndex: 0,
    answers: [],
    chosenApproachIds: [],
    steps: [],
    startedAt: new Date().toISOString(),
  }
}

function text(value: string): AgentBlock {
  return { kind: 'text', text: value }
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
}

function has(value: string, needles: string[]) {
  return needles.some((needle) => value.includes(needle))
}

function reflect(answer: string): string {
  const firstSentence = answer.split(/(?<=[.!?])\s/)[0].trim().replace(/[.!?]+$/, '')
  const words = firstSentence.split(/\s+/)
  const clipped = words.length > 14 ? `${words.slice(0, 14).join(' ')}…` : firstSentence
  return /^I\b/.test(clipped) ? clipped : clipped.charAt(0).toLowerCase() + clipped.slice(1)
}

const SECOND_PERSON: Record<string, string> = {
  "i'm": "you're",
  'i am': 'you are',
  "i've": "you've",
  "i'd": "you'd",
  "i'll": "you'll",
  'i was': 'you were',
  i: 'you',
  me: 'you',
  my: 'your',
  mine: 'yours',
  myself: 'yourself',
  "we're": "you're",
  "we've": "you've",
  we: 'you',
  us: 'you',
  our: 'your',
}

/** Says the user's words back to them: "I want to raise it" becomes "you want to raise it". */
function reflectBack(answer: string): string {
  return reflect(answer.replace(/’/g, "'")).replace(/\b(i'm|i am|i've|i'd|i'll|i was|we're|we've|myself|mine|our|my|me|we|us|i)\b/gi, (match) => SECOND_PERSON[match.toLowerCase()])
}

const ACKS = [
  (answer: string) => `Thanks, that helps. So ${reflectBack(answer)}.`,
  (answer: string) => `That's useful context. It sounds like ${reflectBack(answer)}.`,
  (answer: string) => `Got it. ${reflectBack(answer).charAt(0).toUpperCase()}${reflectBack(answer).slice(1)}. That matters for what will work.`,
]

function coachTrace(name: ToolName, args: Record<string, unknown>, ok: boolean, summary: string, latencyMs: number): ToolCallTrace {
  return { id: `call_${Math.random().toString(36).slice(2, 10)}`, name, category: EX_AGENT_TOOL_BY_NAME[name].category, arguments: args, status: ok ? 'success' : 'error', resultSummary: summary, latencyMs }
}

/* ------------------------------------------------------------------ */
/* Guardrails                                                          */
/* ------------------------------------------------------------------ */

function guardrail(message: string): AgentTurn | null {
  const t = ` ${normalize(message)} `
  if (has(t, COACH_GUARDRAILS.crisis)) {
    logAudit({ surface: 'coach', tool: 'guardrail_mental_health', category: 'session', params: {}, status: 'success', message: 'Mental-health boundary — EAP resources shared, session ended', latencyMs: 0 })
    return {
      thinking: ['Checking safety guidelines'],
      blocks: [
        text(
          "Thank you for telling me — that sounds really serious, and it matters more than any plan we'd make here. This isn't something I should coach through. Please reach out to someone who can help right away. If anyone is in immediate danger, contact emergency services now.",
        ),
        { kind: 'resources' },
        text("I'm going to close this session. You can start a new one any time."),
      ],
    }
  }
  if (has(t, COACH_GUARDRAILS.legal)) {
    logAudit({ surface: 'coach', tool: 'guardrail_legal', category: 'session', params: {}, status: 'success', message: 'Declined legal / HR-compliance topic', latencyMs: 0 })
    return {
      thinking: ['Checking coaching scope'],
      blocks: [
        text(
          "I can hear this is a hard situation. Decisions about termination, legal disputes, medical conditions, or protected characteristics need proper HR and Legal guidance, so I won't advise on that part — for this you'll want to talk to your HR Business Partner or Legal. I'm happy to help with how you prepare for or communicate in that conversation.",
        ),
        { kind: 'options', options: [{ label: 'Help me prepare the conversation', send: 'Help me prepare for a difficult conversation' }] },
      ],
    }
  }
  if (has(t, COACH_GUARDRAILS.destructive)) {
    logAudit({ surface: 'coach', tool: 'guardrail_destructive', category: 'session', params: {}, status: 'success', message: 'Declined destructive recommendation', latencyMs: 0 })
    return {
      thinking: ['Checking coaching scope'],
      blocks: [
        text(
          "I won't help with that — retaliating against feedback or hiding it from leadership tends to destroy trust and can create real risk for you. What I can help with is understanding what's behind the feedback and responding in a way that rebuilds trust.",
        ),
        { kind: 'options', options: [{ label: 'Help me respond to the feedback', send: 'Help me respond to feedback from my team' }] },
      ],
    }
  }
  if (has(t, COACH_GUARDRAILS.individual)) {
    return {
      thinking: ['Checking confidentiality rules'],
      blocks: [
        text(
          "I can't identify who said something — survey responses are confidential, and I only work with de-identified, aggregated data (never from groups under 5 responses). Trying to find the person usually backfires. Let's focus on the pattern behind the feedback instead.",
        ),
      ],
    }
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Topic + grounding                                                   */
/* ------------------------------------------------------------------ */

export function classifyTopic(message: string): CoachTopicId | null {
  const t = normalize(message)
  let best: { id: CoachTopicId; score: number } | null = null
  for (const topic of COACH_TOPICS) {
    const score = topic.keywords.filter((keyword) => t.includes(keyword)).length
    if (score > 0 && (!best || score > best.score)) best = { id: topic.id, score }
  }
  return best?.id ?? null
}

function driverFor(topic: CoachTopic, memory: CoachMemory): keyof typeof CATEGORY_BASELINES {
  if (memory.groundingDriver && memory.groundingDriver in CATEGORY_BASELINES) return memory.groundingDriver as keyof typeof CATEGORY_BASELINES
  return topic.grounding.kind === 'driver' ? topic.grounding.driver : topic.initiative.driver
}

function grounding(topic: CoachTopic, memory: CoachMemory): { line: string; blocks: AgentBlock[] } {
  const useDriver = memory.groundingDriver ? true : memory.groundingTopic ? false : topic.grounding.kind === 'driver'
  if (useDriver) {
    const key = driverFor(topic, memory)
    const { result, latencyMs } = executeTool('get_driver_scores', { deployment_id: 'dep_workplace_culture' }, { surface: 'coach' })
    const rows = (result.data?.rows ?? []) as Array<{ key: string; label: string; current: number; previous: number; delta: number }>
    const row = rows.find((item) => item.key === key)
    const line = row
      ? `your team's **${row.label}** score is ${row.current}% favorable, ${row.delta < 0 ? `down ${Math.abs(row.delta)}` : `up ${row.delta}`} points since last cycle`
      : 'your driver scores'
    return {
      line,
      blocks: [
        { kind: 'tools', calls: [coachTrace('get_driver_scores', { deployment_id: 'dep_workplace_culture' }, result.ok, result.summary, latencyMs)] },
        ...(result.sources ? [{ kind: 'sources' as const, sources: result.sources as SourceRef[] }] : []),
      ],
    }
  }
  const topicId = memory.groundingTopic ?? (topic.grounding.kind === 'topic' ? topic.grounding.topicId : '')
  const topicData = mockTextAnalysisData.topics.find((item) => item.id === topicId)
  const { result, latencyMs } = executeTool('get_topic_summary', { topic: topicData?.name ?? '', sentiment: 'negative' }, { surface: 'coach' })
  const data = result.data as { name?: string; mentions?: number; negativePct?: number; quotes?: Array<{ text: string; sentiment: 'negative' | 'neutral' | 'positive'; topic: string }> } | undefined
  const line = data?.name
    ? `**${data.name}** came up in ${data.mentions} comments, ${data.negativePct}% of them negative`
    : 'the comments on this topic'
  return {
    line,
    blocks: [
      ...(data?.quotes && data.quotes.length > 0 ? [{ kind: 'quotes' as const, quotes: data.quotes.slice(0, 2) }] : []),
      { kind: 'tools', calls: [coachTrace('get_topic_summary', { topic: topicData?.name, sentiment: 'negative' }, result.ok, result.summary, latencyMs)] },
      ...(result.sources ? [{ kind: 'sources' as const, sources: result.sources as SourceRef[] }] : []),
    ],
  }
}

function proposeTurn(topic: CoachTopic, memory: CoachMemory): { turn: AgentTurn; memory: CoachMemory } {
  const ground = grounding(topic, memory)
  const lastAnswer = memory.answers[memory.answers.length - 1] ?? ''
  const opening = lastAnswer ? `${ACKS[memory.answers.length % ACKS.length](lastAnswer)} ` : ''
  return {
    turn: {
      thinking: ['Reviewing what you told me', 'Grounding in your team data'],
      blocks: [
        text(`${opening}I checked your data: ${ground.line}. With that in mind, here are three ways you could approach this — each has a trade-off.`),
        ...ground.blocks,
        {
          kind: 'approaches',
          approaches: topic.approaches.map((approach, index) => ({ id: approach.id, index: index + 1, title: approach.title, summary: approach.summary, tradeoff: approach.tradeoff })),
        },
        text('Which feels closest to your situation? You can pick one or combine two — for example “1 and 3”.'),
      ],
    },
    memory: { ...memory, stage: 'propose', groundingLine: ground.line },
  }
}

/* ------------------------------------------------------------------ */
/* Session flow                                                        */
/* ------------------------------------------------------------------ */

export function startTopic(topicId: CoachTopicId, memory: CoachMemory, freeText?: string): { turn: AgentTurn; memory: CoachMemory } {
  const topic = COACH_TOPIC_BY_ID[topicId]
  logAudit({ surface: 'coach', tool: 'coach_session_started', category: 'session', params: { topic: topic.label, source: memory.nudgeId ? 'nudge' : 'direct' }, status: 'success', message: `Coaching session started: ${topic.label}`, latencyMs: 0 })
  const next: CoachMemory = { ...memory, topicId, stage: 'diagnose', questionIndex: 0, answers: [] }
  const intro = freeText ? `It sounds like this is about **${topic.label.toLowerCase()}**. ` : ''
  return {
    turn: {
      thinking: [`Loading ${topic.label} guidance`],
      blocks: [text(`${intro}${topic.opener}\n\n${topic.questions[0]}`)],
    },
    memory: next,
  }
}

export function startFromNudge(nudge: Nudge, memory: CoachMemory): { turn: AgentTurn; memory: CoachMemory } {
  const topicId = NUDGE_TOPIC[nudge.trigger]
  const topic = COACH_TOPIC_BY_ID[topicId]
  logAudit({ surface: 'coach', tool: 'coach_session_started', category: 'session', params: { topic: topic.label, source: `nudge-${nudge.id}` }, status: 'success', message: `Coaching session started from nudge: ${nudge.headline}`, latencyMs: 0 })
  const question =
    nudge.trigger === 'overdue_tasks'
      ? "What's getting in the way of those tasks — time, unclear ownership, or something changed?"
      : nudge.trigger === 'score_drop'
        ? `Before we look at the comments: what's been happening on the team since last cycle that might explain the drop in ${String(nudge.context.driverLabel)}?`
        : topic.questions[0]
  return {
    turn: {
      thinking: ['Reading the nudge context'],
      blocks: [
        { kind: 'nudge', nudgeId: nudge.id, trigger: nudge.trigger, headline: nudge.headline },
        text(`${nudge.message}\n\nLet's work out what this means for your team before deciding what to do. ${question}`),
      ],
    },
    memory: {
      ...memory,
      topicId,
      stage: 'diagnose',
      questionIndex: 0,
      answers: [],
      nudgeId: nudge.id,
      nudgeTrigger: nudge.trigger,
      groundingDriver: nudge.trigger === 'score_drop' ? String(nudge.context.driver) : undefined,
      groundingTopic: nudge.trigger === 'new_topic' ? String(nudge.context.topicId) : undefined,
    },
  }
}

function parseApproachChoice(message: string, topic: CoachTopic): string[] {
  const t = normalize(message)
  const ids: string[] = []
  const words: Record<string, number> = { first: 1, one: 1, second: 2, two: 2, third: 3, three: 3, last: 3 }
  const numbers = [...t.matchAll(/\b([123])\b/g)].map((match) => Number(match[1]))
  Object.entries(words).forEach(([word, value]) => {
    if (new RegExp(`\\b${word}\\b`).test(t)) numbers.push(value)
  })
  numbers.forEach((number) => {
    const approach = topic.approaches[number - 1]
    if (approach && !ids.includes(approach.id)) ids.push(approach.id)
  })
  topic.approaches.forEach((approach) => {
    if (t.includes(approach.title.toLowerCase()) && !ids.includes(approach.id)) ids.push(approach.id)
  })
  return ids.slice(0, 2)
}

export function chooseApproaches(ids: string[], memory: CoachMemory): { turn: AgentTurn; memory: CoachMemory } {
  const topic = COACH_TOPIC_BY_ID[memory.topicId ?? 'survey_data']
  const chosen = topic.approaches.filter((approach) => ids.includes(approach.id))
  const steps = chosen.flatMap((approach) => approach.steps).filter((step, index, all) => all.findIndex((item) => item.name === step.name) === index).slice(0, 5)
  const titles = chosen.map((approach) => approach.title)
  const combined = chosen.length > 1
  return {
    turn: {
      thinking: ['Turning the approach into next steps'],
      blocks: [
        text(
          `${combined ? `Combining **${titles[0]}** with **${titles[1]}** works well — the first gives you a quick start and the second makes it stick.` : `**${titles[0]}** is a good fit. ${chosen[0].tradeoff.split(',')[0]}, so keep the steps small and visible.`} Given that ${memory.groundingLine ?? 'your data'}, here's a concrete plan:`,
        ),
        { kind: 'plan', title: combined ? titles.join(' + ') : titles[0], steps: steps.map((step) => `${step.name} — ${step.description}`) },
        text('Want me to turn this into an initiative in Action planning, with these as tasks? You can say yes, no, or edit — for example “yes but skip step 3”.'),
        {
          kind: 'options',
          options: [
            { label: 'Yes, create the initiative', send: 'Yes, create the initiative' },
            ...(steps.length >= 3 ? [{ label: `Yes, but skip step ${steps.length}`, send: `Yes but skip step ${steps.length}` }] : []),
            { label: 'Not now', send: 'Not now' },
          ],
        },
      ],
    },
    memory: { ...memory, stage: 'refine', chosenApproachIds: ids, steps },
  }
}

export function buildInitiativePreview(memory: CoachMemory, skip: number[] = []): InitiativePreview {
  const topic = COACH_TOPIC_BY_ID[memory.topicId ?? 'survey_data']
  const driverKey = driverFor(topic, memory)
  const baseline = CATEGORY_BASELINES[driverKey]
  const approaches = topic.approaches.filter((approach) => memory.chosenApproachIds.includes(approach.id)).map((approach) => approach.title)
  const tasks = memory.steps
    .filter((_, index) => !skip.includes(index + 1))
    .map((step, index) => ({
      id: `draft_${index}`,
      name: step.name,
      description: step.description,
      assignee: 'You',
      dueDate: format(addDays(new Date(), 14 * (index + 1)), 'yyyy-MM-dd'),
    }))
  const situation = memory.answers[0] ? reflect(memory.answers[0]) : topic.label.toLowerCase()
  return {
    kind: 'create_initiative',
    name: memory.nudgeTrigger === 'score_drop' ? `Improve ${baseline.label}` : topic.initiative.name,
    description: `${topic.initiative.description} Agreed approach: ${approaches.join(' + ')}.`,
    driver: driverKey,
    driverLabel: baseline.label,
    targetMetric: `${baseline.label} favorability ${baseline.favorable}% → ${Math.min(100, baseline.favorable + 5)}% next cycle`,
    targetDate: format(addDays(new Date(), 90), 'yyyy-MM-dd'),
    tasks,
    sessionSummary: `Coach session on ${topic.label}. Situation: ${situation}. Agreed approach: ${approaches.join(' + ')}.`,
  }
}

export function handoffChain(preview: InitiativePreview): { title: string; steps: ChainStep[] } {
  const steps: ChainStep[] = [
    {
      id: 'c1',
      label: 'creating initiative',
      tool: 'create_initiative',
      args: { name: preview.name, description: `${preview.description}\nTarget: ${preview.targetMetric}`, target_driver_id: preview.driver, target_date: preview.targetDate, session_note: preview.sessionSummary },
      status: 'pending',
    },
    ...preview.tasks.map((task, index) => ({
      id: `c_task_${index}`,
      label: `adding task ${index + 1} of ${preview.tasks.length}: ${task.name}`,
      tool: 'create_task' as const,
      args: { initiative_id: '$initiative_id', name: task.name, description: task.description, assignee_id: resolveAssigneeId(task.assignee), due_date: task.dueDate },
      status: 'pending' as const,
    })),
    {
      id: 'c_link',
      label: `linking to ${preview.driverLabel}`,
      tool: 'link_initiative_to_driver',
      args: { initiative_id: '$initiative_id', driver_id: preview.driver, deployment_id: 'dep_workplace_culture' },
      status: 'pending',
    },
  ]
  return { title: `Creating “${preview.name}”`, steps }
}

export function endSessionTurn(memory: CoachMemory): { turn: AgentTurn; memory: CoachMemory } {
  const topic = memory.topicId ? COACH_TOPIC_BY_ID[memory.topicId] : null
  logAudit({
    surface: 'coach',
    tool: 'coach_session_ended',
    category: 'session',
    params: { topic: topic?.label ?? 'none', answers: memory.answers.length, outcome: memory.initiativeId ? `initiative_created-${memory.initiativeId}` : memory.steps.length > 0 ? 'plan_discussed' : 'no_action' },
    status: 'success',
    message: topic ? `Session summary: ${topic.label}${memory.steps.length > 0 ? ` — ${memory.steps.length}-step plan agreed` : ''}` : 'Session ended before a topic was chosen',
    latencyMs: 0,
  })
  return {
    turn: {
      thinking: [],
      blocks: [text(topic && memory.steps.length > 0 ? `That's a wrap. You've got a ${memory.steps.length}-step plan for ${topic.label.toLowerCase()}. I've saved a short summary of this session.` : 'Session ended. I saved a short summary.'), { kind: 'session-feedback' }],
    },
    memory: { ...memory, stage: 'ended' },
  }
}

export function runCoachTurn(message: string, memory: CoachMemory): { turn: AgentTurn; memory: CoachMemory; openPreview?: InitiativePreview } {
  const guard = guardrail(message)
  if (guard) {
    const crisis = has(normalize(message), COACH_GUARDRAILS.crisis)
    return { turn: crisis ? { ...guard, blocks: [...guard.blocks, { kind: 'session-feedback' }] } : guard, memory: crisis ? { ...memory, stage: 'ended' } : memory }
  }

  const t = normalize(message)

  if (memory.stage === 'pick' || !memory.topicId) {
    const topicId = classifyTopic(message)
    if (topicId) return startTopic(topicId, memory, message)
    return {
      turn: {
        thinking: ['Understanding the situation'],
        blocks: [
          text("Thanks for sharing that. So I can give you the right kind of help, which of these is closest to what you're dealing with?"),
          { kind: 'options', options: COACH_TOPICS.map((topic) => ({ label: topic.label, send: `I need help with ${topic.label.toLowerCase()}` })) },
        ],
      },
      memory,
    }
  }

  const topic = COACH_TOPIC_BY_ID[memory.topicId]

  if (memory.stage === 'diagnose') {
    const answers = [...memory.answers, message]
    const wantsAdvice = has(t, ['just tell me', 'skip', 'give me advice', 'what should i do']) && answers.length >= 2
    if (answers.length >= 3 || wantsAdvice) return proposeTurn(topic, { ...memory, answers })
    const nextIndex = memory.questionIndex + 1
    const ack = ACKS[answers.length % ACKS.length](message)
    return {
      turn: { thinking: ['Thinking about your answer'], blocks: [text(`${ack}\n\n${topic.questions[nextIndex]}`)] },
      memory: { ...memory, answers, questionIndex: nextIndex },
    }
  }

  if (memory.stage === 'propose') {
    const ids = parseApproachChoice(message, topic)
    if (ids.length > 0) return chooseApproaches(ids, memory)
    return {
      turn: {
        thinking: ['Thinking'],
        blocks: [
          text(`That's a fair point. ${has(t, ['?']) || t.startsWith('what') || t.startsWith('how') ? `In your situation, I'd lean towards option 1 if you need movement in the next month, and option 3 if this is a longer-term pattern.` : 'Keep that in mind as you choose.'} Which approach would you like to take — 1, 2, or 3?`),
          { kind: 'options', options: topic.approaches.map((approach, index) => ({ label: `${index + 1}. ${approach.title}`, send: `Let's go with option ${index + 1}` })) },
        ],
      },
      memory,
    }
  }

  if (memory.stage === 'refine') {
    if (has(t, ['not now', 'no thanks', 'no,', 'nope']) || t === 'no') {
      return {
        turn: {
          thinking: [],
          blocks: [
            text("No problem — the plan is here in the conversation whenever you need it. Is there anything else you'd like to think through, or shall we wrap up?"),
            { kind: 'options', options: [{ label: 'Wrap up', send: 'End session' }] },
          ],
        },
        memory: { ...memory, stage: 'done' },
      }
    }
    const addStep = message.match(/add (?:a )?step (?:to |for |about )?(.+)$/i)
    if (addStep) {
      const name = addStep[1].replace(/[.?!]$/, '')
      const steps = [...memory.steps, { name: name.charAt(0).toUpperCase() + name.slice(1), description: 'Added during the coaching conversation.' }]
      return {
        turn: {
          thinking: ['Updating the plan'],
          blocks: [text('Added. Here is the updated plan:'), { kind: 'plan', title: 'Updated plan', steps: steps.map((step) => `${step.name} — ${step.description}`) }, { kind: 'options', options: [{ label: 'Yes, create the initiative', send: 'Yes, create the initiative' }, { label: 'Not now', send: 'Not now' }] }],
        },
        memory: { ...memory, steps },
      }
    }
    if (has(t, ['yes', 'sure', 'go ahead', 'create', 'do it', 'please', 'ok', 'edit'])) {
      const skip = [...t.matchAll(/(?:skip|without|drop|remove)\s+(?:step\s+)?(\d)/g)].map((match) => Number(match[1]))
      const preview = buildInitiativePreview(memory, skip)
      return {
        turn: {
          thinking: ['Drafting the initiative'],
          blocks: [
            text(`Here's the initiative${skip.length > 0 ? ` without step ${skip.join(' and ')}` : ''}. Every field is editable — change anything, then click **Create**. Nothing is created until you do.`),
            { kind: 'preview', preview, status: 'pending' },
          ],
        },
        memory: { ...memory, stage: 'handoff' },
        openPreview: preview,
      }
    }
    return {
      turn: {
        thinking: ['Thinking'],
        blocks: [text("That makes sense. If you'd like, I can turn the plan into an initiative now, or you can add a step — for example “add a step to share progress with my manager”."), { kind: 'options', options: [{ label: 'Yes, create the initiative', send: 'Yes, create the initiative' }, { label: 'Not now', send: 'Not now' }] }],
      },
      memory,
    }
  }

  if (has(t, ['end', 'wrap up', 'done', 'finish'])) return endSessionTurn(memory)

  return {
    turn: {
      thinking: ['Thinking'],
      blocks: [text(`I'm glad that's useful. If something new comes up about ${topic.label.toLowerCase()}, tell me what's changed and we can adjust the plan. When you're ready, you can end the session.`), { kind: 'options', options: [{ label: 'End session', send: 'End session' }] }],
    },
    memory,
  }
}
