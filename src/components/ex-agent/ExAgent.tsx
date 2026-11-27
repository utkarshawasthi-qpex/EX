'use client'

import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { EX_AGENT_MODEL_LABEL, EX_AGENT_NAME, EX_COACH_NAME } from '@/data/mock/exAgent'
import { COACH_TOPIC_BY_ID, type CoachTopicId } from '@/data/mock/exCoach'
import { EMPTY_AGENT_MEMORY, cancelPreview, chainStepResult, commitPreview, resolveConfirm, runAgentTurn } from '@/lib/agent/agentEngine'
import { logAudit } from '@/lib/agent/audit'
import { setSkipDestructiveConfirm } from '@/lib/agent/confirmPrefs'
import { endSessionTurn, handoffChain, newCoachMemory, runCoachTurn, startFromNudge, startTopic } from '@/lib/agent/coachEngine'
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
import {
  archiveChatSession,
  deleteChatSession,
  loadChatHistory,
  type SavedChatSession,
} from '@/lib/agent/sessionHistory'
import { suggestPrompts } from '@/lib/agent/suggestions'
import type {
  ActionButton,
  AgentBlock,
  AgentEffect,
  AgentMemory,
  AgentPageContext,
  AgentTurn,
  ChainStep,
  ChatMessage,
  CoachMemory,
  ConfirmPayload,
  InitiativePreview,
  Nudge,
  NudgePreferences,
  PreviewPayload,
} from '@/lib/agent/types'
import { deliverExAgentCommand } from '@/lib/exAgent'
import { getCurrentUser } from '@/lib/userContext'
import { cn } from '@/lib/utils'
import { CoachHome } from './CoachHome'
import { MessageBlock, type BlockHandlers } from './MessageBlocks'
import { NudgeEmailModal } from './NudgeEmailModal'
import { streamDurationMs } from './RichText'

type Surface = 'agent' | 'coach'

type Persisted = {
  open: boolean
  expanded: boolean
  tab: Surface
  messages: Record<Surface, ChatMessage[]>
  agentMemory: AgentMemory
  coachMemory: CoachMemory
}

const SESSION_KEY = 'ex_agent_session_v2'
const POSITION_KEY = 'ex_agent_position_v1'
const YES_PATTERN = /^(yes|yep|yeah|sure|create it|create|looks good|go ahead|do it|confirm|ok|okay)\b/
const NO_PATTERN = /^(cancel|never ?mind|no\b|nope|stop)/
const LAUNCHER_W = 140
const LAUNCHER_H = 48
const DRAG_THRESHOLD = 6

type AgentPosition = { left: number; top: number }

function defaultPosition(): AgentPosition {
  if (typeof window === 'undefined') return { left: 24, top: 24 }
  return {
    left: Math.max(16, window.innerWidth - LAUNCHER_W - 24),
    top: Math.max(16, window.innerHeight - LAUNCHER_H - 24),
  }
}

function readPosition(): AgentPosition {
  if (typeof window === 'undefined') return defaultPosition()
  try {
    const raw = window.localStorage.getItem(POSITION_KEY)
    if (!raw) return defaultPosition()
    const parsed = JSON.parse(raw) as AgentPosition
    if (typeof parsed.left !== 'number' || typeof parsed.top !== 'number') return defaultPosition()
    return clampPosition(parsed.left, parsed.top)
  } catch {
    return defaultPosition()
  }
}

function clampPosition(left: number, top: number): AgentPosition {
  if (typeof window === 'undefined') return { left, top }
  const maxLeft = Math.max(8, window.innerWidth - LAUNCHER_W - 8)
  const maxTop = Math.max(8, window.innerHeight - LAUNCHER_H - 8)
  return {
    left: Math.min(Math.max(8, left), maxLeft),
    top: Math.min(Math.max(8, top), maxTop),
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

function ThinkingTrace({ steps, live }: { steps: string[]; live: number | null }) {
  const [open, setOpen] = useState(false)
  if (steps.length === 0) return null
  if (live !== null) {
    return (
      <ul className="flex flex-col gap-1 rounded-lg bg-gray-50 px-2.5 py-2 text-xs text-gray-500">
        {steps.slice(0, live + 1).map((step, index) => (
          <li key={step} className="flex items-center gap-1.5">
            <span className={cn('text-sm', index === live ? 'wm-autorenew animate-spin text-[#1A73E8]' : 'wm-check text-green-600')} aria-hidden />
            {step}
            {index === live ? '…' : ''}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="text-[11px] text-gray-400">
      <button type="button" className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-gray-50 hover:text-gray-600" onClick={() => setOpen((current) => !current)}>
        <span className="wm-auto-awesome text-xs" aria-hidden />
        Thought for a moment
        <span className={open ? 'wm-expand-less' : 'wm-expand-more'} aria-hidden />
      </button>
      {open ? (
        <ul className="mt-1 space-y-0.5 rounded-md bg-gray-50 px-2.5 py-1.5">
          {steps.map((step) => (
            <li key={step} className="flex gap-1.5">
              <span className="text-gray-300">·</span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function ExAgent() {
  const pathname = usePathname()
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const user = getCurrentUser()

  const [hydrated, setHydrated] = useState(false)
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState<Surface>('agent')
  const [messages, setMessages] = useState<Record<Surface, ChatMessage[]>>({ agent: [], coach: [] })
  const [agentMemory, setAgentMemory] = useState<AgentMemory>(EMPTY_AGENT_MEMORY)
  const [coachMemory, setCoachMemory] = useState<CoachMemory>(() => newCoachMemory())
  const [busy, setBusy] = useState<Surface | null>(null)
  const [streaming, setStreaming] = useState<string | null>(null)
  const [liveThinking, setLiveThinking] = useState<{ messageId: string; step: number } | null>(null)
  const [drafts, setDrafts] = useState<Record<Surface, string>>({ agent: '', coach: '' })
  const [ctx, setCtx] = useState<AgentPageContext>(() => capturePageContext(pathname))
  const [nudges, setNudges] = useState<Nudge[]>([])
  const [prefs, setPrefs] = useState<NudgePreferences>({ channel: 'both', emailUnsubscribed: false })
  const [emailNudge, setEmailNudge] = useState<Nudge | null>(null)
  const [history, setHistory] = useState<SavedChatSession[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)

  const [position, setPosition] = useState<AgentPosition>(defaultPosition)
  const [dragging, setDragging] = useState(false)

  const messagesRef = useRef(messages)
  const agentMemoryRef = useRef(agentMemory)
  const coachMemoryRef = useRef(coachMemory)
  const ctxRef = useRef(ctx)
  const pathnameRef = useRef(pathname)
  const listRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const busyRef = useRef<Surface | null>(null)
  const openNudgeRef = useRef<((nudge: Nudge) => Promise<void>) | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originLeft: number
    originTop: number
    moved: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)
  const updateAgentMemory = useCallback((memory: AgentMemory) => {
    agentMemoryRef.current = memory
    setAgentMemory(memory)
  }, [])
  const updateCoachMemory = useCallback((memory: CoachMemory) => {
    coachMemoryRef.current = memory
    setCoachMemory(memory)
  }, [])
  const updateMessages = useCallback((surface: Surface, fn: (current: ChatMessage[]) => ChatMessage[]) => {
    const next = { ...messagesRef.current, [surface]: fn(messagesRef.current[surface]) }
    messagesRef.current = next
    setMessages(next)
  }, [])
  const setBusyState = useCallback((value: Surface | null) => {
    busyRef.current = value
    setBusy(value)
  }, [])

  /* ------------------------------ Hydration ------------------------------ */

  useEffect(() => {
    const saved = readSession()
    if (saved) {
      setOpen(saved.open)
      setExpanded(saved.expanded)
      setTab(saved.tab)
      messagesRef.current = saved.messages
      setMessages(saved.messages)
      updateAgentMemory(saved.agentMemory ?? EMPTY_AGENT_MEMORY)
      updateCoachMemory(saved.coachMemory ?? newCoachMemory())
    }
    setNudges(syncNudges())
    setPrefs(getNudgePreferences())
    setHydrated(true)

    setHistory(loadChatHistory())
    setPosition(readPosition())
    setHydrated(true)

    function onResize() {
      setPosition((current) => clampPosition(current.left, current.top))
    }
    window.addEventListener('resize', onResize)

    function onNudges() {
      setNudges(loadNudges())
      setPrefs(getNudgePreferences())
    }
    function onOpenAgent(event: Event) {
      const tab = (event as CustomEvent<{ tab?: Surface }>).detail?.tab ?? 'agent'
      setOpen(true)
      setTab(tab)
    }
    function onOpenNudge(event: Event) {
      const nudgeId = (event as CustomEvent<{ nudgeId: string }>).detail?.nudgeId
      if (!nudgeId) return
      const nudge = loadNudges().find((item) => item.id === nudgeId)
      if (!nudge) return
      void openNudgeRef.current?.(nudge)
    }
    window.addEventListener(NUDGES_EVENT, onNudges)
    window.addEventListener(OPEN_EX_AGENT_EVENT, onOpenAgent)
    window.addEventListener(OPEN_COACH_NUDGE_EVENT, onOpenNudge)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener(NUDGES_EVENT, onNudges)
      window.removeEventListener(OPEN_EX_AGENT_EVENT, onOpenAgent)
      window.removeEventListener(OPEN_COACH_NUDGE_EVENT, onOpenNudge)
    }
  }, [updateAgentMemory, updateCoachMemory])

  useEffect(() => {
    if (!hydrated) return
    const payload: Persisted = { open, expanded, tab, messages, agentMemory, coachMemory }
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload))
  }, [hydrated, open, expanded, tab, messages, agentMemory, coachMemory])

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
    if (!content || !list) return
    const observer = new ResizeObserver(() => {
      list.scrollTop = list.scrollHeight
    })
    observer.observe(content)
    list.scrollTop = list.scrollHeight
    return () => observer.disconnect()
  }, [open, tab, coachMemory.stage])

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
    (surface: Surface, messageId: string, block: AgentBlock) => {
      let index = 0
      updateMessages(surface, (current) =>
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
    (surface: Surface, messageId: string, blockIndex: number, fn: (block: AgentBlock) => AgentBlock) => {
      updateMessages(surface, (current) =>
        current.map((message) =>
          message.id === messageId ? { ...message, blocks: message.blocks.map((block, index) => (index === blockIndex ? fn(block) : block)) } : message,
        ),
      )
    },
    [updateMessages],
  )

  const streamBlocks = useCallback(
    async (surface: Surface, messageId: string, blocks: AgentBlock[]) => {
      for (const block of blocks) {
        const index = appendBlock(surface, messageId, block)
        if (block.kind === 'text') {
          setStreaming(`${messageId}:${index}`)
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
    async (surface: Surface, messageId: string, chain: { title: string; steps: ChainStep[] }) => {
      let steps = chain.steps.map((step) => ({ ...step, status: 'pending' as const }) as ChainStep)
      const blockIndex = appendBlock(surface, messageId, { kind: 'steps', title: chain.title, steps })
      const setSteps = (next: ChainStep[]) => {
        steps = next
        patchBlock(surface, messageId, blockIndex, () => ({ kind: 'steps', title: chain.title, steps: next }))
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
          await streamBlocks(surface, messageId, [
            { kind: 'tools', calls },
            { kind: 'text', text: `I stopped at step ${index + 1} — ${result.error?.message ?? 'it failed'}. I didn't run the remaining steps, so nothing after that was changed.` },
          ])
          return { ok: false, bag }
        }
        Object.assign(bag, result.data ?? {})
        if (result.deepLink) bag[`${steps[index].tool}_link`] = result.deepLink
        setSteps(steps.map((step, i) => (i === index ? { ...step, status: 'done', detail: result.summary } : step)))
      }
      await streamBlocks(surface, messageId, [{ kind: 'tools', calls }])
      return { ok: true, bag }
    },
    [appendBlock, patchBlock, streamBlocks],
  )

  const playTurn = useCallback(
    async (surface: Surface, turn: AgentTurn, afterChain?: (bag: Record<string, unknown>) => { blocks: AgentBlock[]; effects?: AgentEffect[] }) => {
      const id = nextId()
      updateMessages(surface, (current) => [...current, { id, role: 'assistant', blocks: [], createdAt: new Date().toISOString(), thinking: turn.thinking }])
      for (let step = 0; step < turn.thinking.length; step += 1) {
        setLiveThinking({ messageId: id, step })
        await wait(380 + Math.random() * 320)
      }
      setLiveThinking(null)
      await streamBlocks(surface, id, turn.blocks)
      runEffects(turn.effects)
      if (turn.chain) {
        const outcome = await runChain(surface, id, turn.chain)
        if (outcome.ok) {
          const follow = afterChain
            ? afterChain(outcome.bag)
            : {
                blocks: [
                  { kind: 'text' as const, text: turn.chain.successText ?? 'All steps completed.' },
                  {
                    kind: 'actions' as const,
                    actions: [
                      ...(outcome.bag.create_dashboard_link ? [{ kind: 'navigate' as const, label: 'Open dashboard', href: String(outcome.bag.create_dashboard_link), primary: true }] : []),
                      ...(outcome.bag.file_name
                        ? [{ kind: 'export-download' as const, label: `Download ${String(outcome.bag.file_name)}`, format: (String(outcome.bag.format) as 'pdf' | 'pptx' | 'csv') ?? 'pdf', fileName: String(outcome.bag.file_name) }]
                        : []),
                    ],
                  },
                ],
                effects: ctxRef.current.pageType === 'dashboards' ? [{ kind: 'command' as const, command: { type: 'reload-dashboards' as const } }] : [],
              }
          await streamBlocks(surface, id, follow.blocks)
          runEffects(follow.effects)
        }
      }
    },
    [runChain, runEffects, streamBlocks, updateMessages],
  )

  const supersedePending = useCallback(
    (surface: Surface) => {
      updateMessages(surface, (current) =>
        current.map((message) =>
          message.blocks.some((block) => block.kind === 'preview' && block.status === 'pending')
            ? { ...message, blocks: message.blocks.map((block) => (block.kind === 'preview' && block.status === 'pending' ? { ...block, status: 'superseded' as const } : block)) }
            : message,
        ),
      )
    },
    [updateMessages],
  )

  function findPendingPreview(surface: Surface): { messageId: string; blockIndex: number; preview: PreviewPayload } | null {
    const list = messagesRef.current[surface]
    for (let m = list.length - 1; m >= 0; m -= 1) {
      const blockIndex = list[m].blocks.findIndex((block) => block.kind === 'preview' && block.status === 'pending')
      if (blockIndex >= 0) {
        const block = list[m].blocks[blockIndex] as Extract<AgentBlock, { kind: 'preview' }>
        return { messageId: list[m].id, blockIndex, preview: block.preview }
      }
    }
    return null
  }

  /* ------------------------------ Coach chain ------------------------------ */

  const coachHandoff = useCallback(
    async (preview: InitiativePreview) => {
      const chain = handoffChain(preview)
      await playTurn('coach', { thinking: ['Planning the tool calls'], blocks: [{ kind: 'text', text: `Creating **${preview.name}** with ${preview.tasks.length} tasks and linking it to ${preview.driverLabel}…` }], chain }, (bag) => {
        const initiativeId = String(bag.initiative_id ?? '')
        updateCoachMemory({ ...coachMemoryRef.current, initiativeId, stage: 'done' })
        return {
          blocks: [
            {
              kind: 'text',
              text: `Done — **${preview.name}** is in Action planning with ${preview.tasks.length} task${preview.tasks.length === 1 ? '' : 's'}, linked to the ${preview.driverLabel} driver. I saved a short summary of this conversation on the initiative so you can come back to the reasoning.`,
            },
            { kind: 'actions', actions: [{ kind: 'navigate', label: 'Open in Action planning', href: String(bag.create_initiative_link ?? '/lifecycle/analytics/action-plans/list'), primary: true }] },
            { kind: 'options', options: [{ label: 'End session', send: 'End session' }] },
          ],
          effects: [{ kind: 'toast', variant: 'success', message: `Initiative “${preview.name}” created` }],
        }
      })
    },
    [playTurn, updateCoachMemory],
  )

  /* ------------------------------ Handlers ------------------------------ */

  async function handlePreviewCreate(surface: Surface, messageId: string, blockIndex: number, preview: PreviewPayload) {
    if (busyRef.current) return
    setBusyState(surface)
    patchBlock(surface, messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, preview, status: 'committed' } : block))
    if (surface === 'coach' && preview.kind === 'create_initiative') {
      await coachHandoff(preview)
    } else {
      const ctxNow = capturePageContext(pathnameRef.current)
      ctxRef.current = ctxNow
      const { turn, memory } = commitPreview(preview, ctxNow, agentMemoryRef.current)
      updateAgentMemory(memory)
      if (turn.blocks.some((block) => block.kind === 'preview')) {
        patchBlock(surface, messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, status: 'superseded' } : block))
      }
      await playTurn('agent', turn)
    }
    setBusyState(null)
  }

  async function handlePreviewCancel(surface: Surface, messageId: string, blockIndex: number) {
    if (busyRef.current) return
    setBusyState(surface)
    patchBlock(surface, messageId, blockIndex, (block) => (block.kind === 'preview' ? { ...block, status: 'cancelled' } : block))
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
          { kind: 'text', text: "No problem — nothing was created. The plan stays here in the conversation if you change your mind." },
          { kind: 'options', options: [{ label: 'End session', send: 'End session' }] },
        ],
      })
    }
    setBusyState(null)
  }

  async function handleConfirm(
    messageId: string,
    blockIndex: number,
    confirm: ConfirmPayload,
    accepted: boolean,
    dontAskAgain?: boolean,
  ) {
    if (busyRef.current) return
    if (accepted && dontAskAgain) setSkipDestructiveConfirm(true)
    setBusyState('agent')
    patchBlock('agent', messageId, blockIndex, (block) =>
      block.kind === 'confirm' ? { ...block, status: accepted ? 'confirmed' : 'cancelled' } : block,
    )
    const ctxNow = capturePageContext(pathnameRef.current)
    ctxRef.current = ctxNow
    const { turn, memory } = resolveConfirm(confirm, accepted, ctxNow, agentMemoryRef.current)
    updateAgentMemory(memory)
    await playTurn('agent', turn)
    setBusyState(null)
  }

  async function send(surface: Surface, raw: string) {
    const text = raw.trim()
    if (!text || busyRef.current) return
    setDrafts((current) => ({ ...current, [surface]: '' }))

    const pending = findPendingPreview(surface)
    const lower = text.toLowerCase()
    if (pending && YES_PATTERN.test(lower) && !/\b(but|skip|without|except)\b/.test(lower)) {
      updateMessages(surface, (current) => [...current, { id: nextId(), role: 'user', blocks: [{ kind: 'text', text }], createdAt: new Date().toISOString() }])
      await handlePreviewCreate(surface, pending.messageId, pending.blockIndex, pending.preview)
      return
    }
    if (pending && NO_PATTERN.test(lower)) {
      updateMessages(surface, (current) => [...current, { id: nextId(), role: 'user', blocks: [{ kind: 'text', text }], createdAt: new Date().toISOString() }])
      await handlePreviewCancel(surface, pending.messageId, pending.blockIndex)
      return
    }

    updateMessages(surface, (current) => [...current, { id: nextId(), role: 'user', blocks: [{ kind: 'text', text }], createdAt: new Date().toISOString() }])
    setBusyState(surface)

    if (surface === 'agent') {
      const ctxNow = capturePageContext(pathnameRef.current)
      ctxRef.current = ctxNow
      setCtx(ctxNow)
      const { turn, memory } = runAgentTurn(text, ctxNow, agentMemoryRef.current)
      updateAgentMemory(memory)
      if (turn.blocks.some((block) => block.kind === 'preview')) supersedePending('agent')
      await playTurn('agent', turn)
    } else if (/^(end session|wrap up|end the session)$/i.test(text)) {
      const { turn, memory } = endSessionTurn(coachMemoryRef.current)
      updateCoachMemory(memory)
      await playTurn('coach', turn)
    } else {
      const { turn, memory } = runCoachTurn(text, coachMemoryRef.current)
      updateCoachMemory(memory)
      if (turn.blocks.some((block) => block.kind === 'preview')) supersedePending('coach')
      await playTurn('coach', turn)
    }
    setBusyState(null)
  }

  function handleAction(surface: Surface, action: ActionButton) {
    switch (action.kind) {
      case 'navigate':
        router.push(action.href)
        return
      case 'retry':
        void send(surface, action.send)
        return
      case 'flag':
        logAudit({ surface, tool: 'flag_permission_request', category: 'fallback', params: { to: action.to }, status: 'success', message: `Permission request flagged to ${action.to}`, latencyMs: 0 })
        showToast({ variant: 'success', message: `Flagged to ${action.to} — they'll get a notification` })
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

  async function startCoachTopic(topicId: CoachTopicId) {
    if (busyRef.current) return
    const fresh = coachMemoryRef.current.stage === 'pick' ? coachMemoryRef.current : newCoachMemory()
    if (fresh !== coachMemoryRef.current) updateMessages('coach', () => [])
    updateMessages('coach', (current) => [...current, { id: nextId(), role: 'user', blocks: [{ kind: 'text', text: `I need help with ${COACH_TOPIC_BY_ID[topicId].label.toLowerCase()}` }], createdAt: new Date().toISOString() }])
    setBusyState('coach')
    const { turn, memory } = startTopic(topicId, fresh)
    updateCoachMemory(memory)
    await playTurn('coach', turn)
    setBusyState(null)
  }

  async function openNudge(nudge: Nudge) {
    if (busyRef.current) return
    markNudgeRead(nudge.id)
    setOpen(true)
    setTab('coach')
    updateMessages('coach', () => [])
    setBusyState('coach')
    setHistoryOpen(false)
    if (messagesRef.current.coach.length > 0) {
      archiveChatSession({
        surface: 'coach',
        messages: messagesRef.current.coach,
        coachMemory: coachMemoryRef.current,
        title: coachMemoryRef.current.topicId
          ? COACH_TOPIC_BY_ID[coachMemoryRef.current.topicId]?.label
          : undefined,
      })
      setHistory(loadChatHistory())
    }
    updateMessages('coach', () => [])
    setBusyState('coach')
    const { turn, memory } = startFromNudge(nudge, newCoachMemory())
    updateCoachMemory(memory)
    await playTurn('coach', turn)
    setBusyState(null)
  }
  openNudgeRef.current = openNudge

  async function endCoachSession() {
    if (busyRef.current) return
    const memory = coachMemoryRef.current
    if (memory.stage === 'pick' || memory.stage === 'ended') {
      resetCoach()
      return
    }
    setBusyState('coach')
    const result = endSessionTurn(memory)
    updateCoachMemory(result.memory)
    await playTurn('coach', result.turn)
    setBusyState(null)
  }

  function resetCoach() {
    if (messagesRef.current.coach.length > 0) {
      archiveChatSession({
        surface: 'coach',
        messages: messagesRef.current.coach,
        coachMemory: coachMemoryRef.current,
        title: coachMemoryRef.current.topicId
          ? COACH_TOPIC_BY_ID[coachMemoryRef.current.topicId]?.label
          : undefined,
      })
      setHistory(loadChatHistory())
    }
    updateMessages('coach', () => [])
    updateCoachMemory(newCoachMemory())
  }

  function newAgentChat() {
    if (busyRef.current) return
    if (messagesRef.current.agent.length > 0) {
      archiveChatSession({
        surface: 'agent',
        messages: messagesRef.current.agent,
        agentMemory: agentMemoryRef.current,
      })
      setHistory(loadChatHistory())
    }
    updateMessages('agent', () => [])
    updateAgentMemory(EMPTY_AGENT_MEMORY)
    setHistoryOpen(false)
    showToast({ variant: 'info', message: 'Started a new chat' })
  }

  function restoreSession(session: SavedChatSession) {
    if (busyRef.current) return
    setTab(session.surface)
    setHistoryOpen(false)
    updateMessages(session.surface, () => session.messages)
    if (session.surface === 'agent' && session.agentMemory) updateAgentMemory(session.agentMemory)
    if (session.surface === 'coach' && session.coachMemory) updateCoachMemory(session.coachMemory)
  }

  function rateMessage(messageId: string, patch: { feedback?: 'up' | 'down'; flagged?: boolean }) {
    updateMessages('coach', (current) => current.map((message) => (message.id === messageId ? { ...message, ...patch } : message)))
    logAudit({
      surface: 'coach',
      tool: patch.flagged ? 'response_flagged' : 'response_feedback',
      category: 'session',
      params: { message_id: messageId, ...patch },
      status: 'success',
      message: patch.flagged ? 'Coach response flagged for review' : `Response rated ${patch.feedback === 'up' ? 'helpful' : 'not helpful'}`,
      latencyMs: 0,
    })
    if (patch.flagged) showToast({ variant: 'info', message: 'Flagged for review — thanks for letting us know' })
  }

  function blockHandlers(surface: Surface, message: ChatMessage): BlockHandlers {
    return {
      disabled: busy !== null,
      onSend: (text) => void send(surface, text),
      onNavigate: (href) => {
        router.push(href)
        const widgetId = new URL(href, window.location.origin).searchParams.get('widget')
        if (widgetId && href.split('?')[0] === pathnameRef.current) {
          window.setTimeout(() => window.dispatchEvent(new CustomEvent(FOCUS_WIDGET_EVENT, { detail: widgetId })), 200)
        }
      },
      onAction: (action) => handleAction(surface, action),
      onPreviewCreate: (blockIndex, preview) => void handlePreviewCreate(surface, message.id, blockIndex, preview),
      onPreviewCancel: (blockIndex) => void handlePreviewCancel(surface, message.id, blockIndex),
      onConfirm: (blockIndex, confirm, accepted, dontAskAgain) =>
        void handleConfirm(message.id, blockIndex, confirm, accepted, dontAskAgain),
      onSessionFeedback: (blockIndex, patch) => {
        patchBlock(surface, message.id, blockIndex, (block) =>
          block.kind === 'session-feedback' ? { ...block, ...patch } : block,
        )
        logAudit({
          surface: 'coach',
          tool: patch.flagged ? 'session_flagged' : 'session_rating',
          category: 'session',
          params: { session_id: coachMemoryRef.current.sessionId, ...patch },
          status: 'success',
          message: patch.flagged
            ? 'Session flagged for review'
            : `Session rated ${patch.rating === 'up' ? 'helpful' : 'not helpful'}`,
          latencyMs: 0,
        })
      },
      onNewSession: resetCoach,
    }
  }

  /* ------------------------------ Render ------------------------------ */

  const unread = unreadNudgeCount(nudges)
  const list = messages[tab]
  const draft = drafts[tab]
  const coachTopic = coachMemory.topicId ? COACH_TOPIC_BY_ID[coachMemory.topicId] : null
  const suggestions =
    tab === 'agent' && list.length === 0 && !draft && busy === null ? suggestPrompts(ctx, 4) : []
  const showCoachHome = tab === 'coach' && list.length === 0
  const coachEnded = tab === 'coach' && coachMemory.stage === 'ended'

  function renderMessage(surface: Surface, message: ChatMessage) {
    if (message.role === 'user') {
      const textBlock = message.blocks[0]
      return (
        <div key={message.id} className="flex justify-end">
          <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-blue-100 bg-[#E8F0FE] px-3.5 py-2 text-sm text-gray-900">
            {textBlock?.kind === 'text' ? textBlock.text : ''}
          </div>
        </div>
      )
    }
    const live = liveThinking?.messageId === message.id ? liveThinking.step : null
    const showRating = surface === 'coach' && busy === null && message.blocks.some((block) => block.kind === 'text') && !message.blocks.some((block) => block.kind === 'session-feedback')
    return (
      <div key={message.id} className="flex gap-2.5">
        <span
          className={cn(
            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border',
            surface === 'agent' ? 'border-blue-100 bg-[#E8F0FE] text-[#1A56B8]' : 'border-teal-100 bg-teal-50 text-teal-700',
          )}
        >
          <span className={cn('text-sm', surface === 'agent' ? 'wm-auto-awesome' : 'wm-psychology')} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <ThinkingTrace steps={message.thinking ?? []} live={live} />
          {message.blocks.map((block, index) => (
            <MessageBlock
              key={index}
              block={block}
              index={index}
              streaming={streaming === `${message.id}:${index}`}
              onStreamDone={() => undefined}
              handlers={blockHandlers(surface, message)}
            />
          ))}
          {showRating ? (
            <div className="flex items-center gap-0.5 text-gray-400">
              {(['up', 'down'] as const).map((rating) => (
                <button
                  key={rating}
                  type="button"
                  aria-label={rating === 'up' ? 'Helpful' : 'Not helpful'}
                  disabled={Boolean(message.feedback)}
                  onClick={() => rateMessage(message.id, { feedback: rating })}
                  className={cn('rounded-md p-1 hover:bg-gray-100 hover:text-gray-700', message.feedback === rating && 'bg-blue-50 text-[#1A73E8]')}
                >
                  <span className={cn('text-sm', rating === 'up' ? 'wm-thumb-up' : 'wm-thumb-down')} aria-hidden />
                </button>
              ))}
              <button
                type="button"
                aria-label="Flag response"
                disabled={message.flagged}
                onClick={() => rateMessage(message.id, { flagged: true })}
                className={cn('rounded-md p-1 hover:bg-gray-100 hover:text-gray-700', message.flagged && 'text-red-500')}
              >
                <span className="wm-flag text-sm" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  function beginDrag(event: React.PointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: position.left,
      originTop: position.top,
      moved: false,
    }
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
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* already released */
    }
    dragRef.current = null
    setDragging(false)
    if (drag.moved) {
      suppressClickRef.current = true
      setPosition((current) => {
        const next = clampPosition(current.left, current.top)
        window.localStorage.setItem(POSITION_KEY, JSON.stringify(next))
        return next
      })
    }
  }

  const panelWidth = expanded ? Math.min(780, typeof window !== 'undefined' ? window.innerWidth - 24 : 780) : Math.min(440, typeof window !== 'undefined' ? window.innerWidth - 16 : 440)
  const panelHeight = expanded
    ? typeof window !== 'undefined'
      ? Math.max(320, window.innerHeight - 96)
      : 680
    : Math.min(680, typeof window !== 'undefined' ? window.innerHeight - 96 : 680)
  const panelLeft =
    typeof window === 'undefined'
      ? position.left
      : Math.min(Math.max(8, position.left + LAUNCHER_W - panelWidth), Math.max(8, window.innerWidth - panelWidth - 8))
  const preferAbove = position.top > panelHeight + 24
  const panelTop = preferAbove
    ? Math.max(8, position.top - panelHeight - 12)
    : Math.min(
        position.top + LAUNCHER_H + 12,
        typeof window !== 'undefined' ? Math.max(8, window.innerHeight - panelHeight - 8) : position.top + LAUNCHER_H + 12,
      )

  if (!pathname.startsWith('/lifecycle/analytics')) return null
  if (!hydrated) return null

  return (
    <>
      {open ? (
        <section
          className={cn(
            'fixed z-[70] flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.10)]',
            !dragging && 'transition-[left,top,width,height] duration-200',
          )}
          style={{ left: panelLeft, top: panelTop, width: panelWidth, height: panelHeight }}
          aria-label={EX_AGENT_NAME}
        >
          <header className="shrink-0 border-b border-gray-100 bg-white">
            <div className="flex items-center justify-between gap-2 px-3">
              <button
                type="button"
                className="flex cursor-grab items-center rounded-md px-1 py-2 text-gray-300 hover:bg-gray-50 hover:text-gray-500 active:cursor-grabbing"
                aria-label="Drag to move"
                title="Drag to move"
                onPointerDown={beginDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <span className="wm-drag-indicator text-base leading-none" aria-hidden />
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-0.5" role="tablist">
                {(['agent', 'coach'] as const).map((surface) => (
                  <button
                    key={surface}
                    type="button"
                    role="tab"
                    aria-selected={tab === surface}
                    onClick={() => {
                      setTab(surface)
                      setHistoryOpen(false)
                    }}
                    className={cn(
                      'relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors',
                      tab === surface ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800',
                    )}
                  >
                    <span
                      className={cn(
                        'text-base',
                        surface === 'agent' ? 'wm-auto-awesome' : 'wm-psychology',
                        tab === surface
                          ? surface === 'agent'
                            ? 'text-[#1A73E8]'
                            : 'text-teal-600'
                          : 'text-gray-400',
                      )}
                      aria-hidden
                    />
                    {surface === 'agent' ? 'Agent' : EX_COACH_NAME}
                    {tab === surface ? (
                      <span
                        className={cn(
                          'absolute inset-x-2 -bottom-px h-0.5 rounded-full',
                          surface === 'agent' ? 'bg-[#1A73E8]' : 'bg-teal-600',
                        )}
                        aria-hidden
                      />
                    ) : null}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  className={cn(
                    'rounded-md p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-700',
                    historyOpen && 'bg-gray-50 text-gray-700',
                  )}
                  onClick={() => {
                    setHistory(loadChatHistory())
                    setHistoryOpen((current) => !current)
                  }}
                  aria-label="Chat history"
                  title="Chats & sessions"
                >
                  <span className="wm-history text-base leading-none" aria-hidden />
                </button>
                {tab === 'agent' ? (
                  <button
                    type="button"
                    className="rounded-md p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                    onClick={newAgentChat}
                    title="New chat"
                    aria-label="New chat"
                  >
                    <span className="wm-add text-base leading-none" aria-hidden />
                  </button>
                ) : coachMemory.stage !== 'pick' ? (
                  <button
                    type="button"
                    className="rounded-md px-2 py-1.5 text-xs text-gray-500 hover:bg-gray-50 hover:text-gray-800"
                    onClick={() => void endCoachSession()}
                  >
                    {coachEnded ? 'New session' : 'End'}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="rounded-md p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                  onClick={() => setExpanded((current) => !current)}
                  aria-label={expanded ? 'Collapse panel' : 'Expand panel'}
                >
                  <span className={cn('text-base leading-none', expanded ? 'wm-close-fullscreen' : 'wm-open-in-full')} aria-hidden />
                </button>
                <button
                  type="button"
                  className="rounded-md p-1.5 text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                >
                  <span className="wm-close text-lg leading-none" aria-hidden />
                </button>
              </div>
            </div>
          </header>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto bg-white px-3.5 py-4">
            <div ref={contentRef} className={cn('flex flex-col gap-4', expanded && 'mx-auto max-w-[680px]')}>
              {historyOpen ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900">Chats & sessions</p>
                    <button
                      type="button"
                      className="text-xs text-gray-500 hover:text-gray-800"
                      onClick={() => setHistoryOpen(false)}
                    >
                      Back
                    </button>
                  </div>
                  {history.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                      No saved chats yet. Start a conversation, then use New chat to archive it here.
                    </p>
                  ) : (
                    history.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-start gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5"
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => restoreSession(session)}
                        >
                          <span className="flex items-center gap-1.5 text-[11px] text-gray-400">
                            <span className={session.surface === 'agent' ? 'text-[#1A73E8]' : 'text-teal-600'}>
                              {session.surface === 'agent' ? 'Agent' : 'Coach'}
                            </span>
                            · {new Date(session.savedAt).toLocaleString()}
                          </span>
                          <span className="mt-0.5 block truncate text-sm font-medium text-gray-900">{session.title}</span>
                          {session.preview ? (
                            <span className="mt-0.5 block line-clamp-2 text-xs text-gray-500">{session.preview}</span>
                          ) : null}
                        </button>
                        <button
                          type="button"
                          className="rounded p-1 text-gray-300 hover:bg-gray-50 hover:text-gray-600"
                          aria-label="Delete chat"
                          onClick={() => {
                            deleteChatSession(session.id)
                            setHistory(loadChatHistory())
                          }}
                        >
                          <span className="wm-delete text-sm" aria-hidden />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              ) : null}

              {!historyOpen && tab === 'agent' && list.length === 0 ? (
                <div className="pt-2">
                  <p className="text-base font-semibold text-gray-900">Hi {user.name.split(' ')[0]}</p>
                  <p className="mt-1 text-sm text-gray-500">What should we do?</p>
                </div>
              ) : null}
              {!historyOpen && showCoachHome ? (
                <CoachHome
                  prefs={prefs}
                  onPickTopic={(topicId) => void startCoachTopic(topicId)}
                  onPrefsChange={(next) => {
                    setNudgePreferences(next)
                    showToast({ variant: 'success', message: 'Nudge preferences saved' })
                  }}
                />
              ) : null}
              {!historyOpen
                ? list.map((message) => renderMessage(tab, message))
                : null}
              {!historyOpen && busy === tab && !liveThinking && !streaming && list[list.length - 1]?.role === 'user' ? (
                <div className="flex items-center gap-1 pl-8 text-gray-400">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:240ms]" />
                </div>
              ) : null}
            </div>
          </div>

          {suggestions.length > 0 ? (
            <div className="shrink-0 border-t border-gray-100 bg-white px-3.5 pt-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-gray-400">Try asking</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void send('agent', prompt)}
                    className="max-w-full truncate rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-left text-xs text-gray-700 transition-colors hover:border-blue-200 hover:bg-[#F8FAFE] hover:text-[#1A56B8]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <form
            className="shrink-0 border-t border-gray-100 bg-white p-3.5"
            onSubmit={(event) => {
              event.preventDefault()
              void send(tab, draft)
            }}
          >
            <div
              className={cn(
                'flex items-end gap-2 rounded-xl border border-gray-200 bg-white px-2.5 py-2 shadow-sm transition-colors focus-within:border-[#1A73E8] focus-within:ring-2 focus-within:ring-[#1A73E8]/15',
                coachEnded && 'bg-gray-50 shadow-none',
              )}
            >
              <textarea
                value={draft}
                disabled={coachEnded}
                onChange={(event) => setDrafts((current) => ({ ...current, [tab]: event.target.value }))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void send(tab, draft)
                  }
                }}
                rows={1}
                placeholder={
                  tab === 'agent'
                    ? 'Ask or tell the Agent what to do…'
                    : coachEnded
                      ? 'Session ended — start a new session'
                      : coachMemory.stage === 'pick'
                        ? "Describe what's going on with your team…"
                        : 'Reply to the Coach…'
                }
                className="max-h-28 min-h-[28px] min-w-0 flex-1 resize-none bg-transparent py-1 text-sm text-gray-900 outline-none placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || busy !== null || coachEnded}
                aria-label="Send"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1A73E8] text-white transition-colors hover:bg-[#155fc0] disabled:bg-gray-100 disabled:text-gray-400"
              >
                <span className="wm-send text-base leading-none" aria-hidden />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-gray-400">
              <span className="min-w-0 truncate">{EX_AGENT_MODEL_LABEL} · check sources before acting</span>
              <button
                type="button"
                className="shrink-0 text-gray-500 hover:text-[#1A56B8] hover:underline"
                onClick={() => {
                  const onAdmin = pathname.startsWith('/lifecycle/analytics/admin')
                  deliverExAgentCommand({ type: 'open-admin-tab', tab: 'agent-audit' }, { alreadyOnPage: onAdmin })
                  if (!onAdmin) router.push('/lifecycle/analytics/admin')
                }}
              >
                Audit log
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
          }
          setOpen((current) => !current)
        }}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{ left: position.left, top: position.top }}
        className={cn(
          'fixed z-[70] flex cursor-grab items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium shadow-[0_8px_24px_rgba(15,23,42,0.12)] active:cursor-grabbing',
          !dragging && 'transition-colors',
          open
            ? 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            : 'border-transparent bg-[#1A73E8] text-white hover:bg-[#155fc0]',
        )}
        aria-expanded={open}
        aria-label={open ? `Close ${EX_AGENT_NAME}` : `Open ${EX_AGENT_NAME}`}
        title="Drag to move"
      >
        {open ? 'Close' : EX_AGENT_NAME}
        {unread > 0 && !open ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white ring-2 ring-white">
            {unread}
          </span>
        ) : null}
      </button>

      <NudgeEmailModal
        nudge={emailNudge}
        onOpenChange={(next) => {
          if (!next) setEmailNudge(null)
        }}
        onOpenInPortal={(nudge) => {
          setEmailNudge(null)
          void openNudge(nudge)
        }}
        onUnsubscribe={() => {
          setNudgePreferences({ ...prefs, emailUnsubscribed: true })
          logAudit({ surface: 'nudge', tool: 'unsubscribe', category: 'nudge', params: {}, status: 'success', message: 'Unsubscribed from Coach emails', latencyMs: 0, tokensIn: 0, tokensOut: 0 })
          setEmailNudge(null)
          showToast({ variant: 'success', message: "You're unsubscribed from Coach emails. Portal nudges continue." })
        }}
      />
    </>
  )
}
