'use client'

import { useState } from 'react'
import { resolveOtherAnswer } from '@/lib/agent/agentEngine'
import { isFlowComplete } from '@/lib/agent/questionFlow'
import type { FlowAnswer, QuestionFlow } from '@/lib/agent/types'
import { cn } from '@/lib/utils'
import { WuButton } from './wu'

function RadioDot({ checked, onDark }: { checked: boolean; onDark?: boolean }) {
  return (
    <span
      className={cn(
        'flex size-3.5 shrink-0 items-center justify-center rounded-full border',
        checked ? 'border-[#1B87E6]' : 'border-[#9AA5B8]',
        onDark && 'group-hover:border-white',
      )}
      aria-hidden
    >
      {checked ? <span className={cn('size-2 rounded-full bg-[#1B87E6]', onDark && 'group-hover:bg-white')} /> : null}
    </span>
  )
}

function OptionRow({ label, checked, disabled, onSelect }: { label: string; checked: boolean; disabled: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'group flex min-h-8 w-full items-center gap-2.5 rounded-[3px] px-2 py-1 text-left text-sm text-[#545E6B] transition-colors hover:bg-[#0D66BF] hover:text-white focus-visible:outline-2 focus-visible:outline-[#1B87E6]',
        checked && 'font-semibold text-gray-900',
      )}
    >
      <RadioDot checked={checked} onDark />
      <span className="min-w-0">{label}</span>
    </button>
  )
}

function QuestionBody({
  flow,
  disabled,
  onChange,
  onConfirm,
}: {
  flow: QuestionFlow
  disabled: boolean
  onChange: (flow: QuestionFlow) => void
  onConfirm: (flow: QuestionFlow) => void
}) {
  const question = flow.questions[flow.index]
  const answer = flow.answers[question.id]
  const last = flow.questions.length - 1
  const [editingOther, setEditingOther] = useState(false)
  const [otherText, setOtherText] = useState('')
  const [error, setError] = useState('')

  const othersAnswered = flow.questions.every((item) => item.id === question.id || Boolean(flow.answers[item.id]))
  const canContinue = Boolean(answer) || (editingOther && otherText.trim().length > 0)

  function withAnswer(next: FlowAnswer | undefined): QuestionFlow {
    return { ...flow, answers: { ...flow.answers, [question.id]: next } }
  }

  /** Saves the typed answer. Returns null when it can't be used. */
  function commitOther(): QuestionFlow | null {
    const value = otherText.trim()
    setEditingOther(false)
    if (!value) {
      setError('')
      const next = answer?.other ? withAnswer(undefined) : flow
      onChange(next)
      return next
    }
    if (answer?.other && answer.label === value) return flow
    const resolved = resolveOtherAnswer(question.id, value)
    if (!resolved.answer) {
      setError(resolved.error ?? 'Try a different answer.')
      setEditingOther(true)
      return null
    }
    setError('')
    setOtherText(resolved.answer.label)
    const next = withAnswer(resolved.answer)
    onChange(next)
    return next
  }

  function goTo(index: number) {
    const base = editingOther ? commitOther() : flow
    if (base) onChange({ ...base, index })
  }

  function handleContinue() {
    const base = editingOther ? commitOther() : flow
    if (!base || !base.answers[question.id]) return
    if (base.index < last) onChange({ ...base, index: base.index + 1 })
    else if (isFlowComplete(base)) onConfirm(base)
    else onChange({ ...base, index: base.questions.findIndex((item) => !base.answers[item.id]) })
  }

  return (
    <>
      <p id="ex-agent-question" className="px-2 text-[15px] leading-5 text-gray-900">
        {question.prompt}
      </p>
      <div role="radiogroup" aria-labelledby="ex-agent-question" className="mt-2 flex max-h-[240px] flex-col gap-0.5 overflow-y-auto">
        {question.options.map((option) => (
          <OptionRow
            key={option.label}
            label={option.label}
            checked={!editingOther && !answer?.other && answer?.label === option.label}
            disabled={disabled}
            onSelect={() => {
              setEditingOther(false)
              setError('')
              onChange(withAnswer(option))
            }}
          />
        ))}
        {question.allowOther ? (
          editingOther ? (
            <div className="flex min-h-8 items-center gap-2.5 border-b-2 border-[#1B87E6] bg-white px-2 py-1">
              <RadioDot checked={false} />
              <input
                autoFocus
                value={otherText}
                disabled={disabled}
                aria-label="Other"
                aria-invalid={Boolean(error)}
                placeholder={question.otherPlaceholder}
                onChange={(event) => {
                  setOtherText(event.target.value)
                  if (error) setError('')
                }}
                onBlur={() => commitOther()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitOther()
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
              />
            </div>
          ) : (
            <OptionRow
              label={answer?.other ? answer.label : 'Other'}
              checked={Boolean(answer?.other)}
              disabled={disabled}
              onSelect={() => {
                setOtherText(answer?.other ? answer.label : '')
                setEditingOther(true)
              }}
            />
          )
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-1 px-2 text-xs text-red-600">
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex min-h-8 items-center justify-between px-2">
        {flow.questions.length > 1 ? (
          <div className="flex items-center gap-1 text-xs text-[#545E6B]">
            {flow.index > 0 ? (
              <button type="button" aria-label="Previous question" disabled={disabled} onClick={() => goTo(flow.index - 1)} className="rounded p-0.5 hover:bg-[#E3EBFA]">
                <span className="wm-chevron-left text-base leading-none" aria-hidden />
              </button>
            ) : null}
            <span>
              {flow.index + 1} / {flow.questions.length}
            </span>
            {flow.index < last ? (
              <button type="button" aria-label="Next question" disabled={disabled} onClick={() => goTo(flow.index + 1)} className="rounded p-0.5 hover:bg-[#E3EBFA]">
                <span className="wm-chevron-right text-base leading-none" aria-hidden />
              </button>
            ) : null}
          </div>
        ) : (
          <span />
        )}
        <WuButton size="sm" disabled={disabled || !canContinue} onClick={handleContinue}>
          {flow.index === last && othersAnswered ? 'Confirm' : 'Continue'}
        </WuButton>
      </div>
    </>
  )
}

/** Guided questions docked above the composer. */
export function QuestionPanel(props: {
  flow: QuestionFlow
  disabled: boolean
  onChange: (flow: QuestionFlow) => void
  onConfirm: (flow: QuestionFlow) => void
}) {
  const { flow, onChange } = props
  return (
    <section aria-label="Question" className="px-2 pt-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs text-[#545E6B]">Question:</span>
        <button
          type="button"
          aria-expanded={!flow.collapsed}
          aria-label={flow.collapsed ? 'Show the question' : 'Hide the question'}
          onClick={() => onChange({ ...flow, collapsed: !flow.collapsed })}
          className="flex size-6 items-center justify-center rounded-[3px] text-[#545E6B] transition-colors hover:bg-[#0D66BF] hover:text-white"
        >
          <span className={cn('text-lg leading-none', flow.collapsed ? 'wm-add' : 'wm-remove')} aria-hidden />
        </button>
      </div>
      {flow.collapsed ? null : (
        <div className="pt-1">
          {/* Keyed by question only: remounting on an answer would swallow the Continue click that follows typing. */}
          <QuestionBody key={flow.questions[flow.index].id} {...props} />
        </div>
      )}
    </section>
  )
}
