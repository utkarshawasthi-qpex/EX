import type { AgentMemory, ChatMessage, CoachMemory, QuestionFlow } from '@/lib/agent/types'

const HISTORY_KEY = 'ex_agent_chat_history_v1'
const MAX_SESSIONS = 20

export type SavedChatSession = {
  id: string
  surface: 'agent' | 'coach'
  title: string
  preview: string
  messageCount: number
  savedAt: string
  messages: ChatMessage[]
  agentMemory?: AgentMemory
  coachMemory?: CoachMemory
  flow?: QuestionFlow | null
}

function read(): SavedChatSession[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY)
    return raw ? (JSON.parse(raw) as SavedChatSession[]) : []
  } catch {
    return []
  }
}

function write(sessions: SavedChatSession[]) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(sessions.slice(0, MAX_SESSIONS)))
}

function firstUserText(messages: ChatMessage[]) {
  const user = messages.find((message) => message.role === 'user')
  const block = user?.blocks.find((item) => item.kind === 'text')
  return block && block.kind === 'text' ? block.text : 'Untitled chat'
}

function firstAssistantText(messages: ChatMessage[]) {
  const assistant = messages.find((message) => message.role === 'assistant')
  const block = assistant?.blocks.find((item) => item.kind === 'text')
  return block && block.kind === 'text' ? block.text.replace(/\*\*/g, '').slice(0, 120) : ''
}

export function loadChatHistory(): SavedChatSession[] {
  return read()
}

export function archiveChatSession(input: {
  /** Pass the id of a reopened chat so it is updated rather than saved twice. */
  id?: string
  surface: 'agent' | 'coach'
  messages: ChatMessage[]
  agentMemory?: AgentMemory
  coachMemory?: CoachMemory
  flow?: QuestionFlow | null
  title?: string
}): SavedChatSession | null {
  if (input.messages.length === 0) return null
  const session: SavedChatSession = {
    id: input.id ?? `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    surface: input.surface,
    title: input.title ?? firstUserText(input.messages).slice(0, 72),
    preview: firstAssistantText(input.messages),
    messageCount: input.messages.length,
    savedAt: new Date().toISOString(),
    messages: input.messages,
    agentMemory: input.agentMemory,
    coachMemory: input.coachMemory,
    flow: input.flow,
  }
  write([session, ...read().filter((item) => item.id !== session.id)])
  return session
}

export function deleteChatSession(id: string) {
  write(read().filter((session) => session.id !== id))
}

export function getChatSession(id: string) {
  return read().find((session) => session.id === id) ?? null
}
