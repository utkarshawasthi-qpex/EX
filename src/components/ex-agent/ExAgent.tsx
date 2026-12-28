'use client'

import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { EX_AGENT_NAME } from '@/data/mock/exAgent'
import { COACH_START_TOPICS, COACH_TOPIC_BY_ID, type CoachTopicId } from '@/data/mock/exCoach'
import {
  EMPTY_AGENT_MEMORY,
  applyFlowDetail,
  cancelPreview,
  chainStepResult,
  commitPreview,
  resolveConfirm,
  runAgentTurn,
} from '@/lib/agent/agentEngine'
import { logAudit } from '@/lib/agent/audit'
import { classifyTopic, endSessionTurn, handoffChain, newCoachMemory, runCoachTurn, startFromNudge, startTopic } from '@/lib/agent/coachEngine'
import { setSkipDestructiveConfirm } from '@/lib/agent/confirmPrefs'
import { FOCUS_WIDGET_EVENT, PAGE_CONTEXT_EVENT, capturePageContext } from '@/lib/agent/context'
import { OPEN_COACH_NUDGE_EVENT, OPEN_EX_AGENT_EVENT } from '@/lib/agent/exAgentEvents'
import {
  NUDGES_EVENT,
  getNudgePreferences,
  loadNudges,
  markNudgeRead,
  setNudgePreferences,
  syncNudges,
  unreadNudgeCount,
} from '@/lib/agent/nudges'
import { describeAnswers, flowToPreview, isFlowComplete } from '@/lib/agent/questionFlow'
import { isCrisisMessage, routeMessage } from '@/lib/agent/routing'
import { archiveChatSession, deleteChatSession, loadChatHistory, type SavedChatSession } from '@/lib/agent/sessionHistory'
import { startPrompts } from '@/lib/agent/suggestions'
import type {
  ActionButton,
  AgentBlock,
  AgentEffect,
  AgentMemory,
  AgentPageContext,
  AgentSurface,
  AgentTurn,
  ChainStep,
  ChatMessage,
  CoachMemory,
  ConfirmPayload,
  InitiativePreview,
  Nudge,
  NudgePreferences,
  PreviewPayload,
  QuestionFlow,
} from '@/lib/agent/types'
import { deliverExAgentCommand } from '@/lib/exAgent'
import { getCurrentUser } from '@/lib/userContext'
import { cn } from '@/lib/utils'
import { AgentHistory } from './AgentHistory'
import { AgentMessage, UserMessage } from './AgentMessage'
import type { BlockHandlers } from './MessageBlocks'
import { QuestionPanel } from './QuestionPanel'
import { streamDurationMs } from './RichText'

type Persisted = {
  open: boolean
  expanded: boolean
  messages: ChatMessage[]
  agentMemory: AgentMemory
  coachMemory: CoachMemory
  flow: QuestionFlow | null
  chatId?: string
}

type FollowUp = { blocks: AgentBlock[]; effects?: AgentEffect[] }

const SESSION_KEY = 'ex_agent_session_v3'
const POSITION_KEY = 'ex_agent_position_v1'
const YES_PATTERN = /^(yes|yep|yeah|sure|create it|create|looks good|go ahead|do it|confirm|ok|okay)\b/
const NO_PATTERN = /^(cancel|never ?mind|no\b|nope|stop)/
const LAUNCHER_W = 140
const LAUNCHER_H = 48
const DRAG_THRESHOLD = 6
const PANEL_WIDTH = 440
/** Read by the portal shell (from the `lg` breakpoint up) so the page makes room for the panel. */
const OFFSET_VAR = '--ex-agent-offset'

type AgentPosition = { left: number; top: number }

function clampPosition(left: number, top: number): AgentPosition {
  return {
    left: Math.min(Math.max(8, left), Math.max(8, window.innerWidth - LAUNCHER_W - 8)),
    top: Math.min(Math.max(8, top), Math.max(8, window.innerHeight - LAUNCHER_H - 8)),
  }
}

function readPosition(): AgentPosition {
  const fallback = clampPosition(window.innerWidth - LAUNCHER_W - 24, window.innerHeight - LAUNCHER_H - 52)
  try {
    const raw = window.localStorage.getItem(POSITION_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as AgentPosition
    if (typeof parsed.left !== 'number' || typeof parsed.top !== 'number') return fallback
    return clampPosition(parsed.left, parsed.top)
  } catch {
    return fallback
  }
}

function nextId() {
  return `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

function readSession(): Persisted | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Persisted) : null
  } catch {
    return null
  }
}

/** True when running the request again would not change or repeat anything in the portal. */
function isReadOnlyTurn(turn: AgentTurn) {
  if (turn.flow || turn.chain || (turn.effects?.length ?? 0) > 0) return false
  return turn.blocks.every((block) => {
    if (block.kind === 'tools') return block.calls.every((call) => call.category === 'read')
    return !['preview', 'confirm', 'result', 'steps'].includes(block.kind)
  })
}

export function ExAgent() {
  const pathname = usePathname()
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const user = getCurrentUser()

  const [hydrated, setHydrated] = useState(false)
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [agentMemory, setAgentMemory] = useState<AgentMemory>(EMPTY_AGENT_MEMORY)
  const [coachMemory, setCoachMemory] = useState<CoachMemory>(() => newCoachMemory())
  const [flow, setFlow] = useState<QuestionFlow | null>(null)
  const [chatId, setChatId] = useState<string | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [streaming, setStreaming] = useState<{ messageId: string; index: number } | null>(null)
  const [liveThinking, setLiveThinking] = useState<{ messageId: string; step: number } | null>(null)
  const [draft, setDraft] = useState('')
  const [ctx, setCtx] = useState<AgentPageContext>(() => capturePageContext(pathname))
  const [nudges, setNudges] = useState<Nudge[]>([])
  const [prefs, setPrefs] = useState<NudgePreferences>({ channel: 'both', emailUnsubscribed: false })
  const [history, setHistory] = useState<SavedChatSession[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [position, setPosition] = useState<AgentPosition>({ left: 24, top: 24 })
  const [dragging, setDragging] = useState(false)

  const messagesRef = useRef(messages)
  const agentMemoryRef = useRef(agentMemory)
  const coachMemoryRef = useRef(coachMemory)
  const flowRef = useRef(flow)
  const ctxRef = useRef(ctx)
  const pathnameRef = useRef(pathname)
  const listRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const busyRef = useRef(false)
  const openNudgeRef = useRef<((nudge: Nudge) => Promise<void>) | null>(null)
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originLeft: number; originTop: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)

  const updateAgentMemory = useCallback((memory: AgentMemory) => {
    agentMemoryRef.current = memory
    setAgentMemory(memory)
  }, [])
  const updateCoachMemory = useCallback((memory: CoachMemory) => {
    coachMemoryRef.current = memory
    setCoachMemory(memory)
  }, [])
  const updateFlow = useCallback((next: QuestionFlow | null) => {
    flowRef.current = next
    setFlow(next)
  }, [])
  const updateMessages = useCallback((fn: (current: ChatMessage[]) => ChatMessage[]) => {
    const next = fn(messagesRef.current)
    messagesRef.current = next
    setMessages(next)
  }, [])
  const setBusyState = useCallback((value: boolean) => {
    busyRef.current = value
    setBusy(value)
  }, [])

  /* ------------------------------ Hydration ------------------------------ */

  useEffect(() => {
    const saved = readSession()
    if (saved) {
      setOpen(saved.open)
      setExpanded(saved.expanded)
      messagesRef.current = saved.messages
      setMessages(saved.messages)
      updateAgentMemory(saved.agentMemory ?? EMPTY_AGENT_MEMORY)
      updateCoachMemory(saved.coachMemory ?? newCoachMemory())
      updateFlow(saved.flow ?? null)
      setChatId(saved.chatId)
    }
    setNudges(syncNudges())
    setPrefs(getNudgePreferences())
    setHistory(loadChatHistory())
    setPosition(readPosition())
    setHydrated(true)

    function onResize() {
      setPosition((current) => clampPosition(current.left, current.top))
    }
    function onNudges() {
      setNudges(loadNudges())
      setPrefs(getNudgePreferences())
    }
    function onOpenAgent() {
      setOpen(true)
    }
    function onOpenNudge(event: Event) {
      const nudgeId = (event as CustomEvent<{ nudgeId: string }>).detail?.nudgeId
      const nudge = nudgeId ? loadNudges().find((item) => item.id === nudgeId) : undefined
      if (nudge) void openNudgeRef.current?.(nudge)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener(NUDGES_EVENT, onNudges)
    window.addEventListener(OPEN_EX_AGENT_EVENT, onOpenAgent)
    window.addEventListener(OPEN_COACH_NUDGE_EVENT, onOpenNudge)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener(NUDGES_EVENT, onNudges)
      window.removeEventListener(OPEN_EX_AGENT_EVENT, onOpenAgent)
      window.removeEventListener(OPEN_COACH_NUDGE_EVENT, onOpenNudge)
    }
  }, [updateAgentMemory, updateCoachMemory, updateFlow])

  useEffect(() => {
    if (!hydrated) return
    const payload: Persisted = { open, expanded, messages, agentMemory, coachMemory, flow, chatId }
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload))
  }, [hydrated, open, expanded, messages, agentMemory, coachMemory, flow, chatId])

  /* ------------------------------- Docking ------------------------------- */

  useEffect(() => {
    const root = document.documentElement
    if (hydrated && open && !expanded) root.style.setProperty(OFFSET_VAR, `${PANEL_WIDTH}px`)
    // The dashboard grid measures itself on window resize only, so tell it once the margin has settled.
    const settle = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 240)
    return () => {
      window.clearTimeout(settle)
      root.style.removeProperty(OFFSET_VAR)
    }
  }, [hydrated, open, expanded])

  /* --------------------------- Page context ----------------------------- */

  useEffect(() => {
    pathnameRef.current = pathname
    function refresh() {
      const next = capturePageContext(pathnameRef.current)
      ctxRef.current = next
      setCtx(next)
    }
    refresh()
    window.addEventListener(PAGE_CONTEXT_EVENT, refresh)
    return () => window.removeEventListener(PAGE_CONTEXT_EVENT, refresh)
  }, [pathname])

  /* ----------------------------- Autoscroll ----------------------------- */

  useEffect(() => {
    const content = contentRef.current
    const list = listRef.current
    if (!content || !list || historyOpen) return
    const observer = new ResizeObserver(() => {
      // The start screen reads from the top; a conversation follows its latest message.
      list.scrollTop = messagesRef.current.length > 0 ? list.scrollHeight : 0
    })
    observer.observe(content)
    observer.observe(list)
    return () => observer.disconnect()
  }, [open, historyOpen, hydrated])

  /* ------------------------------ Playback ------------------------------ */

  const runEffects = useCallback(
    (effects: AgentEffect[] | undefined) => {
      if (!effects || effects.length === 0) return
      const navigate = effects.find((effect): effect is Extract<AgentEffect, { kind: 'navigate' }> => effect.kind === 'navigate')
      const leaving = Boolean(navigate && navigate.href.split('?')[0] !== pathnameRef.current)
      effects.forEach((effect) => {
        if (effect.kind === 'toast') showToast({ variant: effect.variant, message: effect.message })
        if (effect.kind === 'command') deliverExAgentCommand(effect.command, { alreadyOnPage: !leaving })
      })
      if (navigate && leaving) router.push(navigate.href)
    },
    [router, showToast],
  )

  const appendBlock = useCallback(
    (messageId: string, block: AgentBlock) => {
      let index = 0
      updateMessages((current) =>
        current.map((message) => {
          if (message.id !== messageId) return message
          index = message.blocks.length
          return { ...message, blocks: [...message.blocks, block] }
        }),
      )
      return index
    },
    [updateMessages],
  )

  const patchBlock = useCallback(
    (messageId: string, blockIndex: number, fn: (block: AgentBlock) => AgentBlock) => {
      updateMessages((current) =>
        current.map((message) =>
          message.id === messageId ? { ...message, blocks: message.blocks.map((block, index) => (index === blockIndex ? fn(block) : block)) } : message,
        ),
      )
    },
    [updateMessages],
  )

  const streamBlocks = useCallback(
    async (messageId: string, blocks: AgentBlock[]) => {
      for (const block of blocks) {
        const index = appendBlock(messageId, block)
        if (block.kind === 'text') {
          setStreaming({ messageId, index })
          await wait(streamDurationMs(block.text) + 80)
          setStreaming(null)
        } else {
          await wait(160)
        }
      }
    },
    [appendBlock],
  )

  const runChain = useCallback(
    async (surface: AgentSurface, messageId: string, chain: { title: string; steps: ChainStep[] }) => {
      let steps = chain.steps.map((step) => ({ ...step, status: 'pending' as const }) as ChainStep)
      const blockIndex = appendBlock(messageId, { kind: 'steps', title: chain.title, steps })
      const setSteps = (next: ChainStep[]) => {
        steps = next
        patchBlock(messageId, blockIndex, () => ({ kind: 'steps', title: chain.title, steps: next }))
      }
      const bag: Record<string, unknown> = {}
      const calls = []
      for (let index = 0; index < steps.length; index += 1) {
        setSteps(steps.map((step, i) => (i === index ? { ...step, status: 'running' } : step)))
        await wait(650 + Math.random() * 450)
        const { result, call } = chainStepResult(steps[index], bag, ctxRef.current, surface)
        calls.push(call)
        if (!result.ok) {
          setSteps(steps.map((step, i) => (i === index ? { ...step, status: 'failed', detail: result.error?.message ?? result.summary } : i > index ? { ...step, status: 'skipped' } : step)))
          await streamBlocks(messageId, [
            { kind: 'tools', calls },
            { kind: 'text', text: `I stopped at step ${index + 1} because ${result.error?.message ?? 'it failed'}. I didn't run the remaining steps.` },
          ])
          return { ok: false, bag }
        }
        Object.assign(bag, result.data ?? {})
        if (result.deepLink) bag[`${steps[index].tool}_link`] = result.deepLink
        setSteps(steps.map((step, i) => (i === index ? { ...step, status: 'done' } : step)))
      }
      return { ok: true, bag }
    },
    [appendBlock, patchBlock, streamBlocks],
  )

  const playTurn = useCallback(
    async (surface: AgentSurface, turn: AgentTurn, options?: { afterChain?: (bag: Record<string, unknown>) => FollowUp; regenerate?: string }) => {
      const id = nextId()
      if (turn.thinking.length > 0) await wait(650)
      updateMessages((current) => [
        ...current,
        {
          id,
          role: 'assistant',
          surface,
          blocks: [],
          createdAt: new Date().toISOString(),
          thinking: turn.thinking,
          working: turn.working ?? (surface === 'coach' ? 'Thinking it through' : undefined),
          regenerate: options?.regenerate,
        },
      ])
      for (let step = 0; step < turn.thinking.length; step += 1) {
        setLiveThinking({ messageId: id, step })
        await wait(380 + Math.random() * 320)
      }
      setLiveThinking(null)
      await streamBlocks(id, turn.blocks)
      if (turn.flow) updateFlow(turn.flow)
      runEffects(turn.effects)
      if (!turn.chain) return
      const outcome = await runChain(surface, id, turn.chain)
      if (!outcome.ok) return
      const { bag } = outcome
      const follow: FollowUp = options?.afterChain
        ? options.afterChain(bag)
        : {
            blocks: [
              { kind: 'result', title: 'Created dashboard', description: turn.chain.successText ?? 'All steps are complete.' },
              {
                kind: 'actions',
                actions: [
                  ...(bag.create_dashboard_link ? [{ kind: 'navigate' as const, label: 'Open dashboard', href: String(bag.create_dashboard_link), primary: true }] : []),
                  ...(bag.file_name
                    ? [{ kind: 'export-download' as const, label: `Download ${String(bag.file_name)}`, format: String(bag.format) as 'pdf' | 'pptx' | 'csv', fileName: String(bag.file_name) }]
                    : []),
                ],
              },
            ],
            effects: ctxRef.current.pageType === 'dashboards' ? [{ kind: 'command', command: { type: 'reload-dashboards' } }] : [],
          }
      await streamBlocks(id, follow.blocks)
      runEffects(follow.effects)
    },
    [runChain, runEffects, streamBlocks, updateFlow, updateMessages],
  )

  const pushUser = useCallback(
    (text: string) => {
      updateMessages((current) => [...current, { id: nextId(), role: 'user', blocks: [{ kind: 'text', text }], createdAt: new Date().toISOString() }])
    },
    [updateMessages],
  )

  const supersedePending = useCallback(() => {
    updateMessages((current) =>
      current.map((message) =>
        message.blocks.some((block) => block.kind === 'preview' && block.status === 'pending')
          ? { ...message, blocks: message.blocks.map((block) => (block.kind === 'preview' && block.status === 'pending' ? { ...block, status: 'superseded' as const } : block)) }
          : message,
      ),
    )
  }, [updateMessages])

  function findPendingPreview(): { surface: AgentSurface; messageId: string; blockIndex: number; preview: PreviewPayload } | null {
    const list = messagesRef.current
    for (let m = list.length - 1; m >= 0; m -= 1) {
      const blockIndex = list[m].blocks.findIndex((block) => block.kind === 'preview' && block.status === 'pending')
      if (blockIndex >= 0) {
        const block = list[m].blocks[blockIndex] as Extract<AgentBlock, { kind: 'preview' }>
        return { surface: list[m].surface ?? 'agent', messageId: list[m].id, blockIndex, preview: block.preview }
      }
    }
    return null
  }

  function refreshContext() {
    const next = capturePageContext(pathnameRef.current)
    ctxRef.current = next
    setCtx(next)
    return next
  }

  /* ------------------------------ Coach chain ------------------------------ */

  async function coachHandoff(preview: InitiativePreview) {
    const tasks = `${preview.tasks.length} task${preview.tasks.length === 1 ? '' : 's'}`
    await playTurn(
      'coach',
      {
        thinking: ['Planning the steps'],
        working: 'I am working to create the initiative',
        blocks: [{ kind: 'text', text: `Creating **${preview.name}** with ${tasks} and linking it to ${preview.driverLabel}.` }],
        chain: handoffChain(preview),
      },
      {
        afterChain: (bag) => {
          updateCoachMemory({ ...coachMemoryRef.current, initiativeId: String(bag.initiative_id ?? ''), stage: 'done' })
          return {
            blocks: [
              {
                kind: 'result',
                title: 'Created initiative',
                description: `**${preview.name}** is in Action planning with ${tasks}, linked to the ${preview.driverLabel} driver. It includes a short summary of this conversation.`,
              },
              { kind: 'actions', actions: [{ kind: 'navigate', label: 'Open in Action planning', href: String(bag.create_initiative_link ?? '/lifecycle/analytics/action-plans/list'), primary: true }] },
              { kind: 'options', options: [{ label: 'End session', send: 'End session' }] },
            ],
          }
        },
      },
    )
  }

  /* ------------------------------ Handlers ------------------------------ */

  async function handlePreviewCreate(surface: AgentSurface, messageId: string, blockIndex: number, preview: PreviewPayload) {
    if (busyRef.current) return
    setBusyState(true)
    patchBlock(messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, preview, status: 'committed' } : block))
    if (surface === 'coach' && preview.kind === 'create_initiative') {
      await coachHandoff(preview)
    } else {
      const { turn, memory } = commitPreview(preview, refreshContext(), agentMemoryRef.current)
      updateAgentMemory(memory)
      if (turn.blocks.some((block) => block.kind === 'preview')) {
        patchBlock(messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, status: 'superseded' } : block))
      }
      await playTurn('agent', turn)
    }
    setBusyState(false)
  }

  async function handlePreviewCancel(surface: AgentSurface, messageId: string, blockIndex: number) {
    if (busyRef.current) return
    setBusyState(true)
    patchBlock(messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, status: 'cancelled' } : block))
    if (surface === 'agent') {
      const { turn, memory } = cancelPreview(agentMemoryRef.current)
      updateAgentMemory(memory)
      await playTurn('agent', turn)
    } else {
      logAudit({ surface: 'coach', tool: 'create_initiative', category: 'create', params: {}, status: 'cancelled', message: 'Initiative preview cancelled', latencyMs: 0 })
      updateCoachMemory({ ...coachMemoryRef.current, stage: 'done' })
      await playTurn('coach', {
        thinking: [],
        blocks: [
          { kind: 'text', text: 'No problem, nothing was created. The plan stays here in the conversation if you change your mind.' },
          { kind: 'options', options: [{ label: 'End session', send: 'End session' }] },
        ],
      })
    }
    setBusyState(false)
  }

  async function handleConfirm(messageId: string, blockIndex: number, confirm: ConfirmPayload, accepted: boolean, dontAskAgain?: boolean) {
    if (busyRef.current) return
    if (accepted && dontAskAgain) setSkipDestructiveConfirm(true)
    setBusyState(true)
    patchBlock(messageId, blockIndex, (block) => (block.kind === 'confirm' ? { ...block, status: accepted ? 'confirmed' : 'cancelled' } : block))
    const { turn, memory } = resolveConfirm(confirm, accepted, refreshContext(), agentMemoryRef.current)
    updateAgentMemory(memory)
    await playTurn('agent', turn)
    setBusyState(false)
  }

  async function confirmFlow(answered: QuestionFlow) {
    if (busyRef.current) return
    setBusyState(true)
    updateFlow(null)
    pushUser(describeAnswers(answered))
    const { turn, memory } = commitPreview(flowToPreview(answered), refreshContext(), agentMemoryRef.current)
    updateAgentMemory(memory)
    await playTurn('agent', { ...turn, working: 'Creating your dashboard' })
    setBusyState(false)
  }

  async function handleFlowMessage(text: string, current: QuestionFlow) {
    const lower = text.toLowerCase()
    if (NO_PATTERN.test(lower)) {
      updateFlow(null)
      setBusyState(true)
      await playTurn('agent', { thinking: [], blocks: [{ kind: 'text', text: 'Cancelled. Nothing was created.' }] })
      setBusyState(false)
      return
    }
    if (YES_PATTERN.test(lower) && isFlowComplete(current)) {
      await confirmFlow(current)
      return
    }
    setBusyState(true)
    const applied = applyFlowDetail(text, current)
    if (applied) updateFlow(applied.flow)
    await playTurn('agent', {
      thinking: [],
      blocks: [
        {
          kind: 'text',
          text:
            applied?.reply ??
            'I can’t use that for this dashboard. You can tell me its name, survey, widgets, or who to share it with. Say “cancel” to stop.',
        },
      ],
    })
    setBusyState(false)
  }

  async function runAgent(text: string) {
    const { turn, memory } = runAgentTurn(text, refreshContext(), agentMemoryRef.current)
    updateAgentMemory(memory)
    if (turn.flow || turn.blocks.some((block) => block.kind === 'preview')) supersedePending()
    await playTurn('agent', turn, { regenerate: isReadOnlyTurn(turn) ? text : undefined })
  }

  async function runCoach(text: string) {
    let memory = coachMemoryRef.current
    const topic = classifyTopic(text)
    if (memory.stage === 'ended' || (memory.stage === 'done' && topic && topic !== memory.topicId)) memory = newCoachMemory()
    const result = /^(end session|wrap up|end the session)$/i.test(text) ? endSessionTurn(memory) : runCoachTurn(text, memory)
    updateCoachMemory(result.memory)
    if (result.turn.blocks.some((block) => block.kind === 'preview')) supersedePending()
    await playTurn('coach', result.turn)
  }

  /** Starts a coaching session on a topic picked from the start screen. */
  async function startCoachTopic(topicId: CoachTopicId) {
    if (busyRef.current) return
    setBusyState(true)
    pushUser(COACH_TOPIC_BY_ID[topicId].label)
    const { turn, memory } = startTopic(topicId, newCoachMemory())
    updateCoachMemory(memory)
    await playTurn('coach', turn)
    setBusyState(false)
  }

  async function send(raw: string) {
    const text = raw.trim()
    if (!text || busyRef.current) return
    setDraft('')
    setHistoryOpen(false)
    const lastSurface = [...messagesRef.current].reverse().find((message) => message.role === 'assistant')?.surface
    pushUser(text)

    // Safety messages always reach the coaching guardrails, even part-way through something else.
    const crisis = isCrisisMessage(text)
    if (crisis) updateFlow(null)
    if (flowRef.current) {
      await handleFlowMessage(text, flowRef.current)
      return
    }

    const lower = text.toLowerCase()
    const pending = crisis ? null : findPendingPreview()
    if (pending && YES_PATTERN.test(lower) && !/\b(but|skip|without|except)\b/.test(lower) && !/\b(dashboard|widget|tab)\b/.test(lower)) {
      await handlePreviewCreate(pending.surface, pending.messageId, pending.blockIndex, pending.preview)
      return
    }
    if (pending && NO_PATTERN.test(lower)) {
      await handlePreviewCancel(pending.surface, pending.messageId, pending.blockIndex)
      return
    }

    setBusyState(true)
    if (routeMessage(text, coachMemoryRef.current, lastSurface) === 'coach') await runCoach(text)
    else await runAgent(text)
    setBusyState(false)
  }

  async function regenerate(message: ChatMessage) {
    if (busyRef.current || !message.regenerate) return
    const text = message.regenerate
    updateMessages((current) => current.filter((item) => item.id !== message.id))
    setBusyState(true)
    await runAgent(text)
    setBusyState(false)
  }

  function handleAction(surface: AgentSurface, action: ActionButton) {
    switch (action.kind) {
      case 'navigate':
        if (expanded) setExpanded(false)
        router.push(action.href)
        return
      case 'retry':
        void send(action.send)
        return
      case 'flag':
        logAudit({ surface, tool: 'flag_permission_request', category: 'fallback', params: { to: action.to }, status: 'success', message: `Permission request flagged to ${action.to}`, latencyMs: 0 })
        showToast({ variant: 'success', message: `Flagged to ${action.to}. They'll get a notification.` })
        return
      case 'export-download':
        if (action.format === 'pptx' && ctxRef.current.pageType === 'dashboard') {
          deliverExAgentCommand({ type: 'open-export-ppt' }, { alreadyOnPage: true })
          return
        }
        showToast({ variant: 'success', message: `Downloaded ${action.fileName}` })
        return
    }
  }

  /** Saves the current conversation and clears the panel. */
  function resetChat() {
    if (messagesRef.current.length > 0) {
      const topic = coachMemoryRef.current.topicId
      const typed = messagesRef.current.some((message) => message.role === 'user')
      archiveChatSession({
        id: chatId,
        surface: topic ? 'coach' : 'agent',
        messages: messagesRef.current,
        agentMemory: agentMemoryRef.current,
        coachMemory: coachMemoryRef.current,
        flow: flowRef.current,
        title: !typed && topic ? COACH_TOPIC_BY_ID[topic].label : undefined,
      })
      setHistory(loadChatHistory())
    }
    updateMessages(() => [])
    updateAgentMemory(EMPTY_AGENT_MEMORY)
    updateCoachMemory(newCoachMemory())
    updateFlow(null)
    setChatId(undefined)
    setDraft('')
    setHistoryOpen(false)
  }

  function restoreSession(session: SavedChatSession) {
    if (busyRef.current) return
    resetChat()
    updateMessages(() => session.messages.map((message) => ({ ...message, surface: message.surface ?? (message.role === 'assistant' ? session.surface : undefined) })))
    updateAgentMemory(session.agentMemory ?? EMPTY_AGENT_MEMORY)
    updateCoachMemory(session.coachMemory ?? newCoachMemory())
    updateFlow(session.flow ?? null)
    setChatId(session.id)
  }

  async function openNudge(nudge: Nudge) {
    setOpen(true)
    if (busyRef.current) return
    markNudgeRead(nudge.id)
    resetChat()
    setBusyState(true)
    const { turn, memory } = startFromNudge(nudge, newCoachMemory())
    updateCoachMemory(memory)
    await playTurn('coach', turn)
    setBusyState(false)
  }
  useEffect(() => {
    openNudgeRef.current = openNudge
  })

  function rateMessage(message: ChatMessage, patch: { feedback?: 'up' | 'down'; flagged?: boolean }) {
    updateMessages((current) => current.map((item) => (item.id === message.id ? { ...item, ...patch } : item)))
    logAudit({
      surface: message.surface ?? 'agent',
      tool: patch.flagged ? 'response_flagged' : 'response_feedback',
      category: 'session',
      params: { message_id: message.id, ...patch },
      status: 'success',
      message: patch.flagged ? 'Response flagged for review' : `Response rated ${patch.feedback === 'up' ? 'helpful' : 'not helpful'}`,
      latencyMs: 0,
    })
    if (patch.flagged) showToast({ variant: 'info', message: 'Flagged for review. Thanks for letting us know.' })
  }

  async function copyMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast({ variant: 'success', message: 'Copied' })
    } catch {
      showToast({ variant: 'error', message: 'Your browser blocked copying' })
    }
  }

  function blockHandlers(message: ChatMessage, isLatest: boolean): BlockHandlers {
    const surface = message.surface ?? 'agent'
    return {
      disabled: busy,
      isLatest,
      onSend: (text) => void send(text),
      onNavigate: (href) => {
        if (expanded) setExpanded(false)
        router.push(href)
        const widgetId = new URL(href, window.location.origin).searchParams.get('widget')
        if (widgetId && href.split('?')[0] === pathnameRef.current) {
          window.setTimeout(() => window.dispatchEvent(new CustomEvent(FOCUS_WIDGET_EVENT, { detail: widgetId })), 200)
        }
      },
      onAction: (action) => handleAction(surface, action),
      onPreviewCreate: (blockIndex, preview) => void handlePreviewCreate(surface, message.id, blockIndex, preview),
      onPreviewCancel: (blockIndex) => void handlePreviewCancel(surface, message.id, blockIndex),
      onConfirm: (blockIndex, confirm, accepted, dontAskAgain) => void handleConfirm(message.id, blockIndex, confirm, accepted, dontAskAgain),
      onSessionFeedback: (blockIndex, patch) => {
        patchBlock(message.id, blockIndex, (block) => (block.kind === 'session-feedback' ? { ...block, ...patch } : block))
        logAudit({
          surface: 'coach',
          tool: patch.flagged ? 'session_flagged' : 'session_rating',
          category: 'session',
          params: { session_id: coachMemoryRef.current.sessionId, ...patch },
          status: 'success',
          message: patch.flagged ? 'Session flagged for review' : `Session rated ${patch.rating === 'up' ? 'helpful' : 'not helpful'}`,
          latencyMs: 0,
        })
      },
      onNewSession: resetChat,
    }
  }

  /* ------------------------------ Launcher drag ------------------------------ */

  function beginDrag(event: React.PointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originLeft: position.left, originTop: position.top, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    drag.moved = true
    setDragging(true)
    setPosition(clampPosition(drag.originLeft + dx, drag.originTop + dy))
  }

  function endDrag(event: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (!drag.moved) return
    suppressClickRef.current = true
    const next = clampPosition(drag.originLeft + event.clientX - drag.startX, drag.originTop + event.clientY - drag.startY)
    setPosition(next)
    window.localStorage.setItem(POSITION_KEY, JSON.stringify(next))
  }

  /* ------------------------------ Render ------------------------------ */

  if (!hydrated || !pathname.startsWith('/lifecycle/analytics')) return null

  if (!open) {
    const unread = unreadNudgeCount(nudges)
    return (
      <button
        type="button"
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
          }
          setOpen(true)
        }}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{ left: position.left, top: position.top }}
        className={cn(
          'fixed z-40 flex touch-none items-center gap-2 rounded-full bg-[#1B87E6] px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_24px_rgba(15,23,42,0.18)] hover:bg-[#0D66BF]',
          dragging ? 'cursor-grabbing' : 'cursor-pointer',
        )}
        aria-label={`Open ${EX_AGENT_NAME}`}
        title="Click to open, drag to move"
      >
        <span className="wm-auto-awesome text-base leading-none" aria-hidden />
        {EX_AGENT_NAME}
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white ring-2 ring-white">{unread}</span>
        ) : null}
      </button>
    )
  }

  const empty = messages.length === 0
  const lastMessage = messages[messages.length - 1]
  const waiting = busy && !liveThinking && !streaming && lastMessage?.role === 'user'
  const showQuestions = Boolean(flow) && !historyOpen
  const column = expanded ? 'mx-auto w-full max-w-[720px]' : 'w-full'
  const headerButton = 'flex size-8 items-center justify-center rounded text-[#5B7BC0] hover:bg-[#E3EBFA] hover:text-[#1B3380]'
  const toolButton = 'flex size-8 items-center justify-center rounded text-[#545E6B] hover:bg-[#F0F4FA] disabled:opacity-40'

  return (
    <section
      aria-label={EX_AGENT_NAME}
      className={cn('fixed bottom-9 right-0 z-40 flex flex-col border-l border-[#DBDBDB] bg-white', user.isImpersonating ? 'top-[84px]' : 'top-12')}
      style={{ width: expanded ? '100%' : `min(${PANEL_WIDTH}px, 100vw)` }}
    >
      <header className="flex h-12 shrink-0 items-center justify-between bg-[#F5F8FF] pl-4 pr-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#1B3380]">
          <span className="wm-auto-awesome text-lg leading-none" aria-hidden />
          {EX_AGENT_NAME}
        </h2>
        <div className="flex items-center">
          <button type="button" className={headerButton} onClick={() => setExpanded((current) => !current)} aria-label={expanded ? 'Return to side panel' : 'Open full view'} title={expanded ? 'Return to side panel' : 'Open full view'}>
            <span className={cn('text-xl leading-none', expanded ? 'wm-close-fullscreen' : 'wm-open-in-new')} aria-hidden />
          </button>
          <button
            type="button"
            className={headerButton}
            onClick={() => {
              setExpanded(false)
              setOpen(false)
            }}
            aria-label="Minimize"
            title="Minimize"
          >
            <span className="wm-minimize text-xl leading-none" aria-hidden />
          </button>
        </div>
      </header>

      <div className="flex shrink-0 items-center justify-end px-2 pt-2">
        <button
          type="button"
          className={cn(toolButton, historyOpen && 'bg-[#F0F4FA] text-[#1B3380]')}
          aria-pressed={historyOpen}
          aria-label="Your chats"
          title="Your chats"
          onClick={() => {
            setHistory(loadChatHistory())
            setHistoryOpen((current) => !current)
          }}
        >
          <span className="wm-history text-xl leading-none" aria-hidden />
        </button>
        <button type="button" className={toolButton} disabled={busy} aria-label="New chat" title="New chat" onClick={resetChat}>
          <span className="wm-add text-2xl leading-none" aria-hidden />
        </button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
        <div ref={contentRef} className={cn(column, empty && !historyOpen && 'flex min-h-full flex-col')}>
          {historyOpen ? (
            <AgentHistory
              sessions={history}
              prefs={prefs}
              disabled={busy}
              onOpen={restoreSession}
              onDelete={(id) => {
                deleteChatSession(id)
                if (id === chatId) setChatId(undefined)
                setHistory(loadChatHistory())
              }}
              onBack={() => setHistoryOpen(false)}
              onPrefsChange={(next) => {
                setNudgePreferences(next)
                setPrefs(next)
                showToast({ variant: 'success', message: 'Nudge preferences saved' })
              }}
            />
          ) : empty ? (
            <>
              <div className="pt-1 text-center">
                <p className="text-[28px] leading-9 text-[#1B3380]">Hi {user.name.split(' ')[0]}!</p>
                <p className="mt-1.5 text-[15px] text-gray-800">What should we work on today?</p>
              </div>
              <div role="group" aria-label="Coaching topics" className="mx-auto mt-5 flex w-full max-w-[360px] flex-col gap-1.5">
                {COACH_START_TOPICS.map((topicId) => {
                  const topic = COACH_TOPIC_BY_ID[topicId]
                  return (
                    <button
                      key={topicId}
                      type="button"
                      disabled={busy}
                      title={topic.description}
                      onClick={() => void startCoachTopic(topicId)}
                      className="group flex items-center gap-2.5 rounded-md border border-[#DCE5F7] bg-white px-3 py-2 text-left text-sm text-gray-800 transition-colors hover:border-[#0D66BF] hover:bg-[#0D66BF] hover:text-white"
                    >
                      <span className={cn(topic.icon, 'shrink-0 text-lg leading-none text-[#1B87E6] group-hover:text-white')} aria-hidden />
                      <span className="min-w-0">{topic.label}</span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-auto flex flex-col gap-2.5 pt-6">
                {startPrompts(ctx).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={busy}
                    onClick={() => void send(prompt)}
                    className="rounded-[3px] bg-[#F5F8FF] px-2.5 py-2.5 text-left text-sm text-[#545E6B] transition-colors hover:bg-[#0D66BF] hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {messages.map((message) => {
                if (message.role === 'user') return <UserMessage key={message.id} message={message} />
                const isLatest = message.id === lastMessage?.id
                const settled = !(isLatest && busy)
                const openQuestion = message.blocks.some(
                  (block) =>
                    block.kind === 'session-feedback' ||
                    (block.kind === 'options' && Boolean(block.title)) ||
                    ((block.kind === 'preview' || block.kind === 'confirm') && block.status === 'pending'),
                )
                return (
                  <AgentMessage
                    key={message.id}
                    message={message}
                    liveStep={liveThinking?.messageId === message.id ? liveThinking.step : null}
                    streamingIndex={streaming?.messageId === message.id ? streaming.index : null}
                    showActions={settled && message.blocks.length > 0 && !openQuestion && !(isLatest && flow)}
                    handlers={blockHandlers(message, isLatest)}
                    onCopy={(text) => void copyMessage(text)}
                    onRate={(rating) => rateMessage(message, { feedback: rating })}
                    onFlag={() => rateMessage(message, { flagged: true })}
                    onRegenerate={isLatest && message.regenerate && !busy ? () => void regenerate(message) : undefined}
                  />
                )
              })}
              {waiting ? (
                <div role="status" className="flex items-center gap-2.5 text-[15px] text-[#545E6B]">
                  <span className="size-4 animate-spin rounded-full border-2 border-[#C9D3E6] border-t-[#545E6B]" aria-hidden />
                  Thinking...
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <div className={cn('shrink-0 border-t', showQuestions ? 'border-[#F5F8FF] bg-[#F5F8FF]' : 'border-[#C9D8F5] bg-white')}>
        <div className={column}>
          {flow && showQuestions ? <QuestionPanel flow={flow} disabled={busy} onChange={updateFlow} onConfirm={(answered) => void confirmFlow(answered)} /> : null}
          <form
            className="p-2"
            onSubmit={(event) => {
              event.preventDefault()
              void send(draft)
            }}
          >
            <div className="flex items-end gap-2 rounded border border-[#B9CBEF] bg-white py-2 pl-3 pr-2 focus-within:border-[#1B87E6]">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void send(draft)
                  }
                }}
                rows={1}
                aria-label="Message"
                placeholder={showQuestions ? 'Write down other details' : 'Ask or tell the agent something about your folder'}
                className="max-h-28 min-h-8 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm leading-5 text-gray-900 outline-none [field-sizing:content] placeholder:text-[#8A94A6]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || busy}
                aria-label="Send"
                className="flex size-8 shrink-0 items-center justify-center rounded text-[#1B87E6] hover:bg-[#F0F4FA] disabled:text-[#545E6B] disabled:hover:bg-transparent"
              >
                <span className="wm-send text-xl leading-none" aria-hidden />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
