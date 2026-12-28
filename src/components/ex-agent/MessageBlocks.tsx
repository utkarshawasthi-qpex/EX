'use client'

import { useState } from 'react'
import { EAP_RESOURCES, NUDGE_TRIGGER_LABELS } from '@/data/mock/exCoach'
import type { ActionButton, AgentBlock, ChainStep, ChoiceOption, CoachApproachCard, ConfirmPayload, PreviewPayload, ToolCallTrace } from '@/lib/agent/types'
import { cn } from '@/lib/utils'
import { PreviewCard } from './PreviewCard'
import { RichText, StreamingText } from './RichText'
import { WuButton } from './wu'

export type BlockHandlers = {
  disabled: boolean
  /** Only the latest reply can still be answered. */
  isLatest: boolean
  onSend: (text: string) => void
  onNavigate: (href: string) => void
  onAction: (action: ActionButton) => void
  onPreviewCreate: (blockIndex: number, preview: PreviewPayload) => void
  onPreviewCancel: (blockIndex: number) => void
  onConfirm: (blockIndex: number, confirm: ConfirmPayload, accepted: boolean, dontAskAgain?: boolean) => void
  onSessionFeedback: (blockIndex: number, patch: { rating?: 'up' | 'down'; flagged?: boolean }) => void
  onNewSession: () => void
}

const CATEGORY_STYLE: Record<string, string> = {
  read: 'bg-sky-50 text-sky-700',
  create: 'bg-emerald-50 text-emerald-700',
  modify: 'bg-amber-50 text-amber-700',
  destructive: 'bg-red-50 text-red-700',
  chain: 'bg-gray-100 text-gray-600',
}

function ToolTraces({ calls }: { calls: ToolCallTrace[] }) {
  const [open, setOpen] = useState(false)
  // Successful calls are already covered by the steps and the result, so only failures show here.
  const visible = calls.filter((call) => call.status === 'error' || call.status === 'permission_denied')
  if (visible.length === 0) return null

  const label = visible.length === 1 ? `Couldn't complete ${visible[0].name.replace(/_/g, ' ')}` : `${visible.length} actions failed`
  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50/80 text-xs">
      <button type="button" className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-gray-500 hover:text-gray-800" onClick={() => setOpen((current) => !current)}>
        <span className="wm-error text-sm text-red-500" aria-hidden />
        <span className="font-medium text-gray-600">{label}</span>
        <span className={cn('ml-auto text-base text-gray-400', open ? 'wm-expand-less' : 'wm-expand-more')} aria-hidden />
      </button>
      {open ? (
        <div className="flex flex-col gap-2 border-t border-gray-100 px-2.5 py-2">
          {visible.map((call) => (
            <div key={call.id} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-gray-800">{call.name.replace(/_/g, ' ')}</span>
                <span className={cn('rounded-full px-1.5 py-px text-[10px] font-medium capitalize', CATEGORY_STYLE[call.category])}>{call.category}</span>
                <span className={cn('text-[11px]', call.status === 'success' ? 'text-green-700' : 'text-red-600')}>
                  {call.status.replace(/_/g, ' ')}
                </span>
              </div>
              {call.resultSummary ? <span className="text-gray-500">{call.resultSummary}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function ActionRequiredCard({ title, options, disabled, isLatest, onSend }: { title: string; options: ChoiceOption[]; disabled: boolean; isLatest: boolean; onSend: (text: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(false)
  const choice = options.find((option) => option.label === selected)

  if (!isLatest || skipped) {
    return (
      <p className="text-sm text-[#545E6B]">
        {title}
        {skipped ? ' Skipped.' : ''}
      </p>
    )
  }
  return (
    <div className="rounded-md border border-[#B9CBEF] bg-white px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-gray-900">{title}</p>
        <button type="button" aria-label="Dismiss" disabled={disabled} onClick={() => setSkipped(true)} className="rounded p-0.5 text-[#545E6B] hover:bg-[#F0F4FA]">
          <span className="wm-close block text-base leading-none" aria-hidden />
        </button>
      </div>
      <div role="radiogroup" aria-label={title} className="mt-1.5 flex flex-col gap-0.5">
        {options.map((option) => (
          <label key={option.label} className={cn('flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-[#F5F8FF]', selected === option.label ? 'font-semibold text-gray-900' : 'text-[#545E6B]')}>
            <input type="radio" name={title} checked={selected === option.label} disabled={disabled} onChange={() => setSelected(option.label)} className="size-3.5 accent-[#1B87E6]" />
            {option.label}
          </label>
        ))}
      </div>
      <div className="mt-1 flex justify-end">
        <WuButton size="sm" disabled={disabled} onClick={() => (choice ? onSend(choice.send) : setSkipped(true))}>
          {choice ? 'Continue' : 'Skip'}
        </WuButton>
      </div>
    </div>
  )
}

function ResultCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border border-[#B9CBEF] bg-white px-3 py-2.5">
      <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
        <span className="wm-check-circle text-lg leading-none text-green-700" aria-hidden />
        {title}
      </p>
      <div className="mt-1.5 text-sm leading-5 text-[#545E6B]">
        <RichText text={description} />
      </div>
    </div>
  )
}

function ConfirmCard({
  confirm,
  status,
  disabled,
  onAnswer,
}: {
  confirm: ConfirmPayload
  status: 'pending' | 'confirmed' | 'cancelled'
  disabled: boolean
  onAnswer: (accepted: boolean, dontAskAgain?: boolean) => void
}) {
  const [dontAskAgain, setDontAskAgain] = useState(false)
  const isDashboard = confirm.kind === 'delete_dashboard'
  const title = isDashboard
    ? `Delete “${confirm.dashboardName}”?`
    : `Remove “${confirm.widgetTitle}” from ${confirm.dashboardName}?`
  const detail = isDashboard
    ? `${confirm.widgetCount} widget${confirm.widgetCount === 1 ? '' : 's'}${confirm.shareCount > 0 ? ` · shared with ${confirm.shareCount} group${confirm.shareCount === 1 ? '' : 's'}` : ''}. This can't be undone.`
    : "The widget and its configuration will be removed. This can't be undone."

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-white', status === 'pending' ? 'border-gray-200' : 'border-gray-200 opacity-80')}>
      <div className="px-3.5 py-3">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-gray-500">{detail}</p>
      </div>
      {status === 'pending' ? (
        <div className="flex flex-col gap-2 border-t border-gray-100 px-3.5 py-2.5">
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input
              type="checkbox"
              checked={dontAskAgain}
              onChange={(event) => setDontAskAgain(event.target.checked)}
              className="rounded border-gray-300"
            />
            Don&apos;t ask again for deletes
          </label>
          <div className="flex justify-end gap-2">
            <WuButton variant="secondary" size="sm" disabled={disabled} onClick={() => onAnswer(false)}>
              Cancel
            </WuButton>
            <WuButton size="sm" disabled={disabled} onClick={() => onAnswer(true, dontAskAgain)}>
              {isDashboard ? 'Delete' : 'Remove'}
            </WuButton>
          </div>
        </div>
      ) : (
        <div className="border-t border-gray-100 px-3.5 py-1.5 text-xs text-gray-500">
          {status === 'confirmed' ? 'Done' : 'Cancelled'}
        </div>
      )}
    </div>
  )
}

function StepList({ title, steps }: { title: string; steps: ChainStep[] }) {
  const runningIndex = steps.findIndex((step) => step.status === 'running')
  const failed = steps.some((step) => step.status === 'failed')
  const done = steps.every((step) => step.status === 'done')
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3.5 py-3">
      <p className="text-xs font-semibold text-gray-700">
        {runningIndex >= 0 ? `Step ${runningIndex + 1} of ${steps.length}: ${steps[runningIndex].label}…` : failed ? `${title} — stopped` : done ? `${title} — done` : title}
      </p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-gray-100">
        <div
          className={cn('h-full transition-all duration-500', failed ? 'bg-red-400' : 'bg-[#1A73E8]')}
          style={{ width: `${(steps.filter((step) => step.status === 'done').length / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-2 flex flex-col gap-1">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-start gap-2 text-xs">
            <span
              className={cn(
                'mt-px text-sm leading-none',
                step.status === 'done' && 'wm-check-circle text-green-600',
                step.status === 'running' && 'wm-autorenew animate-spin text-[#1A73E8]',
                step.status === 'failed' && 'wm-error text-red-500',
                step.status === 'skipped' && 'wm-remove-circle-outline text-gray-300',
                step.status === 'pending' && 'wm-radio-button-unchecked text-gray-300',
              )}
              aria-hidden
            />
            <span className={cn('min-w-0', step.status === 'skipped' || step.status === 'pending' ? 'text-gray-400' : 'text-gray-700')}>
              {index + 1}. {step.label.charAt(0).toUpperCase() + step.label.slice(1)}
              {step.detail ? <span className={cn('block', step.status === 'failed' ? 'text-red-600' : 'text-gray-400')}>{step.detail}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Approaches({ approaches, disabled, onSend }: { approaches: CoachApproachCard[]; disabled: boolean; onSend: (text: string) => void }) {
  const [selected, setSelected] = useState<number[]>([])
  const [expanded, setExpanded] = useState<number | null>(null)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2">
        {approaches.map((approach) => {
          const active = selected.includes(approach.index)
          const open = expanded === approach.index
          return (
            <button
              key={approach.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setSelected((current) =>
                  current.includes(approach.index)
                    ? current.filter((item) => item !== approach.index)
                    : [...current, approach.index].slice(-2),
                )
                setExpanded(approach.index)
              }}
              className={cn(
                'rounded-xl border bg-white px-3 py-3 text-left transition-colors',
                active ? 'border-[#1A73E8] bg-[#F8FAFE]' : 'border-gray-200 hover:border-gray-300',
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold',
                    active ? 'bg-[#1A73E8] text-white' : 'bg-gray-100 text-gray-600',
                  )}
                >
                  {approach.index}
                </span>
                <span className="text-sm font-semibold text-gray-900">{approach.title}</span>
              </span>
              {open ? (
                <span className="mt-2 block text-xs leading-relaxed text-gray-600">{approach.summary}</span>
              ) : (
                <span className="mt-1.5 block line-clamp-2 text-[11px] text-gray-500">{approach.tradeoff}</span>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex justify-end">
        <WuButton
          size="sm"
          disabled={disabled || selected.length === 0}
          onClick={() =>
            onSend(
              selected.length === 1
                ? `Let's go with option ${selected[0]}`
                : `Combine options ${[...selected].sort().join(' and ')}`,
            )
          }
        >
          {selected.length > 1 ? 'Combine these' : 'Choose this'}
        </WuButton>
      </div>
    </div>
  )
}

function SessionFeedback({ block, disabled, onFeedback, onNewSession }: { block: Extract<AgentBlock, { kind: 'session-feedback' }>; disabled: boolean; onFeedback: (patch: { rating?: 'up' | 'down'; flagged?: boolean }) => void; onNewSession: () => void }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5">
      <p className="text-sm font-medium text-gray-900">How was this conversation?</p>
      <div className="mt-2 flex items-center gap-2">
        {(['up', 'down'] as const).map((rating) => (
          <button
            key={rating}
            type="button"
            disabled={disabled || Boolean(block.rating)}
            onClick={() => onFeedback({ rating })}
            className={cn(
              'flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs',
              block.rating === rating ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A56B8]' : 'border-gray-200 text-gray-600 hover:border-gray-300',
            )}
          >
            <span className={rating === 'up' ? 'wm-thumb-up' : 'wm-thumb-down'} aria-hidden />
            {rating === 'up' ? 'Helpful' : 'Not helpful'}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || block.flagged}
          onClick={() => onFeedback({ flagged: true })}
          className={cn('flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs', block.flagged ? 'border-red-200 bg-red-50 text-red-700' : 'border-gray-200 text-gray-600 hover:border-gray-300')}
        >
          <span className="wm-flag" aria-hidden />
          {block.flagged ? 'Flagged for review' : 'Flag'}
        </button>
      </div>
      {block.rating ? <p className="mt-2 text-xs text-gray-500">Thanks, your feedback helps improve the EX agent.</p> : null}
      <div className="mt-2 border-t border-gray-100 pt-2">
        <WuButton variant="secondary" size="sm" disabled={disabled} onClick={onNewSession}>
          Start a new session
        </WuButton>
      </div>
    </div>
  )
}

export function MessageBlock({ block, index, streaming, handlers }: { block: AgentBlock; index: number; streaming: boolean; handlers: BlockHandlers }) {
  switch (block.kind) {
    case 'text':
      return <div className="text-[15px] leading-6 text-gray-800">{streaming ? <StreamingText text={block.text} /> : <RichText text={block.text} />}</div>
    case 'result':
      return <ResultCard title={block.title} description={block.description} />
    case 'stats':
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {block.items.map((item) => (
            <div key={item.label} className="rounded-md border border-gray-200 bg-white px-2.5 py-1.5">
              <div className="text-[11px] text-gray-500">{item.label}</div>
              <div className={cn('text-base font-semibold', item.tone === 'negative' ? 'text-red-600' : item.tone === 'positive' ? 'text-green-700' : 'text-gray-900')}>{item.value}</div>
            </div>
          ))}
        </div>
      )
    case 'quotes':
      return (
        <div className="flex flex-col gap-1.5">
          {block.quotes.map((quote) => (
            <blockquote
              key={quote.text}
              className={cn(
                'border-l-2 bg-white py-1 pl-2.5 pr-2 text-xs italic text-gray-700',
                quote.sentiment === 'negative' ? 'border-red-400' : quote.sentiment === 'positive' ? 'border-green-500' : 'border-gray-300',
              )}
            >
              “{quote.text}”<span className="ml-1 not-italic text-gray-400">— {quote.topic}</span>
            </blockquote>
          ))}
        </div>
      )
    case 'sources':
      return (
        <div className="flex flex-wrap gap-1.5">
          {block.sources.map((source) => (
            <button
              key={`${source.label}-${source.href}`}
              type="button"
              onClick={() => handlers.onNavigate(source.href)}
              className="flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] text-gray-600 hover:border-[#1A73E8] hover:text-[#1A56B8]"
              title={source.detail}
            >
              <span className="wm-link text-xs" aria-hidden />
              Source: {source.label}
            </button>
          ))}
        </div>
      )
    case 'tools':
      return <ToolTraces calls={block.calls} />
    case 'options':
      if (block.title) {
        return <ActionRequiredCard title={block.title} options={block.options} disabled={handlers.disabled} isLatest={handlers.isLatest} onSend={handlers.onSend} />
      }
      // Quick replies belong to the latest message. Older ones would answer the wrong question.
      if (!handlers.isLatest) return null
      return (
        <div className="flex flex-wrap gap-1.5">
          {block.options.map((option) => (
            <button
              key={option.label}
              type="button"
              disabled={handlers.disabled}
              onClick={() => handlers.onSend(option.send)}
              className="rounded-full border border-[#1A73E8]/40 bg-white px-2.5 py-1 text-xs text-[#1A56B8] hover:bg-[#E8F0FE] disabled:opacity-50"
            >
              {option.label}
            </button>
          ))}
        </div>
      )
    case 'actions':
      return (
        <div className="flex flex-wrap gap-2">
          {block.actions.map((action) => (
            <WuButton
              key={action.label}
              size="sm"
              variant={action.kind === 'navigate' && action.primary ? 'primary' : 'secondary'}
              disabled={handlers.disabled && action.kind === 'retry'}
              onClick={() => handlers.onAction(action)}
            >
              {action.label}
            </WuButton>
          ))}
        </div>
      )
    case 'preview':
      return (
        <PreviewCard
          preview={block.preview}
          status={block.status}
          disabled={handlers.disabled}
          onCreate={(preview) => handlers.onPreviewCreate(index, preview)}
          onCancel={() => handlers.onPreviewCancel(index)}
        />
      )
    case 'confirm':
      return (
        <ConfirmCard
          confirm={block.confirm}
          status={block.status}
          disabled={handlers.disabled}
          onAnswer={(accepted, dontAskAgain) => handlers.onConfirm(index, block.confirm, accepted, dontAskAgain)}
        />
      )
    case 'steps':
      return <StepList title={block.title} steps={block.steps} />
    case 'approaches':
      return <Approaches approaches={block.approaches} disabled={handlers.disabled || !handlers.isLatest} onSend={handlers.onSend} />
    case 'plan':
      return (
        <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Your plan · {block.title}</p>
          <ol className="mt-1.5 flex flex-col gap-1.5">
            {block.steps.map((step, stepIndex) => {
              const [name, ...rest] = step.split(' — ')
              return (
                <li key={step} className="flex gap-2 text-sm">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[11px] font-semibold text-[#1A56B8]">{stepIndex + 1}</span>
                  <span className="min-w-0">
                    <span className="font-medium text-gray-900">{name}</span>
                    {rest.length > 0 ? <span className="block text-xs text-gray-600">{rest.join(' — ')}</span> : null}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )
    case 'resources':
      return (
        <div className="rounded-lg border border-teal-200 bg-teal-50/60 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-teal-900">
            <span className="wm-favorite" aria-hidden />
            Support available now
          </p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {EAP_RESOURCES.map((resource) => (
              <li key={resource.label} className="text-xs text-teal-900">
                <span className="font-medium">{resource.label}</span>
                <span className="block text-teal-800/80">{resource.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      )
    case 'nudge':
      return (
        <div className="flex items-start gap-2 rounded-lg border border-[#1A73E8]/30 bg-[#F3F7FE] px-3 py-2">
          <span className="wm-notifications mt-0.5 text-base text-[#1A73E8]" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[#1A56B8]">Nudge · {NUDGE_TRIGGER_LABELS[block.trigger]}</p>
            <p className="text-sm font-medium text-gray-900">{block.headline}</p>
          </div>
        </div>
      )
    case 'session-feedback':
      return <SessionFeedback block={block} disabled={handlers.disabled} onFeedback={(patch) => handlers.onSessionFeedback(index, patch)} onNewSession={handlers.onNewSession} />
  }
}
