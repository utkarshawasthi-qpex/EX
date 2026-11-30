'use client'

/**
 * RECONCILE (current → target) — AddWidgetModal driver_analysis flow:
 * - CURRENT: step 0 Widget → 1 Settings → 2 Source (survey+deployment+questions) →
 *   3 "Select outcome & drivers" (outcome radio + driver checkboxes).
 * - CURRENT: driver_analysis NOT in NO_QUESTION_WIDGETS; standardSourceValid requires
 *   selectedQuestions.length > 0. Outcome/drivers in widgetConfig as outcomeMetricId,
 *   outcomeLabel, driverMetricIds (DO NOT rename).
 * - TARGET: Outcome moves to step 2 Source; step 3 is drivers-only ("Select drivers");
 *   bypass question gate for driver_analysis; use overlapsOutcome for disable/prune.
 * - ANONYMITY: ANONYMITY_THRESHOLD (=5) exists in dashboardFilters — used by widget empty state.
 * - Other widget types unchanged.
 */
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Layout } from 'react-grid-layout/legacy'
import type {
  DashboardWidget,
  ID,
  LifecycleSurvey,
  Question,
  WidgetType,
} from '@/types'
import { isDriverAnalysisType, WIDGET_CATALOG } from '@/components/modules/analytics/widgetRegistry'
import { DEFAULT_SUMMARY_ADMIN_SETTINGS } from '@/lib/summaryDefaults'
import {
  buildSummaryAdminConfigFromFields,
  SummaryAdminSettingsFields,
  type SummaryAdminSettingsFieldValues,
} from '@/components/modules/analytics/SummaryAdminSettingsFields'
import { getSurveys } from '@/lib/mockDb'
import {
  DRIVER_METRICS,
  MIN_DRIVER_PLOT_POINTS,
  descendantQuestionsOf,
  getEligibleDriverMetrics,
  overlapsOutcome,
  type DriverMetric,
} from '@/lib/dashboardFilters'
import { preventModalDismiss } from '@/lib/modalProps'
import { getCurrentUser } from '@/lib/userContext'
import { cn } from '@/lib/utils'
import {
  estimateAdvancedCreditsRequired,
  getAiCreditsBalance,
  rechargeAiCredits,
} from '@/data/mock/aiCredits'
import {
  DEFAULT_ADVANCED_DRAFT,
  TEXT_ANALYSIS_ADVANCED_STEPS,
  TEXT_ANALYSIS_LITE_STEPS,
  TEXT_ANALYSIS_PACKAGE_STEPS,
  AiCreditsFooterBar,
  TextAnalysisAdvancedModelSetup,
  TextAnalysisOpenTextQuestionList,
  TextAnalysisPackageChooser,
  TextAnalysisSentimentStep,
  buildAdvancedConfig,
  isAdvancedModelValid,
  type TextAnalysisAdvancedDraft,
  type TextAnalysisPackage,
} from '@/components/modules/analytics/TextAnalysisCreatePanels'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuCheckbox = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuCheckbox })),
  { ssr: false },
)
const WuHeading = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuHeading })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuInput })),
  { ssr: false },
)
const WuModal = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuModal })),
  { ssr: false },
)
const WuModalContent = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuModalContent })),
  { ssr: false },
)
const WuModalFooter = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuModalFooter })),
  { ssr: false },
)
const WuModalHeader = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuModalHeader })),
  { ssr: false },
)
const WuRadioGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuRadioGroup })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuSelect })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTextarea })),
  { ssr: false },
)
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuToggle })),
  { ssr: false },
)

type SelectOption = {
  value: string
  label: string
}

export type AddWidgetConfig = {
  type: WidgetType
  title: string
  description?: string
  surveyId?: ID
  width: DashboardWidget['width']
  config?: Record<string, unknown>
  summaryConfig?: DashboardWidget['summaryConfig']
}

type AddWidgetModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentLayout: Layout
  tabWidgets: DashboardWidget[]
  onWidgetAdd: (config: AddWidgetConfig | AddWidgetConfig[]) => void
}

const WIDGET_STEPS = [
  { icon: '📊', label: 'Widget' },
  { icon: '⚙', label: 'Settings' },
  { icon: '🔍', label: 'Source' },
  { icon: '📊', label: 'Columns set' },
] as const

const SUMMARY_STEPS = [
  { icon: '📊', label: 'Widget' },
  { icon: '⚙', label: 'Settings' },
  { icon: '👁', label: 'Visibility' },
] as const

const DEFAULT_SUMMARY_SETTINGS: SummaryAdminSettingsFieldValues = {
  ...DEFAULT_SUMMARY_ADMIN_SETTINGS,
}

const GROUP_BY_OPTIONS: SelectOption[] = [
  { value: 'Department', label: 'Department' },
  { value: 'Location', label: 'Location' },
  { value: 'Job Level', label: 'Job level' },
  { value: 'Job Title', label: 'Job title' },
]

const RESPONSE_RATE_SEGMENT_OPTIONS: SelectOption[] = [
  { value: 'none', label: '- select -' },
  { value: 'department', label: 'Department' },
  { value: 'location', label: 'Location' },
  { value: 'level', label: 'Level' },
  { value: 'status', label: 'Status' },
]

const RESPONSE_RATE_SEGMENT_VALUES: Record<string, SelectOption[]> = {
  department: [
    { value: 'Engineering', label: 'Engineering' },
    { value: 'Product', label: 'Product' },
    { value: 'Sales', label: 'Sales' },
    { value: 'HR', label: 'HR' },
    { value: 'Marketing', label: 'Marketing' },
    { value: 'Finance', label: 'Finance' },
    { value: 'Operations', label: 'Operations' },
  ],
  location: [
    { value: 'Mumbai', label: 'Mumbai' },
    { value: 'Bangalore', label: 'Bangalore' },
    { value: 'Delhi', label: 'Delhi' },
    { value: 'Remote', label: 'Remote' },
    { value: 'US', label: 'US' },
  ],
  level: [
    { value: 'IC', label: 'IC' },
    { value: 'Manager', label: 'Manager' },
    { value: 'Senior Manager', label: 'Senior manager' },
    { value: 'Director', label: 'Director' },
    { value: 'VP', label: 'VP' },
    { value: 'C-Suite', label: 'C-Suite' },
  ],
  status: [
    { value: 'Active', label: 'Active' },
    { value: 'Inactive', label: 'Inactive' },
    { value: 'On leave', label: 'On leave' },
    { value: 'Terminated', label: 'Terminated' },
  ],
}

type ResponseRateCriteriaRow = {
  dimension: string
  values: string[]
}

function emptyResponseRateCriteria(): ResponseRateCriteriaRow {
  return { dimension: 'none', values: [] }
}

const ANALYTICS_TYPE_WIDGETS: WidgetType[] = [
  'heatmap',
  'scorecard',
  'time_trend',
]

const NO_QUESTION_WIDGETS: WidgetType[] = ['notes', 'summary', 'response_rate']

const MOCK_DEPLOYMENTS: SelectOption[] = [
  { value: '12 May 2026 06:01, 12 May 2026 05:59', label: '12 May 2026 06:01, 12 May 2026 05:59' },
  { value: '28 Apr 2026 09:00, 28 Apr 2026 08:59', label: '28 Apr 2026 09:00, 28 Apr 2026 08:59' },
  { value: '14 Mar 2026 10:00, 14 Mar 2026 09:59', label: '14 Mar 2026 10:00, 14 Mar 2026 09:59' },
]

const ANALYTICS_TYPE_OPTIONS = [
  { label: 'Mean', value: 'mean' },
  { label: 'Favorability %', value: 'favorability' },
]

const NO_MARKERS_OPTION: SelectOption = { value: '', label: 'No markers available' }

const DEFAULT_FULL_WIDTH_TYPES: WidgetType[] = ['summary', 'scorecard', 'driver_analysis', 'text_analysis']

function getDataWidgets(widgets: DashboardWidget[]): DashboardWidget[] {
  return widgets.filter((widget) => widget.type !== 'summary' && widget.type !== 'notes')
}

function WidgetStepIndicator({
  currentStep,
  steps,
}: {
  currentStep: number
  steps: readonly { icon: string; label: string }[]
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {steps.map((stepItem, index) => (
        <span key={stepItem.label} className="flex items-center gap-2">
          {index < currentStep && (
            <span className="text-sm font-medium text-blue-400" aria-hidden>
              ✓
            </span>
          )}
          <span
            className={cn(
              'flex items-center gap-1 text-sm',
              index === currentStep && 'font-semibold text-blue-600',
              index < currentStep && 'text-blue-400',
              index > currentStep && 'text-gray-400',
            )}
          >
            <span aria-hidden>{stepItem.icon}</span>
            {stepItem.label}
          </span>
          {index < steps.length - 1 && (
            <span className="text-gray-300" aria-hidden>
              &gt;
            </span>
          )}
        </span>
      ))}
    </div>
  )
}

function SummaryThumbnail() {
  return (
    <div
      className="relative flex h-16 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-purple-500 to-blue-500"
      aria-hidden
    >
      <span className="text-2xl text-white">✦</span>
      <span className="absolute right-1 top-1 rounded bg-white px-1 text-xs font-bold text-purple-600">
        AI
      </span>
    </div>
  )
}

function WidgetThumbnail({ type }: { type: WidgetType }) {
  if (type === 'summary') return <SummaryThumbnail />

  const baseClass = 'flex h-16 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg'

  if (type === 'response_rate') {
    return (
      <div className={cn(baseClass, 'bg-blue-50')} aria-hidden>
        <svg width="72" height="54" viewBox="0 0 72 54" fill="none">
          <circle cx="23" cy="21" r="13" stroke="#3b82f6" strokeWidth="3" />
          <text x="23" y="24" textAnchor="middle" fontSize="8" fill="#1d4ed8" fontWeight="700">100%</text>
          <rect x="8" y="40" width="28" height="3" rx="1.5" fill="#cbd5e1" />
          <rect x="8" y="45" width="22" height="3" rx="1.5" fill="#cbd5e1" />
          <rect x="8" y="50" width="18" height="3" rx="1.5" fill="#cbd5e1" />
        </svg>
      </div>
    )
  }

  if (type === 'scorecard') {
    return (
      <div className={cn(baseClass, 'bg-blue-50')} aria-hidden>
        <svg width="72" height="48" viewBox="0 0 72 48">
          {['A', 'B', 'C'].map((label, index) => {
            const y = 9 + index * 14
            return (
              <g key={label}>
                <text x="6" y={y + 5} fontSize="8" fill="#64748b">{label}</text>
                <rect x="18" y={y} width="16" height="6" fill="#f87171" />
                <rect x="34" y={y} width="14" height="6" fill="#facc15" />
                <rect x="48" y={y} width="18" height="6" fill="#22c55e" />
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  if (type === 'enps') {
    return (
      <div className={cn(baseClass, 'bg-green-50')} aria-hidden>
        <svg width="72" height="50" viewBox="0 0 72 50" fill="none">
          <path d="M18 31 A18 18 0 0 1 30 14" stroke="#f87171" strokeWidth="4" />
          <path d="M30 14 A18 18 0 0 1 42 14" stroke="#facc15" strokeWidth="4" />
          <path d="M42 14 A18 18 0 0 1 54 31" stroke="#4ade80" strokeWidth="4" />
          <line x1="36" y1="31" x2="27" y2="38" stroke="#334155" strokeWidth="2" />
          <text x="36" y="47" textAnchor="middle" fontSize="11" fill="#166534" fontWeight="700">-66</text>
        </svg>
      </div>
    )
  }

  if (type === 'heatmap') {
    const colors = ['#86efac', '#fde047', '#fca5a5', '#86efac', '#fca5a5', '#fde047', '#86efac', '#fde047', '#fca5a5', '#86efac', '#fde047', '#86efac']
    return (
      <div className={cn(baseClass, 'bg-yellow-50')} aria-hidden>
        <svg width="56" height="48" viewBox="0 0 56 48">
          {[1, 2, 3].map((label, i) => (
            <text key={label} x={20 + i * 10} y="8" fontSize="6" fill="#64748b">{label}</text>
          ))}
          {colors.map((color, index) => {
            const row = Math.floor(index / 4)
            const col = index % 4
            return <rect key={`${color}-${index}`} x={8 + col * 10} y={13 + row * 10} width="8" height="8" fill={color} rx="1" />
          })}
        </svg>
      </div>
    )
  }

  if (type === 'text_analysis') {
    return (
      <div className={cn(baseClass, 'bg-purple-50')} aria-hidden>
        <svg width="58" height="44" viewBox="0 0 58 44">
          {[42, 32, 24, 17].map((width, index) => {
            const y = 8 + index * 9
            return (
              <g key={width}>
                <circle cx="8" cy={y + 2} r="2" fill="#8b5cf6" />
                <rect x="14" y={y} width={width} height="4" rx="2" fill="#a78bfa" />
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  if (type === 'text_report') {
    return (
      <div className={cn(baseClass, 'bg-gray-50')} aria-hidden>
        <svg width="58" height="44" viewBox="0 0 58 44">
          {[42, 34, 46, 28, 38].map((width, index) => {
            const y = 7 + index * 7
            return (
              <g key={`${width}-${index}`}>
                <rect x="6" y={y - 2} width="4" height="4" fill="#cbd5e1" />
                <line x1="14" y1={y} x2={14 + width} y2={y} stroke="#cbd5e1" strokeWidth="2" />
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  if (type === 'survey_comparison') {
    return (
      <div className={cn(baseClass, 'bg-orange-50')} aria-hidden>
        <svg width="62" height="46" viewBox="0 0 62 46">
          {[1, 2, 3].map((label, index) => {
            const y = 9 + index * 12
            return (
              <g key={label}>
                <text x="5" y={y + 7} fontSize="7" fill="#64748b">{label}</text>
                <rect x="16" y={y} width={14 + index * 3} height="5" fill="#60a5fa" />
                <rect x="16" y={y + 6} width={22 - index * 4} height="5" fill="#fb923c" />
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  if (type === 'time_trend') {
    return (
      <div className={cn(baseClass, 'bg-blue-50')} aria-hidden>
        <svg width="62" height="44" viewBox="0 0 62 44" fill="none">
          {[12, 22, 32].map((y) => <line key={y} x1="7" y1={y} x2="56" y2={y} stroke="#dbeafe" />)}
          <path d="M8 16 C20 15 28 22 38 24 C46 26 52 27 56 29" stroke="#3b82f6" strokeWidth="2" fill="none" />
          <path d="M8 32 C19 29 27 26 36 22 C45 18 51 16 56 13" stroke="#22c55e" strokeWidth="2" fill="none" />
          <line x1="7" y1="36" x2="57" y2="36" stroke="#94a3b8" />
        </svg>
      </div>
    )
  }

  if (type === 'notes') {
    return (
      <div className={cn(baseClass, 'bg-yellow-50')} aria-hidden>
        <svg width="58" height="44" viewBox="0 0 58 44">
          <text x="8" y="13" fontSize="10" fill="#64748b" fontWeight="700">ABC</text>
          {[20, 27, 34].map((y) => <line key={y} x1="8" y1={y} x2="42" y2={y} stroke="#cbd5e1" strokeWidth="2" />)}
          <line x1="42" y1="34" x2="52" y2="24" stroke="#f59e0b" strokeWidth="3" />
          <line x1="50" y1="22" x2="54" y2="26" stroke="#92400e" strokeWidth="2" />
        </svg>
      </div>
    )
  }

  if (type === 'single_question') {
    return (
      <div className={cn(baseClass, 'bg-blue-50')} aria-hidden>
        <svg width="66" height="48" viewBox="0 0 66 48">
          {[26, 16, 13, 26, 19].map((value, index) => {
            const y = 5 + index * 8
            return (
              <g key={`${value}-${index}`}>
                <rect x="6" y={y} width={value} height="5" rx="2" fill="#3b82f6" />
                <text x="58" y={y + 5} textAnchor="end" fontSize="7" fill="#64748b">{value}%</text>
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  return (
    <div className={cn(baseClass, 'bg-green-50')} aria-hidden>
      <svg width="58" height="46" viewBox="0 0 58 46">
        <line x1="29" y1="6" x2="29" y2="40" stroke="#cbd5e1" strokeDasharray="3 3" />
        <line x1="8" y1="23" x2="50" y2="23" stroke="#cbd5e1" strokeDasharray="3 3" />
        <circle cx="18" cy="15" r="4" fill="#f87171" />
        <circle cx="39" cy="13" r="4" fill="#22c55e" />
        <circle cx="47" cy="20" r="3" fill="#4ade80" />
        <circle cx="19" cy="33" r="3" fill="#94a3b8" />
        <circle cx="41" cy="33" r="4" fill="#60a5fa" />
      </svg>
    </div>
  )
}

function WidgetCatalogCard({
  item,
  selected,
  onSelect,
}: {
  item: (typeof WIDGET_CATALOG)[number]
  selected: boolean
  onSelect: (type: WidgetType) => void
}) {
  return (
    <button
      type="button"
      className={cn(
        'flex min-h-[80px] cursor-pointer gap-4 rounded-lg border p-4 text-left transition-all hover:border-blue-400 hover:shadow-sm',
        selected ? 'border-blue-500 bg-blue-50' : 'border-gray-200',
      )}
      onClick={() => onSelect(item.type)}
    >
      <WidgetThumbnail type={item.type} />
      <div className="min-w-0 flex-1">
        <WuText size="sm" as="span" className="font-semibold text-gray-900">
          {item.title}
        </WuText>
        <WuText size="sm" as="span" className="mt-1 block text-gray-500">
          {item.description}
        </WuText>
      </div>
    </button>
  )
}

function getSurveyOptions(surveys: LifecycleSurvey[]): SelectOption[] {
  return surveys.map((survey) => ({
    value: survey.id,
    label: survey.title,
  }))
}

function getSelectedSurvey(surveys: LifecycleSurvey[], surveyId: string): LifecycleSurvey {
  return surveys.find((survey) => survey.id === surveyId) ?? surveys[0]
}

function getMarkerOptions(survey?: LifecycleSurvey): SelectOption[] {
  return (survey?.markers ?? []).map((marker) => ({
    value: marker.id,
    label: marker.name,
  }))
}

function getDefaultWidth(type: WidgetType): DashboardWidget['width'] {
  return DEFAULT_FULL_WIDTH_TYPES.includes(type) ? 'full' : 'half'
}

function widgetNeedsQuestions(type: WidgetType | null): boolean {
  return Boolean(type && !NO_QUESTION_WIDGETS.includes(type))
}

function widgetHasAnalyticsType(type: WidgetType | null): boolean {
  return Boolean(type && ANALYTICS_TYPE_WIDGETS.includes(type))
}

function getWidgetDisplayName(type: WidgetType): string {
  return WIDGET_CATALOG.find((item) => item.type === type)?.title ?? type
}

function getQuestionLabel(question: Question): string {
  return question.text
}

function AlignedSelect({
  options,
  value,
  values = [],
  placeholder,
  disabled,
  multiple = false,
  onChange,
  onValuesChange,
}: {
  options: SelectOption[]
  value?: string
  values?: string[]
  placeholder: string
  disabled?: boolean
  multiple?: boolean
  onChange?: (next: string) => void
  onValuesChange?: (next: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  const selectedLabels = (multiple ? values : value ? [value] : [])
    .map((item) => options.find((option) => option.value === item)?.label ?? item)
    .filter((label) => label && label !== '- Select -')
  const hasValue = selectedLabels.length > 0

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex h-10 w-full items-center justify-between gap-2 rounded border px-3 text-left text-sm',
          disabled
            ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'
            : 'border-gray-300 bg-white hover:border-gray-400',
          !disabled && !hasValue && 'text-gray-400',
          !disabled && hasValue && 'text-gray-800',
        )}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="truncate">{hasValue ? selectedLabels.join(', ') : placeholder}</span>
        <span className="wm-arrow-drop-down shrink-0 text-xl leading-none text-gray-400" aria-hidden />
      </button>
      {open && !disabled ? (
        <div
          role="listbox"
          aria-multiselectable={multiple || undefined}
          className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded border border-gray-200 bg-white py-1 shadow-lg"
        >
          {options
            .filter((option) => !multiple || option.value !== 'none')
            .map((option) => {
              const checked = multiple ? values.includes(option.value) : value === option.value
              function selectOption(nextChecked = !checked) {
                if (multiple) {
                  onValuesChange?.(
                    nextChecked
                      ? [...values, option.value]
                      : values.filter((item) => item !== option.value),
                  )
                  return
                }
                onChange?.(option.value)
                setOpen(false)
              }
              return (
                <div
                  key={option.value}
                  role="option"
                  aria-selected={checked}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50',
                    checked && !multiple && 'bg-blue-50 font-medium text-blue-700',
                    !checked && 'text-gray-700',
                  )}
                  onClick={() => selectOption()}
                >
                  {multiple ? (
                    <span onClick={(event) => event.stopPropagation()}>
                      <WuCheckbox checked={checked} onChange={(next: boolean) => selectOption(next)} />
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                </div>
              )
            })}
        </div>
      ) : null}
    </div>
  )
}

function CircleIconButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="flex size-9 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
      aria-label={label}
      onClick={onClick}
    >
      <span className={cn(icon, 'text-base leading-none')} aria-hidden />
    </button>
  )
}

function FieldRow({
  label,
  children,
  helper,
  align = 'start',
}: {
  label: string
  children: ReactNode
  helper?: string
  align?: 'start' | 'center'
}) {
  return (
    <div className={cn('flex gap-4', align === 'center' ? 'items-center' : 'items-start')}>
      <label className={cn('w-32 shrink-0 text-sm text-gray-600', align === 'start' && 'pt-2')}>
        {label}
      </label>
      <div className="min-w-0 flex-1">
        {children}
        {helper && (
          <WuText size="sm" as="p" className="mt-1 text-gray-400">
            {helper}
          </WuText>
        )}
      </div>
    </div>
  )
}

type DriverPickerNode = {
  metric: DriverMetric
  children: DriverPickerNode[]
}

/**
 * Marker → building block → question tree for outcome/driver pickers.
 * Selecting a node toggles only that metric id (children are not auto-selected).
 */
function buildDriverPickerTree(metrics: DriverMetric[]): DriverPickerNode[] {
  const childrenByParent = new Map<string, DriverMetric[]>()
  for (const metric of metrics) {
    if (metric.kind === 'marker' || !metric.parentId) continue
    const siblings = childrenByParent.get(metric.parentId) ?? []
    siblings.push(metric)
    childrenByParent.set(metric.parentId, siblings)
  }

  function toNode(metric: DriverMetric): DriverPickerNode {
    const childMetrics = childrenByParent.get(metric.id) ?? []
    return {
      metric,
      children: childMetrics.map(toNode),
    }
  }

  const roots = metrics.filter((metric) => metric.kind === 'marker').map(toNode)
  const orphans = metrics.filter(
    (metric) => metric.kind !== 'marker' && !metric.parentId,
  )
  return [...roots, ...orphans.map(toNode)]
}

function collectExpandableIds(nodes: DriverPickerNode[]): string[] {
  const ids: string[] = []
  for (const node of nodes) {
    if (node.children.length > 0) {
      ids.push(node.metric.id)
      ids.push(...collectExpandableIds(node.children))
    }
  }
  return ids
}

function collectMarkerExpandableIds(nodes: DriverPickerNode[]): string[] {
  return nodes
    .filter((node) => node.metric.kind === 'marker' && node.children.length > 0)
    .map((node) => node.metric.id)
}

function labelClassForKind(kind: DriverMetric['kind']): string {
  if (kind === 'marker') return 'text-sm font-medium text-gray-900'
  if (kind === 'buildingBlock') return 'text-sm font-normal text-gray-800'
  return 'text-sm text-gray-600'
}

function MetricHierarchyRow({
  node,
  depth,
  expandedIds,
  onToggleExpand,
  outcomeQuestions,
  selectedIds,
  onToggle,
}: {
  node: DriverPickerNode
  depth: number
  expandedIds: Set<string>
  onToggleExpand: (id: string) => void
  outcomeQuestions: ReadonlySet<string>
  selectedIds: string[]
  onToggle: (metricId: string, checked: boolean) => void
}) {
  const { metric } = node
  const hasChildren = node.children.length > 0
  const isExpanded = expandedIds.has(metric.id)
  const overlaps = overlapsOutcome(metric.id, outcomeQuestions)
  const disabled = Boolean(metric.excluded) || overlaps
  const checked = selectedIds.includes(metric.id)
  const overlapCaption = overlaps && !metric.excluded

  return (
    <div>
      <div
        className={cn(
          'flex items-start gap-1.5 py-1',
          disabled && 'opacity-50',
        )}
        style={{ paddingLeft: 8 + depth * 24 }}
      >
        {hasChildren ? (
          <button
            type="button"
            className="mt-0.5 flex size-5 shrink-0 items-center justify-center text-gray-400 hover:text-gray-600"
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
            onClick={() => onToggleExpand(metric.id)}
          >
            <i
              className={isExpanded ? 'wc-chevron-down' : 'wc-chevron-right'}
              style={{ fontSize: 10 }}
              aria-hidden
            />
          </button>
        ) : (
          <span className="size-5 shrink-0" />
        )}
        <label
          className={cn(
            'min-w-0 flex-1',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer',
          )}
          title={
            disabled
              ? metric.excluded
                ? (metric.excludeReason ??
                  'This metric type cannot be used in driver analysis')
                : "Overlaps with your outcome — can't also be a driver"
              : undefined
          }
        >
          <span className="flex items-start gap-2">
            <WuCheckbox
              checked={checked}
              disabled={disabled}
              onChange={(nextChecked) => {
                if (disabled) return
                onToggle(metric.id, nextChecked)
              }}
            />
            <span>
              <span className={labelClassForKind(metric.kind)}>{metric.label}</span>
              {overlapCaption && (
                <span className="mt-0.5 block text-xs text-gray-400">
                  Overlaps with your outcome
                </span>
              )}
            </span>
          </span>
        </label>
      </div>
      {hasChildren &&
        isExpanded &&
        node.children.map((child) => (
          <MetricHierarchyRow
            key={child.metric.id}
            node={child}
            depth={depth + 1}
            expandedIds={expandedIds}
            onToggleExpand={onToggleExpand}
            outcomeQuestions={outcomeQuestions}
            selectedIds={selectedIds}
            onToggle={onToggle}
          />
        ))}
    </div>
  )
}

function MetricHierarchyTree({
  metrics,
  outcomeQuestions = new Set(),
  selectedIds,
  onToggle,
}: {
  metrics: DriverMetric[]
  outcomeQuestions?: ReadonlySet<string>
  selectedIds: string[]
  onToggle: (metricId: string, checked: boolean) => void
}) {
  const tree = useMemo(() => buildDriverPickerTree(metrics), [metrics])
  const markerIds = useMemo(() => collectMarkerExpandableIds(tree), [tree])
  const allExpandableIds = useMemo(() => collectExpandableIds(tree), [tree])
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(markerIds))

  function toggleExpand(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-3">
        <button
          type="button"
          className="text-xs text-gray-500 underline underline-offset-2 hover:text-gray-700"
          onClick={() => setExpandedIds(new Set(allExpandableIds))}
        >
          Expand all
        </button>
        <button
          type="button"
          className="text-xs text-gray-500 underline underline-offset-2 hover:text-gray-700"
          onClick={() => setExpandedIds(new Set())}
        >
          Collapse all
        </button>
      </div>
      <div className="max-h-72 overflow-y-auto rounded-md border border-gray-200 bg-white p-2">
        {tree.map((node) => (
          <MetricHierarchyRow
            key={node.metric.id}
            node={node}
            depth={0}
            expandedIds={expandedIds}
            onToggleExpand={toggleExpand}
            outcomeQuestions={outcomeQuestions}
            selectedIds={selectedIds}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  )
}

function getDefaultSurvey(surveys: LifecycleSurvey[]): LifecycleSurvey | undefined {
  return surveys[0]
}

export function AddWidgetModal({
  open,
  onOpenChange,
  currentLayout,
  tabWidgets,
  onWidgetAdd,
}: AddWidgetModalProps) {
  const [step, setStep] = useState(0)
  const [selectedType, setSelectedType] = useState<WidgetType | null>(null)
  const [analyticsType, setAnalyticsType] = useState<'mean' | 'favorability'>('mean')
  const [widgetName, setWidgetName] = useState('')
  const [widgetDescription, setWidgetDescription] = useState('')
  const [surveySearch, setSurveySearch] = useState('')
  const [selectedSurveyId, setSelectedSurveyId] = useState<string>('')
  const [selectedDeployment, setSelectedDeployment] = useState<string>(MOCK_DEPLOYMENTS[0].value)
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([])
  const [widgetConfig, setWidgetConfig] = useState<Record<string, unknown>>({})
  const [widgetSize, setWidgetSize] = useState<DashboardWidget['width']>('half')
  const [summarySettings, setSummarySettings] =
    useState<SummaryAdminSettingsFieldValues>(DEFAULT_SUMMARY_SETTINGS)
  void currentLayout

  const [responseRateSegment, setResponseRateSegment] = useState('none')
  const [responseRateValues, setResponseRateValues] = useState<string[]>([])
  const [responseRateCriteria, setResponseRateCriteria] = useState<ResponseRateCriteriaRow[]>([
    emptyResponseRateCriteria(),
  ])
  const [textAnalysisPackage, setTextAnalysisPackage] = useState<TextAnalysisPackage | null>(null)
  const [advancedDraft, setAdvancedDraft] =
    useState<TextAnalysisAdvancedDraft>(DEFAULT_ADVANCED_DRAFT)
  const [aiCredits, setAiCredits] = useState(() => getAiCreditsBalance())
  const { showToast } = useWuShowToast()

  const isSummaryFlow = selectedType === 'summary'
  const isResponseRateFlow = selectedType === 'response_rate'
  const isTextAnalysisFlow = selectedType === 'text_analysis'
  const isTextLiteFlow = isTextAnalysisFlow && textAnalysisPackage === 'lite'
  const isTextAdvancedFlow = isTextAnalysisFlow && textAnalysisPackage === 'advanced'
  const flowSteps = useMemo(() => {
    if (isSummaryFlow) return SUMMARY_STEPS
    if (isDriverAnalysisType(selectedType)) {
      return WIDGET_STEPS.map((stepItem, index) =>
        index === 3 ? { ...stepItem, label: 'Select drivers' } : stepItem,
      )
    }
    if (selectedType === 'response_rate') {
      return WIDGET_STEPS.map((stepItem, index) =>
        index === 3 ? { ...stepItem, label: 'Segment' } : stepItem,
      )
    }
    if (selectedType === 'text_analysis') {
      if (textAnalysisPackage === 'lite') return TEXT_ANALYSIS_LITE_STEPS
      if (textAnalysisPackage === 'advanced') return TEXT_ANALYSIS_ADVANCED_STEPS
      return TEXT_ANALYSIS_PACKAGE_STEPS
    }
    return WIDGET_STEPS
  }, [isSummaryFlow, selectedType, textAnalysisPackage])
  const maxStep = flowSteps.length - 1
  const dataWidgetsOnTab = getDataWidgets(tabWidgets)

  const catalogItems = WIDGET_CATALOG.filter((item) => item.type !== 'summary')
  const summaryItem = WIDGET_CATALOG.find((item) => item.type === 'summary')
  const surveys = useMemo(() => getSurveys(), [])
  const selectedSurvey = getSelectedSurvey(surveys, selectedSurveyId)
  const surveyOptions = getSurveyOptions(surveys)
  const filteredSurveys = useMemo(
    () =>
      surveys.filter((survey) => {
        if (selectedType === 'response_rate' && survey.type === '360') return false
        return survey.title.toLowerCase().includes(surveySearch.trim().toLowerCase())
      }),
    [selectedType, surveys, surveySearch],
  )
  const markerOptions = getMarkerOptions(selectedSurvey)
  const selectedQuestionObjects = selectedSurvey?.questions.filter((question) =>
    selectedQuestions.includes(question.id),
  ) ?? []
  const openTextQuestions = useMemo(
    () => selectedSurvey?.questions.filter((question) => question.type === 'open_text') ?? [],
    [selectedSurvey],
  )
  const needsQuestions = widgetNeedsQuestions(selectedType)
  const standardSourceValid =
    Boolean(selectedSurveyId) && (!needsQuestions || selectedQuestions.length > 0)
  const sourceValid =
    isDriverAnalysisType(selectedType)
      ? Boolean(selectedSurveyId) &&
        Boolean(selectedDeployment) &&
        Boolean(widgetConfig.outcomeMetricId)
      : standardSourceValid
  const driverOutcomeId = widgetConfig.outcomeMetricId as string | undefined
  const driverMetricIds = (widgetConfig.driverMetricIds as string[] | undefined) ?? []
  const driverStepValid =
    !isDriverAnalysisType(selectedType) ||
    (Boolean(driverOutcomeId) && driverMetricIds.length >= MIN_DRIVER_PLOT_POINTS)
  const showSentiment = Boolean(widgetConfig.showSentiment)
  const textLiteCanContinue =
    (step === 0 && Boolean(selectedType)) ||
    (step === 1 && textAnalysisPackage === 'lite') ||
    (step === 2 && widgetName.trim().length > 0) ||
    (step === 3 && Boolean(selectedSurveyId) && selectedQuestions.length === 1) ||
    (step === 4 && Boolean(selectedSurveyId) && selectedQuestions.length === 1)
  const advancedCreditsRequired = estimateAdvancedCreditsRequired({
    questionCount: selectedQuestions.length,
    responseCount: selectedSurvey?.responseCount ?? 0,
  })
  const textAdvancedCanContinue =
    (step === 0 && Boolean(selectedType)) ||
    (step === 1 && textAnalysisPackage === 'advanced' && aiCredits > 0) ||
    (step === 2 && widgetName.trim().length > 0) ||
    (step === 3 &&
      Boolean(selectedSurveyId) &&
      Boolean(selectedDeployment) &&
      selectedQuestions.length > 0) ||
    (step === 4 &&
      widgetName.trim().length > 0 &&
      selectedQuestions.length > 0 &&
      isAdvancedModelValid(advancedDraft) &&
      advancedCreditsRequired > 0 &&
      advancedCreditsRequired <= aiCredits)
  const canContinue = isTextLiteFlow
    ? textLiteCanContinue
    : isTextAdvancedFlow
      ? textAdvancedCanContinue
      : isTextAnalysisFlow
        ? (step === 0 && Boolean(selectedType)) || (step === 1 && textAnalysisPackage !== null)
        : (step === 0 && Boolean(selectedType)) ||
          (isSummaryFlow && step === 1 && widgetName.trim().length > 0) ||
          (isSummaryFlow && step === 2 && dataWidgetsOnTab.length > 0) ||
          (!isSummaryFlow && step === 1 && widgetName.trim().length > 0) ||
          (!isSummaryFlow && step === 2 && sourceValid) ||
          (!isSummaryFlow &&
            step === 3 &&
            sourceValid &&
            widgetName.trim().length > 0 &&
            driverStepValid)

  const resetModalState = useCallback(() => {
    const defaultSurvey = getDefaultSurvey(surveys)
    setStep(0)
    setSelectedType(null)
    setAnalyticsType('mean')
    setWidgetName('')
    setWidgetDescription('')
    setSurveySearch('')
    setSelectedSurveyId(defaultSurvey?.id ?? '')
    setSelectedDeployment(MOCK_DEPLOYMENTS[0].value)
    setSelectedQuestions([])
    setWidgetConfig({})
    setWidgetSize('half')
    setSummarySettings(DEFAULT_SUMMARY_SETTINGS)
    setResponseRateSegment('none')
    setResponseRateValues([])
    setResponseRateCriteria([emptyResponseRateCriteria()])
    setTextAnalysisPackage(null)
    setAdvancedDraft(DEFAULT_ADVANCED_DRAFT)
    setAiCredits(getAiCreditsBalance())
  }, [surveys])

  useEffect(() => {
    if (open) resetModalState()
  }, [open, resetModalState])

  function handleSelectTextPackage(pkg: TextAnalysisPackage) {
    setTextAnalysisPackage(pkg)
    setSelectedQuestions([])
    setWidgetDescription('')
    setAdvancedDraft(DEFAULT_ADVANCED_DRAFT)
    setWidgetConfig({})
    setWidgetName(pkg === 'advanced' ? 'New text analysis' : getWidgetDisplayName('text_analysis'))
  }

  function handleRechargeAiCredits() {
    const next = rechargeAiCredits(10_000)
    setAiCredits(next)
    showToast({ variant: 'success', message: 'AI credits recharged' })
  }

  function handleModalOpenChange(nextOpen: boolean) {
    if (!nextOpen) resetModalState()
    onOpenChange(nextOpen)
  }

  function handleSelect(type: WidgetType) {
    setSelectedType(type)
    setAnalyticsType('mean')
    setWidgetName(type === 'summary' ? 'Summary & Recommendations' : getWidgetDisplayName(type))
    setWidgetDescription('')
    setSelectedQuestions([])
    setTextAnalysisPackage(null)
    setAdvancedDraft(DEFAULT_ADVANCED_DRAFT)
    if (isDriverAnalysisType(type)) {
      const eligible = getEligibleDriverMetrics()
      const defaultOutcome = eligible.find((m) => m.kind === 'marker') ?? eligible[0]
      const defaultDrivers = eligible
        .filter((m) => m.id !== defaultOutcome?.id && m.kind === 'marker')
        .slice(0, 5)
        .map((m) => m.id)
      setWidgetConfig(
        defaultOutcome
          ? {
              outcomeMetricId: defaultOutcome.id,
              outcomeLabel: defaultOutcome.label,
              driverMetricIds: defaultDrivers,
            }
          : {},
      )
    } else {
      setWidgetConfig({})
    }
    setWidgetSize(getDefaultWidth(type))
    setSummarySettings(DEFAULT_SUMMARY_SETTINGS)
    setResponseRateSegment('none')
    setResponseRateValues([])
    setResponseRateCriteria([emptyResponseRateCriteria()])
  }

  function updateResponseRateSegment(next: string) {
    setResponseRateSegment(next)
    setResponseRateValues([])
    setResponseRateCriteria([emptyResponseRateCriteria()])
  }

  function handleCreate() {
    if (!selectedType) return

    if (selectedType === 'summary') {
      onWidgetAdd({
        type: 'summary',
        title: widgetName.trim() || 'Summary & Recommendations',
        description: widgetDescription,
        width: 'full',
        summaryConfig: buildSummaryAdminConfigFromFields(summarySettings, getCurrentUser().id, {
          isGenerating: true,
        }),
      })
      handleModalOpenChange(false)
      return
    }

    if (!selectedSurvey) return

    if (selectedType === 'text_analysis') {
      const baseName = widgetName.trim() || 'Text analysis'
      const questionIds =
        textAnalysisPackage === 'advanced' ? selectedQuestions : selectedQuestions.slice(0, 1)
      if (questionIds.length === 0) return
      if (textAnalysisPackage === 'advanced' && aiCredits <= 0) {
        showToast({ variant: 'error', message: 'Recharge AI credits to create Advanced text analysis' })
        return
      }

      const sharedConfig =
        textAnalysisPackage === 'advanced'
          ? buildAdvancedConfig(advancedDraft, showSentiment)
          : {
              analysisMode: 'lite' as const,
              showSentiment,
            }

      const configs: AddWidgetConfig[] = questionIds.map((questionId) => {
        const question = selectedSurvey.questions.find((item) => item.id === questionId)
        return {
          type: 'text_analysis',
          title: baseName,
          description: widgetDescription,
          surveyId: selectedSurveyId,
          width: 'full',
          config: {
            description: widgetDescription,
            surveyId: selectedSurveyId,
            deployment: selectedDeployment,
            questions: [questionId],
            questionLabel: question?.text,
            ...sharedConfig,
          },
        }
      })
      onWidgetAdd(configs.length === 1 ? configs[0] : configs)

      showToast({
        variant: 'success',
        message:
          questionIds.length > 1
            ? `${questionIds.length} Text analysis widgets added`
            : textAnalysisPackage === 'advanced'
              ? 'Advanced Text analysis widget added'
              : 'Lite Text analysis widget added',
      })
      handleModalOpenChange(false)
      return
    }

    onWidgetAdd({
      type: selectedType,
      title: widgetName.trim() || getWidgetDisplayName(selectedType),
      description: widgetDescription,
      surveyId: selectedSurveyId,
      width: widgetSize,
      config: {
        analyticsType,
        description: widgetDescription,
        surveyId: selectedSurveyId,
        deployment: selectedDeployment,
        questions: selectedType === 'response_rate' ? [] : selectedQuestions,
        ...widgetConfig,
        ...(selectedType === 'response_rate'
          ? {
              segment: responseRateSegment === 'none' ? '' : responseRateSegment,
              segmentValues: responseRateSegment === 'none' ? [] : responseRateValues,
              segmentCriteria:
                responseRateSegment === 'none'
                  ? []
                  : responseRateCriteria
                      .filter((row) => row.dimension !== 'none')
                      .map((row) => ({ dimension: row.dimension, values: row.values })),
            }
          : {}),
      },
    })
    handleModalOpenChange(false)
  }

  function updateWidgetConfig(key: string, value: unknown) {
    setWidgetConfig((current) => ({ ...current, [key]: value }))
  }

  function toggleQuestion(questionId: string) {
    if (selectedType === 'text_analysis' && textAnalysisPackage !== 'advanced') {
      setSelectedQuestions([questionId])
      return
    }
    setSelectedQuestions((current) =>
      current.includes(questionId)
        ? current.filter((id) => id !== questionId)
        : [...current, questionId],
    )
  }

  function toggleAllQuestions(checked: boolean) {
    setSelectedQuestions(checked ? selectedSurvey?.questions.map((question) => question.id) ?? [] : [])
  }

  function handleSurveySelect(surveyId: string) {
    setSelectedSurveyId(surveyId)
    setSelectedDeployment(MOCK_DEPLOYMENTS[0].value)
    setSelectedQuestions([])
    // Survey change resets outcome + drivers for driver_analysis (and config for others).
    setWidgetConfig({})
  }

  function getConfigOption(key: string, options: SelectOption[], fallback: SelectOption): SelectOption {
    const value = widgetConfig[key]
    return options.find((option) => option.value === value) ?? fallback
  }

  function renderSelectedQuestionsText(questions: Question[]) {
    if (questions.length === 0) return 'No questions selected'
    return questions.map((question) => question.text).join(', ')
  }

  function renderColumnsSet() {
    if (!selectedType) return null

    if (selectedType === 'scorecard' || selectedType === 'heatmap') {
      return (
        <>
          <FieldRow label="Group by">
            <WuSelect
              data={GROUP_BY_OPTIONS}
              accessorKey={{ value: 'value', label: 'label' }}
              value={getConfigOption('groupBy', GROUP_BY_OPTIONS, GROUP_BY_OPTIONS[2])}
              onSelect={(value) => updateWidgetConfig('groupBy', (value as SelectOption).value)}
              variant="outlined"
            />
          </FieldRow>
          <FieldRow label="Show comparison">
            <WuToggle
              checked={(widgetConfig.showComparison as boolean | undefined) ?? true}
              onChange={(checked) => updateWidgetConfig('showComparison', checked)}
              Label="Show comparison column"
            />
          </FieldRow>
          <FieldRow label="Min respondents" helper="Minimum respondents to show data">
            <WuInput
              type="number"
              value={String((widgetConfig.minRespondents as number | undefined) ?? 5)}
              onChange={(event) => updateWidgetConfig('minRespondents', Number(event.target.value))}
            />
          </FieldRow>
        </>
      )
    }

    if (selectedType === 'enps') {
      return (
        <>
          <FieldRow label="Show segment breakdown">
            <WuToggle
              checked={(widgetConfig.showSegmentBreakdown as boolean | undefined) ?? true}
              onChange={(checked) => updateWidgetConfig('showSegmentBreakdown', checked)}
            />
          </FieldRow>
          <FieldRow label="Comparison survey">
            <WuSelect
              data={surveyOptions}
              accessorKey={{ value: 'value', label: 'label' }}
              value={surveyOptions.find((survey) => survey.value === widgetConfig.comparisonSurveyId)}
              onSelect={(value) => updateWidgetConfig('comparisonSurveyId', (value as SelectOption).value)}
              variant="outlined"
              placeholder="Select for comparison (optional)"
            />
          </FieldRow>
        </>
      )
    }

    if (selectedType === 'time_trend') {
      const selectedMetrics = (widgetConfig.metrics as string[] | undefined) ?? ['overall']
      const toggleMetric = (metricId: string) => {
        const next = selectedMetrics.includes(metricId)
          ? selectedMetrics.filter((id) => id !== metricId)
          : [...selectedMetrics, metricId]
        updateWidgetConfig('metrics', next)
      }

      return (
        <FieldRow label="Metrics to show">
          <div className="space-y-2">
            <label className="flex items-center gap-3">
              <WuCheckbox checked={selectedMetrics.includes('overall')} onChange={() => toggleMetric('overall')} />
              <WuText size="sm" as="span" className="text-gray-700">
                Overall
              </WuText>
            </label>
            {markerOptions.map((marker) => (
              <label key={marker.value} className="flex items-center gap-3">
                <WuCheckbox checked={selectedMetrics.includes(marker.value)} onChange={() => toggleMetric(marker.value)} />
                <WuText size="sm" as="span" className="text-gray-700">
                  {marker.label}
                </WuText>
              </label>
            ))}
          </div>
        </FieldRow>
      )
    }

    if (isDriverAnalysisType(selectedType)) {
      const outcomeMetricId = (widgetConfig.outcomeMetricId as string | undefined) ?? ''
      const driverMetricIds = (widgetConfig.driverMetricIds as string[] | undefined) ?? []
      const outcomeQuestions = outcomeMetricId
        ? descendantQuestionsOf(outcomeMetricId)
        : new Set<string>()

      function toggleDriver(metricId: string, nextChecked: boolean) {
        const next = nextChecked
          ? [...driverMetricIds, metricId]
          : driverMetricIds.filter((id) => id !== metricId)
        updateWidgetConfig('driverMetricIds', next)
      }

      return (
        <div className="space-y-6">
          <div className="mb-3 rounded border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-900">
            Outcome: <strong>{(widgetConfig.outcomeLabel as string) || '—'}</strong>
          </div>

          <div>
            <WuText size="sm" as="p" className="mb-1 font-medium text-gray-900">
              Driver metrics
            </WuText>
            <WuText size="sm" as="p" className="mb-2 text-xs text-gray-500">
              Checking a parent selects only that level — children are not auto-selected.
            </WuText>
            <MetricHierarchyTree
              metrics={DRIVER_METRICS}
              outcomeQuestions={outcomeQuestions}
              selectedIds={driverMetricIds}
              onToggle={toggleDriver}
            />
            <WuText
              size="sm"
              as="p"
              className={cn(
                'mt-2 text-xs',
                driverMetricIds.length >= MIN_DRIVER_PLOT_POINTS
                  ? 'text-gray-500'
                  : 'text-amber-700',
              )}
            >
              {driverMetricIds.length} of {MIN_DRIVER_PLOT_POINTS} selected
            </WuText>
          </div>
        </div>
      )
    }

    if (selectedType === 'single_question') {
      return (
        <FieldRow label="Selected question">
          <div className="rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
            {selectedQuestionObjects.length > 1
              ? renderSelectedQuestionsText(selectedQuestionObjects)
              : selectedQuestionObjects[0]?.text ?? 'No question selected'}
          </div>
        </FieldRow>
      )
    }

    if (selectedType === 'survey_comparison') {
      return (
        <FieldRow label="Compare with">
          <WuSelect
            data={surveyOptions.filter((survey) => survey.value !== selectedSurveyId)}
            accessorKey={{ value: 'value', label: 'label' }}
            value={surveyOptions.find((survey) => survey.value === widgetConfig.compareWithSurveyId)}
            onSelect={(value) => updateWidgetConfig('compareWithSurveyId', (value as SelectOption).value)}
            variant="outlined"
            placeholder="Select survey to compare"
          />
        </FieldRow>
      )
    }

    if (selectedType === 'text_report') {
      const openTextQuestions = selectedQuestionObjects.filter((question) => question.type === 'open_text')
      return (
        <FieldRow label="Questions to analyse">
          <div className="rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
            {renderSelectedQuestionsText(openTextQuestions.length > 0 ? openTextQuestions : selectedQuestionObjects)}
          </div>
        </FieldRow>
      )
    }

    if (selectedType === 'notes') {
      return (
        <FieldRow label="Note content">
          <WuTextarea
            rows={4}
            value={(widgetConfig.noteContent as string | undefined) ?? ''}
            placeholder="Add your note here..."
            onChange={(event) => updateWidgetConfig('noteContent', event.target.value)}
          />
        </FieldRow>
      )
    }

    return (
      <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
        No additional settings required for this widget type.
      </div>
    )
  }

  function renderSurveyPickerColumn() {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
        <WuText size="sm" as="p" className="mb-2 font-semibold text-gray-800">
          Survey
        </WuText>
        <WuInput
          value={surveySearch}
          placeholder="Search surveys"
          onChange={(event) => setSurveySearch(event.target.value)}
        />
        <div className="mt-3 max-h-[320px] space-y-1 overflow-y-auto">
          {filteredSurveys.map((survey) => {
            const isSelected = survey.id === selectedSurveyId
            return (
              <button
                key={survey.id}
                type="button"
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-700 hover:bg-gray-50',
                )}
                onClick={() => handleSurveySelect(survey.id)}
              >
                <span className="truncate font-medium">{survey.title}</span>
              </button>
            )
          })}
          {filteredSurveys.length === 0 && (
            <WuText size="sm" as="p" className="px-3 py-4 text-gray-500">
              No surveys found
            </WuText>
          )}
        </div>
      </div>
    )
  }

  function renderStepContent() {
    if (step === 0) {
      return (
        <>
          <WuHeading size="sm" className="mb-4">
            Select a widget type
          </WuHeading>
          <div className="grid max-h-[420px] grid-cols-2 gap-4 overflow-y-auto pr-1">
            {summaryItem && (
              <WidgetCatalogCard item={summaryItem} selected={selectedType === 'summary'} onSelect={handleSelect} />
            )}
            {catalogItems.map((item) => (
              <WidgetCatalogCard key={item.type} item={item} selected={selectedType === item.type} onSelect={handleSelect} />
            ))}
          </div>
        </>
      )
    }

    if (isTextAnalysisFlow) {
      if (step === 1) {
        return (
          <TextAnalysisPackageChooser
            selected={textAnalysisPackage}
            aiCredits={aiCredits}
            onSelect={handleSelectTextPackage}
            onRecharge={handleRechargeAiCredits}
          />
        )
      }

      if (isTextLiteFlow) {
        if (step === 2) {
          return (
            <div className="space-y-5">
              <FieldRow label="Name">
                <div className="space-y-1">
                  <WuInput
                    value={widgetName}
                    placeholder="Enter name"
                    maxLength={100}
                    onChange={(event) => setWidgetName(event.target.value.slice(0, 100))}
                  />
                  <div className="text-right text-xs text-gray-400">{widgetName.length}/100</div>
                </div>
              </FieldRow>
              <FieldRow label="Description">
                <WuTextarea
                  rows={4}
                  value={widgetDescription}
                  placeholder="Optional description"
                  onChange={(event) => setWidgetDescription(event.target.value)}
                />
              </FieldRow>
            </div>
          )
        }

        if (step === 3) {
          return (
            <div className="grid min-h-[360px] grid-cols-[34%_66%] gap-4">
              {renderSurveyPickerColumn()}
              <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <FieldRow label="Deployment" align="start">
                  <WuSelect
                    data={MOCK_DEPLOYMENTS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={MOCK_DEPLOYMENTS.find(
                      (deployment) => deployment.value === selectedDeployment,
                    )}
                    onSelect={(value) => setSelectedDeployment((value as SelectOption).value)}
                    variant="outlined"
                  />
                </FieldRow>
                <TextAnalysisOpenTextQuestionList
                  questions={openTextQuestions}
                  selectedIds={selectedQuestions}
                  multi={false}
                  onToggle={toggleQuestion}
                />
              </div>
            </div>
          )
        }

        if (step === 4) {
          return (
            <div className="flex min-h-[360px] flex-col items-center justify-center px-6">
              <div
                className={cn(
                  'w-full max-w-md rounded-xl border bg-white p-6 shadow-sm transition-colors',
                  showSentiment ? 'border-blue-200' : 'border-gray-200',
                )}
              >
                <div className="flex items-start justify-between gap-6">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-gray-900">
                      Include sentiment analysis
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-gray-600">
                      Optional for Lite. Leave off for a ranked topics list. Turn on to add
                      Sentiment by topic and Topic map.
                    </p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <WuToggle
                      checked={showSentiment}
                      onChange={(checked) => updateWidgetConfig('showSentiment', checked)}
                      Label="Include sentiment analysis"
                    />
                  </div>
                </div>
              </div>
            </div>
          )
        }
      }

      if (isTextAdvancedFlow) {
        if (step === 2) {
          return (
            <div className="space-y-5">
              <FieldRow label="Name">
                <div className="space-y-1">
                  <WuInput
                    value={widgetName}
                    placeholder="Enter name"
                    maxLength={100}
                    onChange={(event) => setWidgetName(event.target.value.slice(0, 100))}
                  />
                  <div className="text-right text-xs text-gray-400">{widgetName.length}/100</div>
                </div>
              </FieldRow>
              <FieldRow label="Description">
                <WuTextarea
                  rows={4}
                  value={widgetDescription}
                  placeholder="Optional description"
                  onChange={(event) => setWidgetDescription(event.target.value)}
                />
              </FieldRow>
            </div>
          )
        }

        if (step === 3) {
          return (
            <div className="space-y-3">
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3">
                <p className="text-sm text-blue-900">
                  Each selected question becomes its own widget named{' '}
                  <span className="font-semibold">
                    {widgetName.trim() || 'New text analysis'}
                  </span>
                  .
                </p>
              </div>
              <div className="grid min-h-[360px] grid-cols-[34%_66%] gap-4">
                {renderSurveyPickerColumn()}
                <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <FieldRow label="Deployment" align="start">
                    <WuSelect
                      data={MOCK_DEPLOYMENTS}
                      accessorKey={{ value: 'value', label: 'label' }}
                      value={MOCK_DEPLOYMENTS.find(
                        (deployment) => deployment.value === selectedDeployment,
                      )}
                      onSelect={(value) => setSelectedDeployment((value as SelectOption).value)}
                      variant="outlined"
                    />
                  </FieldRow>
                  <TextAnalysisOpenTextQuestionList
                    questions={openTextQuestions}
                    selectedIds={selectedQuestions}
                    multi
                    onToggle={toggleQuestion}
                    onToggleAll={(checked) =>
                      setSelectedQuestions(
                        checked ? openTextQuestions.map((question) => question.id) : [],
                      )
                    }
                  />
                </div>
              </div>
            </div>
          )
        }

        if (step === 4) {
          return (
            <TextAnalysisAdvancedModelSetup
              draft={advancedDraft}
              onChange={(patch) => setAdvancedDraft((current) => ({ ...current, ...patch }))}
              showSentiment={showSentiment}
              onShowSentimentChange={(checked) => updateWidgetConfig('showSentiment', checked)}
              creditsAvailable={aiCredits}
              creditsRequired={advancedCreditsRequired}
              questionCount={selectedQuestions.length}
            />
          )
        }
      }

      return null
    }

    if (step === 1) {
      if (isSummaryFlow) {
        return (
          <div className="space-y-5">
            <FieldRow label="Name">
              <div className="space-y-1">
                <WuInput
                  value={widgetName}
                  placeholder="Enter name"
                  maxLength={100}
                  onChange={(event) => setWidgetName(event.target.value.slice(0, 100))}
                />
                <div className="text-right text-xs text-gray-400">{widgetName.length}/100</div>
              </div>
            </FieldRow>
            <FieldRow label="Description">
              <WuTextarea
                rows={4}
                value={widgetDescription}
                placeholder="Describe what this summary covers..."
                onChange={(event) => setWidgetDescription(event.target.value)}
              />
            </FieldRow>
            <div className="rounded-lg border border-purple-200 bg-purple-50 p-3">
              <div className="flex items-start gap-2">
                <span className="text-purple-500" aria-hidden>
                  ✦
                </span>
                <div>
                  <WuText size="sm" as="p" className="text-purple-700">
                    This widget generates an AI-powered summary of all data currently on this dashboard
                    tab, combined with your organization&apos;s context settings.
                  </WuText>
                </div>
              </div>
            </div>
          </div>
        )
      }

      return (
        <div className="space-y-5">
          {widgetHasAnalyticsType(selectedType) && (
            <>
              <FieldRow label="Analytics">
                <WuRadioGroup
                  options={ANALYTICS_TYPE_OPTIONS}
                  defaultValue={analyticsType}
                  onChange={(value) => setAnalyticsType(value as 'mean' | 'favorability')}
                />
              </FieldRow>
              <div className="border-b border-gray-100" />
            </>
          )}
          <FieldRow label="Name">
            <div className="space-y-1">
              <WuInput
                value={widgetName}
                placeholder="Enter name"
                maxLength={100}
                onChange={(event) => setWidgetName(event.target.value.slice(0, 100))}
              />
              <div className="text-right text-xs text-gray-400">{widgetName.length}/100</div>
            </div>
          </FieldRow>
          <FieldRow label="Description">
            <WuTextarea
              rows={4}
              value={widgetDescription}
              placeholder="Optional description"
              onChange={(event) => setWidgetDescription(event.target.value)}
            />
          </FieldRow>
        </div>
      )
    }

    if (step === 2) {
      if (isSummaryFlow) {
        return (
          <SummaryAdminSettingsFields
            values={summarySettings}
            onChange={(patch) => setSummarySettings((current) => ({ ...current, ...patch }))}
            dataWidgets={dataWidgetsOnTab}
            showDataCheck
          />
        )
      }

      return (
        <div className="grid min-h-[390px] grid-cols-[35%_65%] gap-4">
          <div className="rounded border border-gray-100 bg-white p-3">
            <WuText size="sm" as="p" className="mb-2 font-medium text-gray-700">
              Select a survey
            </WuText>
            <WuInput
              value={surveySearch}
              placeholder="Search for survey"
              onChange={(event) => setSurveySearch(event.target.value)}
            />
            <div className="mt-3 max-h-[320px] overflow-y-auto">
              {filteredSurveys.map((survey) => {
                const isSelected = survey.id === selectedSurveyId
                return (
                  <button
                    key={survey.id}
                    type="button"
                    className={cn(
                      'flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm transition-colors',
                      isSelected ? 'bg-blue-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50',
                    )}
                    onClick={() => handleSurveySelect(survey.id)}
                  >
                    <span aria-hidden className="text-xs">
                      ≡
                    </span>
                    <span className="truncate">{survey.title}</span>
                  </button>
                )
              })}
              {filteredSurveys.length === 0 && (
                <WuText size="sm" as="p" className="px-3 py-4 text-gray-500">
                  No surveys found
                </WuText>
              )}
            </div>
          </div>

          <div
            className={cn(
              'rounded border border-gray-100 bg-white p-4',
              isResponseRateFlow && 'flex h-full min-h-[390px] flex-col',
            )}
          >
            <FieldRow label="Deployment" align={isResponseRateFlow ? 'center' : 'start'}>
              <WuSelect
                data={MOCK_DEPLOYMENTS}
                accessorKey={{ value: 'value', label: 'label' }}
                value={MOCK_DEPLOYMENTS.find((deployment) => deployment.value === selectedDeployment)}
                onSelect={(value) => setSelectedDeployment((value as SelectOption).value)}
                variant="outlined"
              />
            </FieldRow>
            {isDriverAnalysisType(selectedType) && (
              <>
                <div className="my-3 border-b border-gray-100" />
                <FieldRow label="Outcome">
                  <WuText size="sm" as="p" className="text-gray-500">
                    Choose the metric you want to explain. Drivers on the next step are filtered
                    to avoid overlap with your outcome.
                  </WuText>
                  <div className="mt-2 max-h-64 overflow-y-auto rounded border border-gray-200 bg-white p-2">
                    {(['marker', 'buildingBlock', 'question'] as const).map((kind) => {
                      const bucket = DRIVER_METRICS.filter((m) => m.kind === kind && !m.excluded)
                      if (bucket.length === 0) return null
                      return (
                        <div key={kind} className="mb-2 last:mb-0">
                          <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-gray-500">
                            {kind === 'marker'
                              ? 'Markers'
                              : kind === 'buildingBlock'
                                ? 'Building blocks'
                                : 'Questions'}
                          </div>
                          {bucket.map((metric) => (
                            <label
                              key={metric.id}
                              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-gray-50"
                            >
                              <input
                                type="radio"
                                name="driver-outcome-source"
                                className="accent-blue-600"
                                checked={widgetConfig.outcomeMetricId === metric.id}
                                onChange={() => {
                                  updateWidgetConfig('outcomeMetricId', metric.id)
                                  updateWidgetConfig('outcomeLabel', metric.label)
                                  const outcomeQs = descendantQuestionsOf(metric.id)
                                  const nextDrivers = (
                                    (widgetConfig.driverMetricIds as string[] | undefined) ?? []
                                  ).filter((id) => !overlapsOutcome(id, outcomeQs))
                                  updateWidgetConfig('driverMetricIds', nextDrivers)
                                }}
                              />
                              <span>{metric.label}</span>
                            </label>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                </FieldRow>
              </>
            )}
            {isResponseRateFlow ? (
              <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center px-8 text-center">
                <svg width="168" height="104" viewBox="0 0 168 104" fill="none" aria-hidden>
                  <rect x="16" y="28" width="86" height="62" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
                  <rect x="28" y="42" width="40" height="6" rx="2" fill="#93C5FD" />
                  <rect x="28" y="56" width="58" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="28" y="66" width="46" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="64" y="12" width="88" height="68" rx="6" fill="white" stroke="#60A5FA" />
                  <circle cx="94" cy="46" r="16" stroke="#DBEAFE" strokeWidth="6" />
                  <path
                    d="M94 30 a16 16 0 0 1 13.9 8"
                    stroke="#2563EB"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <rect x="118" y="34" width="22" height="4" rx="2" fill="#BFDBFE" />
                  <rect x="118" y="44" width="16" height="4" rx="2" fill="#BFDBFE" />
                  <rect x="118" y="54" width="20" height="4" rx="2" fill="#BFDBFE" />
                </svg>
                <p className="mt-5 text-sm text-blue-600">
                  Click{' '}
                  <button
                    type="button"
                    className="font-medium hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
                    disabled={!selectedSurveyId}
                    onClick={() => setStep(3)}
                  >
                    Next
                  </button>{' '}
                  to continue building your widget.
                </p>
              </div>
            ) : !isDriverAnalysisType(selectedType) ? (
              <>
                <div className="my-3 border-b border-gray-100" />
                {!needsQuestions ? (
                  <WuText size="sm" as="p" className="text-gray-500 italic">
                    This widget uses all available data from the selected survey.
                  </WuText>
                ) : (
                  <div className="max-h-[280px] overflow-y-auto">
                    <div className="sticky top-0 z-10 flex items-center gap-3 bg-white py-2">
                      <WuCheckbox
                        checked={
                          Boolean(selectedSurvey?.questions.length) &&
                          selectedQuestions.length === selectedSurvey?.questions.length
                        }
                        partial={Boolean(
                          selectedQuestions.length &&
                            selectedQuestions.length !== selectedSurvey?.questions.length,
                        )}
                        onChange={toggleAllQuestions}
                      />
                      <WuText size="sm" as="span" className="font-medium text-gray-700">
                        Questions
                      </WuText>
                    </div>
                    {selectedSurvey?.questions.length ? (
                      selectedSurvey.questions.map((question) => (
                        <button
                          key={question.id}
                          type="button"
                          className="flex w-full items-start gap-3 px-1 py-2 text-left hover:bg-gray-50"
                          onClick={() => toggleQuestion(question.id)}
                        >
                          <WuCheckbox
                            checked={selectedQuestions.includes(question.id)}
                            onChange={() => undefined}
                          />
                          <WuText size="sm" as="span" className="text-gray-700">
                            {getQuestionLabel(question)}
                          </WuText>
                        </button>
                      ))
                    ) : (
                      <WuText size="sm" as="p" className="py-4 text-gray-500">
                        No questions available
                      </WuText>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )
    }

    if (step === 3 && isResponseRateFlow) {
      const segmentValues = RESPONSE_RATE_SEGMENT_VALUES[responseRateSegment] ?? []
      const segmentChosen = responseRateSegment !== 'none'
      const criteriaDimensionOptions = RESPONSE_RATE_SEGMENT_OPTIONS.filter(
        (option) => option.value === 'none' || option.value !== responseRateSegment,
      )
      return (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm text-gray-800">Segment</p>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-x-4">
              <AlignedSelect
                options={RESPONSE_RATE_SEGMENT_OPTIONS}
                value={responseRateSegment}
                placeholder="- select -"
                onChange={updateResponseRateSegment}
              />
              <AlignedSelect
                multiple
                options={segmentValues}
                values={responseRateValues}
                placeholder="- select value(s) -"
                disabled={!segmentChosen}
                onValuesChange={setResponseRateValues}
              />
              <span aria-hidden />
            </div>
          </div>
          {responseRateCriteria.map((row, index) => {
            const criteriaValues = RESPONSE_RATE_SEGMENT_VALUES[row.dimension] ?? []
            const isLast = index === responseRateCriteria.length - 1
            return (
              <div key={index}>
                {index === 0 ? <p className="mb-2 text-sm text-gray-800">Criteria</p> : null}
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-x-4">
                  <AlignedSelect
                    options={criteriaDimensionOptions}
                    value={row.dimension}
                    placeholder="- select -"
                    disabled={!segmentChosen}
                    onChange={(dimension) =>
                      setResponseRateCriteria((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? { dimension, values: [] } : item,
                        ),
                      )
                    }
                  />
                  <AlignedSelect
                    multiple
                    options={criteriaValues}
                    values={row.values}
                    placeholder="- select value(s) -"
                    disabled={!segmentChosen || row.dimension === 'none'}
                    onValuesChange={(next) =>
                      setResponseRateCriteria((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, values: next } : item,
                        ),
                      )
                    }
                  />
                  {isLast ? (
                    <CircleIconButton
                      label="Add criteria"
                      icon="wm-add"
                      onClick={() =>
                        setResponseRateCriteria((current) => [...current, emptyResponseRateCriteria()])
                      }
                    />
                  ) : (
                    <CircleIconButton
                      label="Remove criteria"
                      icon="wm-remove"
                      onClick={() =>
                        setResponseRateCriteria((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )
    }

    if (step === 3) {
      return (
      <div className="space-y-5">
        {renderColumnsSet()}
        {!isDriverAnalysisType(selectedType) && (
          <div className="border-t border-gray-100 pt-5">
            <FieldRow label="Widget size">
              <div className="flex gap-2">
                {(['half', 'full'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={cn(
                      'rounded border px-4 py-2 text-sm font-medium',
                      widgetSize === size
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50',
                    )}
                    onClick={() => setWidgetSize(size)}
                  >
                    {size === 'half' ? 'Half width' : 'Full width'}
                  </button>
                ))}
              </div>
            </FieldRow>
          </div>
        )}
      </div>
      )
    }

    return null
  }

  return (
    <WuModal open={open} onOpenChange={handleModalOpenChange} size="lg" {...preventModalDismiss}>
      <WuModalHeader>
        <span className="flex items-center gap-2">
          {selectedType ? getWidgetDisplayName(selectedType) : 'Add widget'}
          <button type="button" className="text-gray-400" aria-label="Help">
            ?
          </button>
        </span>
      </WuModalHeader>
      <WuModalContent>{renderStepContent()}</WuModalContent>
      <WuModalFooter>
        <div className="flex w-full items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <WidgetStepIndicator currentStep={step} steps={flowSteps} />
            {isTextAdvancedFlow ? (
              <div className="flex flex-wrap items-center gap-2">
                <AiCreditsFooterBar balance={aiCredits} onRecharge={handleRechargeAiCredits} />
                {step === maxStep && advancedCreditsRequired > 0 ? (
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-3 py-1.5 text-xs',
                      advancedCreditsRequired > aiCredits
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-blue-100 bg-blue-50 text-blue-800',
                    )}
                  >
                    Required{' '}
                    <span className="ml-1 font-semibold tabular-nums">
                      {advancedCreditsRequired.toLocaleString('en-US')}
                    </span>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {step === 0 ? (
              <WuButton variant="secondary" onClick={() => handleModalOpenChange(false)}>
                Cancel
              </WuButton>
            ) : (
              <WuButton
                variant="secondary"
                onClick={() => setStep((current) => Math.max(current - 1, 0))}
              >
                Back
              </WuButton>
            )}
            {step < maxStep ? (
              <WuButton
                variant="primary"
                disabled={!canContinue}
                onClick={() => setStep((current) => Math.min(current + 1, maxStep))}
              >
                Next
              </WuButton>
            ) : (
              <WuButton variant="primary" disabled={!canContinue} onClick={handleCreate}>
                {isTextAdvancedFlow && selectedQuestions.length > 1
                  ? `Create ${selectedQuestions.length} widgets`
                  : isResponseRateFlow
                    ? 'Create widget'
                    : 'Create Widget'}
              </WuButton>
            )}
          </div>
        </div>
      </WuModalFooter>
    </WuModal>
  )
}
