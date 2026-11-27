'use client'

import dynamic from 'next/dynamic'
import type { Question } from '@/types'
import { formatAiCredits } from '@/data/mock/aiCredits'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuCheckbox = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuCheckbox })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuText })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTextarea })),
  { ssr: false },
)
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuToggle })),
  { ssr: false },
)

export type TextAnalysisPackage = 'lite' | 'advanced'

export type TextAnalysisCodebookSource = 'ai' | 'template' | 'report'

export type TextAnalysisAdvancedDraft = {
  language: string
  translateVerbatim: boolean
  modelingGoal: string
  codebookSource: TextAnalysisCodebookSource
  codebookFileName: string | null
  censoredSubThemes: boolean
  expertReview: boolean
}

export const DEFAULT_ADVANCED_DRAFT: TextAnalysisAdvancedDraft = {
  language: 'en',
  translateVerbatim: true,
  modelingGoal: '',
  codebookSource: 'ai',
  codebookFileName: null,
  censoredSubThemes: true,
  expertReview: false,
}

export const TEXT_ANALYSIS_LITE_STEPS = [
  { icon: '📊', label: 'Widget' },
  { icon: '✦', label: 'Package' },
  { icon: '⚙', label: 'Settings' },
  { icon: '🔍', label: 'Source' },
  { icon: '💬', label: 'Sentiment' },
] as const

export const TEXT_ANALYSIS_ADVANCED_STEPS = [
  { icon: '📊', label: 'Widget' },
  { icon: '✦', label: 'Package' },
  { icon: '⚙', label: 'Settings' },
  { icon: '🔍', label: 'Source' },
  { icon: '🧠', label: 'Model set up' },
] as const

export const TEXT_ANALYSIS_PACKAGE_STEPS = [
  { icon: '📊', label: 'Widget' },
  { icon: '✦', label: 'Package' },
] as const

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (en)' },
  { value: 'es', label: 'Spanish (es)' },
  { value: 'fr', label: 'French (fr)' },
  { value: 'de', label: 'German (de)' },
]

const CODEBOOK_OPTIONS: { value: TextAnalysisCodebookSource; label: string }[] = [
  { value: 'ai', label: 'Generate with QuestionPro AI' },
  { value: 'template', label: 'Upload from template file' },
  { value: 'report', label: 'Upload from report codebook' },
]

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-sm font-medium text-gray-800">{children}</p>
}

export function AiCreditsFooterBar({
  balance,
  onRecharge,
}: {
  balance: number
  onRecharge: () => void
}) {
  const outOfCredits = balance <= 0
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs',
        outOfCredits
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-gray-200 bg-gray-50 text-gray-700',
      )}
    >
      <span
        className={cn(
          'inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
          outOfCredits ? 'bg-amber-200 text-amber-900' : 'bg-blue-100 text-blue-700',
        )}
        aria-hidden
      >
        AI
      </span>
      <span>
        <span className="text-gray-500">Credits</span>{' '}
        <span className="font-semibold tabular-nums">{formatAiCredits(balance)}</span>
      </span>
      {outOfCredits ? (
        <button
          type="button"
          className="ml-1 font-medium text-amber-800 underline-offset-2 hover:underline"
          onClick={onRecharge}
        >
          Recharge
        </button>
      ) : null}
    </div>
  )
}

const PACKAGE_COMPARISON = [
  {
    label: 'Topics',
    lite: 'Ready-made system topics',
    advanced: 'AI-generated or your own codebook',
  },
  {
    label: 'Setup',
    lite: 'Pick a question and go',
    advanced: 'Modeling goal, language, expert review',
  },
  {
    label: 'Questions',
    lite: 'One open-ended question',
    advanced: 'Multiple questions → multiple widgets',
  },
  {
    label: 'Sentiment',
    lite: 'Optional',
    advanced: 'Optional',
  },
  {
    label: 'Cost',
    lite: 'Free',
    advanced: 'Uses AI credits',
  },
] as const

export function TextAnalysisPackageChooser({
  selected,
  aiCredits,
  onSelect,
  onRecharge,
}: {
  selected: TextAnalysisPackage | null
  aiCredits: number
  onSelect: (pkg: TextAnalysisPackage) => void
  onRecharge: () => void
}) {
  const outOfCredits = aiCredits <= 0

  return (
    <div className="space-y-5">
      <h2 className="text-base font-semibold text-gray-900">Choose a package</h2>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          className={cn(
            'flex h-full flex-col rounded-xl border bg-white p-5 text-left transition-all',
            selected === 'lite'
              ? 'border-blue-500 ring-2 ring-blue-100'
              : 'border-gray-200 hover:border-gray-300 hover:shadow-sm',
          )}
          onClick={() => onSelect('lite')}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-lg text-emerald-700">
              ◇
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              Free
            </span>
          </div>
          <p className="text-base font-semibold text-gray-900">Lite</p>
          <p className="mt-1 text-sm text-gray-600">
            Fast insight from comments using topics you already trust.
          </p>
          <ul className="mt-4 space-y-2.5 border-t border-gray-100 pt-4">
            {PACKAGE_COMPARISON.map((row) => (
              <li key={row.label} className="flex gap-2 text-sm">
                <span className="mt-0.5 text-emerald-600" aria-hidden>
                  ✓
                </span>
                <span>
                  <span className="font-medium text-gray-800">{row.label}:</span>{' '}
                  <span className="text-gray-600">{row.lite}</span>
                </span>
              </li>
            ))}
          </ul>
        </button>

        <button
          type="button"
          disabled={outOfCredits}
          className={cn(
            'flex h-full flex-col rounded-xl border bg-white p-5 text-left transition-all',
            outOfCredits && 'cursor-not-allowed opacity-60',
            selected === 'advanced' && !outOfCredits
              ? 'border-blue-500 ring-2 ring-blue-100'
              : 'border-gray-200 hover:border-gray-300 hover:shadow-sm',
          )}
          onClick={() => {
            if (!outOfCredits) onSelect('advanced')
          }}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-lg text-blue-700">
              ✦
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700">
              AI credits
            </span>
          </div>
          <p className="text-base font-semibold text-gray-900">Advanced</p>
          <p className="mt-1 text-sm text-gray-600">
            Shape the model around your goals — then analyse richer, on your terms.
          </p>
          <ul className="mt-4 space-y-2.5 border-t border-gray-100 pt-4">
            {PACKAGE_COMPARISON.map((row) => (
              <li key={row.label} className="flex gap-2 text-sm">
                <span className="mt-0.5 text-blue-600" aria-hidden>
                  ✓
                </span>
                <span>
                  <span className="font-medium text-gray-800">{row.label}:</span>{' '}
                  <span className="text-gray-600">{row.advanced}</span>
                </span>
              </li>
            ))}
          </ul>
        </button>
      </div>

      <div className="flex items-center justify-between border-t border-gray-100 pt-4">
        <p className="text-sm text-gray-700">
          AI credits available:{' '}
          <span
            className={cn(
              'font-semibold tabular-nums',
              outOfCredits ? 'text-amber-700' : 'text-gray-900',
            )}
          >
            {formatAiCredits(aiCredits)}
          </span>
        </p>
        {outOfCredits ? (
          <button
            type="button"
            className="text-sm font-medium text-blue-600 hover:underline"
            onClick={onRecharge}
          >
            Recharge
          </button>
        ) : null}
      </div>
    </div>
  )
}

export function TextAnalysisSentimentStep({
  showSentiment,
  onChange,
  compact = false,
}: {
  showSentiment: boolean
  onChange: (checked: boolean) => void
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-4 transition-colors',
        showSentiment ? 'border-blue-200 bg-blue-50/40' : 'border-gray-200 bg-white',
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900">Include sentiment analysis</p>
          {!compact ? (
            <p className="mt-1 text-sm leading-relaxed text-gray-600">
              Optional. Leave off for a ranked topics list. Turn on for Sentiment by topic and Topic
              map.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              Adds Sentiment by topic and Topic map to the same widget.
            </p>
          )}
        </div>
        <WuToggle checked={showSentiment} onChange={onChange} Label="Include sentiment analysis" />
      </div>
    </div>
  )
}

function ModelSection({
  title,
  children,
  className,
}: {
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'flex h-full flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm',
        className,
      )}
    >
      <h3 className="mb-3 shrink-0 text-sm font-semibold text-blue-700">{title}</h3>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  )
}

export function TextAnalysisAdvancedModelSetup({
  draft,
  onChange,
  showSentiment,
  onShowSentimentChange,
  creditsAvailable,
  creditsRequired,
  questionCount,
}: {
  draft: TextAnalysisAdvancedDraft
  onChange: (patch: Partial<TextAnalysisAdvancedDraft>) => void
  showSentiment: boolean
  onShowSentimentChange: (checked: boolean) => void
  creditsAvailable: number
  creditsRequired: number
  questionCount: number
}) {
  const needsUpload = draft.codebookSource === 'template' || draft.codebookSource === 'report'
  const languageValue =
    LANGUAGE_OPTIONS.find((option) => option.value === draft.language) ?? LANGUAGE_OPTIONS[0]
  const insufficientCredits = creditsRequired > creditsAvailable

  return (
    <div className="space-y-4 rounded-xl bg-slate-50 p-4">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm',
          insufficientCredits ? 'border-amber-200' : 'border-gray-200',
        )}
      >
        <div>
          <p className="text-sm font-semibold text-gray-900">
            Credits required:{' '}
            <span className="tabular-nums text-blue-700">
              {formatAiCredits(creditsRequired)}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            Based on {questionCount} open-ended question{questionCount === 1 ? '' : 's'} selected
            {questionCount > 1 ? ' (one widget each)' : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-700">
            Available:{' '}
            <span
              className={cn(
                'font-semibold tabular-nums',
                insufficientCredits ? 'text-amber-700' : 'text-gray-900',
              )}
            >
              {formatAiCredits(creditsAvailable)}
            </span>
          </p>
          {insufficientCredits ? (
            <p className="mt-0.5 text-xs font-medium text-amber-700">
              Not enough credits to create
            </p>
          ) : null}
        </div>
      </div>

      {/* Fixed two-column layout — panel heights do not change with codebook mode */}
      <div className="grid grid-cols-2 items-stretch gap-4">
        <div className="flex flex-col gap-4">
          <div className="h-[140px] shrink-0">
            <ModelSection title="Language & translation">
              <FieldLabel>Themes and sub-themes</FieldLabel>
              <WuSelect
                data={LANGUAGE_OPTIONS}
                accessorKey={{ value: 'value', label: 'label' }}
                value={languageValue}
                onSelect={(value) =>
                  onChange({ language: (value as { value: string; label: string }).value })
                }
                variant="outlined"
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-800">Also translate verbatim</span>
                <WuToggle
                  checked={draft.translateVerbatim}
                  onChange={(checked) => onChange({ translateVerbatim: checked })}
                  Label="Also translate verbatim"
                />
              </div>
            </ModelSection>
          </div>

          <div className="h-[240px] shrink-0">
            <ModelSection title="Modeling">
              <FieldLabel>
                What is the goal of this topic modeling?<span className="text-red-500"> *</span>
              </FieldLabel>
              <WuTextarea
                rows={6}
                maxLength={1500}
                value={draft.modelingGoal}
                placeholder="Ex. I want to understand what drives engagement so we can prioritise manager actions."
                onChange={(event) => onChange({ modelingGoal: event.target.value.slice(0, 1500) })}
              />
              <div className="mt-1 flex justify-end text-xs text-gray-400">
                {draft.modelingGoal.length}/1500
              </div>
            </ModelSection>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="h-[240px] shrink-0">
            <ModelSection title="Codebook">
              <div className="space-y-1.5">
                {CODEBOOK_OPTIONS.map((option) => {
                  const active = draft.codebookSource === option.value
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-sm transition-colors',
                        active
                          ? 'border-blue-500 bg-blue-50/70 text-gray-900'
                          : 'border-gray-200 text-gray-700 hover:border-gray-300',
                      )}
                    >
                      <input
                        type="radio"
                        name="text-analysis-codebook"
                        className="mt-0.5 accent-blue-600"
                        checked={active}
                        onChange={() =>
                          onChange({
                            codebookSource: option.value,
                            codebookFileName:
                              option.value === 'ai' ? null : draft.codebookFileName,
                          })
                        }
                      />
                      <span>
                        <span className="block font-medium leading-snug">{option.label}</span>
                        {active && option.value === 'ai' ? (
                          <span className="mt-0.5 block text-xs leading-relaxed text-gray-500">
                            QuestionPro AI will generate topics and sub-topics from your modeling
                            goal and selected comments.
                          </span>
                        ) : null}
                      </span>
                    </label>
                  )
                })}
              </div>

              {/* Reserved upload slot — always same height so the grid never jumps */}
              <div className="mt-2 h-[72px]">
                {needsUpload ? (
                  <div className="flex h-full gap-2">
                    {draft.codebookSource === 'template' ? (
                      <WuButton variant="secondary" onClick={() => undefined}>
                        Download template
                      </WuButton>
                    ) : null}
                    <button
                      type="button"
                      className={cn(
                        'flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed text-center transition-colors',
                        draft.codebookFileName
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-gray-300 bg-gray-50 hover:border-blue-400',
                      )}
                      onClick={() =>
                        onChange({
                          codebookFileName:
                            draft.codebookSource === 'template'
                              ? 'text-analysis-codebook-template.xlsx'
                              : 'engagement-report-codebook.xlsx',
                        })
                      }
                    >
                      <span className="text-xs font-medium text-blue-700">
                        {draft.codebookFileName ? 'Replace file' : 'Choose file to upload'}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {draft.codebookFileName ?? 'xls, xlsx'}
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            </ModelSection>
          </div>

          <div className="h-[140px] shrink-0">
            <ModelSection title="Additional settings">
              <div className="space-y-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-800">
                  <WuCheckbox
                    checked={draft.censoredSubThemes}
                    onChange={(checked) => onChange({ censoredSubThemes: checked })}
                  />
                  <span>
                    <span className="font-medium">Enable censored sub-themes</span>
                    <span className="mt-0.5 block text-xs text-gray-500">
                      If disabled, you cannot enable this later for this analysis.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-800">
                  <WuCheckbox
                    checked={draft.expertReview}
                    onChange={(checked) => onChange({ expertReview: checked })}
                  />
                  <span>
                    <span className="font-medium">QuestionPro expert review</span>
                    <span className="mt-0.5 block text-xs text-gray-500">
                      Notify for manual review after creation.
                    </span>
                  </span>
                </label>
              </div>
            </ModelSection>
          </div>
        </div>
      </div>

      <TextAnalysisSentimentStep
        showSentiment={showSentiment}
        onChange={onShowSentimentChange}
        compact
      />
    </div>
  )
}

export function TextAnalysisOpenTextQuestionList({
  questions,
  selectedIds,
  multi,
  onToggle,
  onToggleAll,
}: {
  questions: Question[]
  selectedIds: string[]
  multi: boolean
  onToggle: (questionId: string) => void
  onToggleAll?: (checked: boolean) => void
}) {
  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-10 text-center">
        <p className="text-sm text-gray-500">No open-ended questions on this survey</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-3 py-2.5">
        {multi ? (
          <label className="flex cursor-pointer items-center gap-2">
            <WuCheckbox
              checked={selectedIds.length === questions.length}
              partial={selectedIds.length > 0 && selectedIds.length !== questions.length}
              onChange={(checked) => onToggleAll?.(checked)}
            />
            <span className="text-sm font-medium text-gray-800">Open-ended questions</span>
          </label>
        ) : (
          <span className="text-sm font-medium text-gray-800">Question</span>
        )}
        {multi ? (
          <span className="text-xs text-gray-500">
            {selectedIds.length} selected
            {selectedIds.length > 1 ? ' · one widget each' : ''}
          </span>
        ) : null}
      </div>
      <div className="max-h-[280px] overflow-y-auto divide-y divide-gray-100">
        {questions.map((question) => {
          const selected = multi
            ? selectedIds.includes(question.id)
            : selectedIds[0] === question.id
          return (
            <button
              key={question.id}
              type="button"
              className={cn(
                'flex w-full items-start gap-3 px-3 py-3 text-left transition-colors',
                selected ? 'bg-blue-50/60' : 'bg-white hover:bg-gray-50',
              )}
              onClick={() => onToggle(question.id)}
            >
              {multi ? (
                <WuCheckbox checked={selected} onChange={() => undefined} />
              ) : (
                <span
                  className={cn(
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    selected ? 'border-blue-600' : 'border-gray-300',
                  )}
                >
                  {selected ? <span className="h-2 w-2 rounded-full bg-blue-600" /> : null}
                </span>
              )}
              <span className={cn('text-sm leading-snug', selected ? 'text-gray-900' : 'text-gray-700')}>
                {question.text}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function isAdvancedModelValid(draft: TextAnalysisAdvancedDraft): boolean {
  if (!draft.modelingGoal.trim()) return false
  if (draft.codebookSource !== 'ai' && !draft.codebookFileName) return false
  return true
}

export function buildAdvancedConfig(
  draft: TextAnalysisAdvancedDraft,
  showSentiment: boolean,
): Record<string, unknown> {
  return {
    analysisMode: 'advanced',
    showSentiment,
    language: draft.language,
    translateVerbatim: draft.translateVerbatim,
    modelingGoal: draft.modelingGoal.trim(),
    codebookSource: draft.codebookSource,
    codebookFileName: draft.codebookFileName,
    censoredSubThemes: draft.censoredSubThemes,
    expertReview: draft.expertReview,
  }
}
