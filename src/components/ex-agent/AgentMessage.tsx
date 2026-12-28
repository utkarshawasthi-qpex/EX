'use client'

import { useState } from 'react'
import type { AgentBlock, ChatMessage } from '@/lib/agent/types'
import { cn } from '@/lib/utils'
import { MessageBlock, type BlockHandlers } from './MessageBlocks'

function messageText(message: ChatMessage) {
  return message.blocks
    .map((block) => {
      if (block.kind === 'text') return block.text
      if (block.kind === 'result') return `${block.title}: ${block.description}`
      if (block.kind === 'quotes') return block.quotes.map((quote) => `“${quote.text}”`).join('\n')
      if (block.kind === 'stats') return block.items.map((item) => `${item.label}: ${item.value}`).join('\n')
      if (block.kind === 'plan') return block.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')
      return ''
    })
    .filter(Boolean)
    .join('\n\n')
    .replace(/\*\*/g, '')
}

function headingFor(first: AgentBlock | undefined): string | null {
  if (!first) return 'Working on it'
  if (first.kind === 'confirm' || (first.kind === 'options' && first.title)) return 'Action required:'
  if (first.kind === 'result') return 'All done'
  if (first.kind === 'steps') return 'Working through the steps'
  return null
}

function IconButton({ icon, label, active, disabled, onClick }: { icon: string; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn('rounded p-1 text-[#8A94A6] hover:bg-[#F0F4FA] hover:text-[#1B3380] disabled:hover:bg-transparent', active && 'text-[#1B87E6]')}
    >
      <span className={cn(icon, 'text-base leading-none')} aria-hidden />
    </button>
  )
}

export function UserMessage({ message }: { message: ChatMessage }) {
  const block = message.blocks[0]
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] whitespace-pre-wrap break-words rounded bg-[#F5F8FF] px-3 py-2 text-sm text-[#545E6B]">
        {block?.kind === 'text' ? block.text : ''}
      </div>
    </div>
  )
}

export function AgentMessage({
  message,
  liveStep,
  streamingIndex,
  showActions,
  handlers,
  onCopy,
  onRate,
  onFlag,
  onRegenerate,
}: {
  message: ChatMessage
  /** Index of the step running now, or null once the reply has started. */
  liveStep: number | null
  streamingIndex: number | null
  showActions: boolean
  handlers: BlockHandlers
  onCopy: (text: string) => void
  onRate: (rating: 'up' | 'down') => void
  onFlag: () => void
  onRegenerate?: () => void
}) {
  const [traceOpen, setTraceOpen] = useState(false)
  const steps = message.thinking ?? []
  const live = liveStep !== null
  const open = live || traceOpen
  const first = message.blocks[0]
  const leadText = !live && first?.kind === 'text' ? first : null
  const heading = live ? (message.working ?? 'Working on it') : headingFor(first)
  const copyable = messageText(message)

  return (
    <div className="flex gap-2.5">
      <span className="wm-auto-awesome mt-0.5 shrink-0 text-base leading-5 text-[#545E6B]" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 text-[15px] leading-6 text-gray-800">
            {leadText ? (
              <MessageBlock block={leadText} index={0} streaming={streamingIndex === 0} handlers={handlers} />
            ) : heading ? (
              <p>{heading}</p>
            ) : null}
          </div>
          {steps.length > 0 ? (
            <button
              type="button"
              aria-label={open ? 'Hide steps' : 'Show steps'}
              aria-expanded={open}
              disabled={live}
              onClick={() => setTraceOpen((current) => !current)}
              className="shrink-0 rounded p-0.5 text-[#545E6B] enabled:hover:bg-[#F0F4FA]"
            >
              <span className={cn('block text-lg leading-5', open ? 'wm-expand-less' : 'wm-expand-more')} aria-hidden />
            </button>
          ) : null}
        </div>
        {open && steps.length > 0 ? (
          <ul className="-ml-6 rounded-md bg-[#F0F4FA] px-2.5 py-2 text-sm leading-6 text-[#8A94A6]" aria-live={live ? 'polite' : undefined}>
            {steps.slice(0, live ? (liveStep ?? 0) + 1 : steps.length).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        ) : null}
        {message.blocks.map((block, index) =>
          index === 0 && leadText ? null : (
            <MessageBlock key={index} block={block} index={index} streaming={streamingIndex === index} handlers={handlers} />
          ),
        )}
        {showActions && copyable ? (
          <div className="-ml-1 flex items-center gap-1">
            <IconButton icon="wm-content-copy" label="Copy" onClick={() => onCopy(copyable)} />
            <IconButton icon="wm-thumb-up" label="Helpful" active={message.feedback === 'up'} disabled={Boolean(message.feedback)} onClick={() => onRate('up')} />
            <IconButton icon="wm-thumb-down" label="Not helpful" active={message.feedback === 'down'} disabled={Boolean(message.feedback)} onClick={() => onRate('down')} />
            {onRegenerate ? <IconButton icon="wm-refresh" label="Try again" onClick={onRegenerate} /> : null}
            {message.surface === 'coach' ? (
              <IconButton icon="wm-flag" label="Flag for review" active={message.flagged} disabled={message.flagged} onClick={onFlag} />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
