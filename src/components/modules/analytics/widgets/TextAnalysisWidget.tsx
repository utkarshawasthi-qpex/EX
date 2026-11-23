'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { IWuTabItem } from '@npm-questionpro/wick-ui-lib'
import {
  mockTextAnalysisComments,
  mockTextAnalysisData,
  mockTextAnalysisSource,
  type TextAnalysisComment,
  type TextAnalysisCommentSentiment,
  type TextAnalysisSentimentMix,
  type TextAnalysisTopic,
} from '@/data/mock/analyticsData'
import { WidgetCardShell } from '@/components/modules/analytics/widgets/WidgetCardShell'
import { FilteredWidgetGuard } from '@/components/modules/analytics/widgets/FilteredWidgetGuard'
import { preventModalDismiss } from '@/lib/modalProps'
import { respondentCount } from '@/lib/dashboardFilters'
import { cn } from '@/lib/utils'
import type { ActiveFilter, DashboardWidget } from '@/types'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuChip = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuChip })),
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
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuSelect })),
  { ssr: false },
)
const WuTab = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTab })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)

const UNFILTERED_MENTIONS = mockTextAnalysisData.topics.reduce(
  (sum, topic) => sum + topic.mentions,
  0,
)

const SENTIMENT_ORDER = ['negative', 'neutral', 'positive'] as const

const TONE: Record<
  TextAnalysisCommentSentiment,
  {
    label: string
    /** Bar fill — matches the Scorecard sentiment bar (red-400 / amber-400 / green-400). */
    color: string
    /** Stronger fill — matches the eNPS gauge (red-500 / yellow-500 / green-500). */
    strong: string
    text: string
    chipColor: 'danger' | 'warning' | 'success'
  }
> = {
  negative: { label: 'Negative', color: '#F87171', strong: '#EF4444', text: '#DC2626', chipColor: 'danger' },
  neutral: { label: 'Neutral', color: '#FBBF24', strong: '#EAB308', text: '#B45309', chipColor: 'warning' },
  positive: { label: 'Positive', color: '#4ADE80', strong: '#22C55E', text: '#16A34A', chipColor: 'success' },
}

type SentimentFilterValue = 'all' | TextAnalysisCommentSentiment
type ViewTab = 'sentiment' | 'map'
type SelectOption = { value: string; label: string }

const ALL_TOPICS: SelectOption = { value: 'all', label: 'All topics' }
const ALL_SUB_TOPICS: SelectOption = { value: 'all', label: 'All sub-topics' }

type ResponseDialog = {
  title: string
  comments: TextAnalysisComment[]
  filter: SentimentFilterValue
}

type AnalysisRow = {
  id: string
  name: string
  topicId: string
  subTopicId?: string
  /** Full sentiment mix, before the sentiment filter. */
  full: TextAnalysisSentimentMix
  fullMentions: number
  /** Mix after the sentiment filter. */
  sentiment: TextAnalysisSentimentMix
  mentions: number
  children: AnalysisRow[]
}

const EMPTY_MIX: TextAnalysisSentimentMix = { negative: 0, neutral: 0, positive: 0 }
const CALLOUT_MIN_RESPONSES = 10

function mixTotal(mix: TextAnalysisSentimentMix) {
  return mix.negative + mix.neutral + mix.positive
}

function addMix(left: TextAnalysisSentimentMix, right: TextAnalysisSentimentMix) {
  return {
    negative: left.negative + right.negative,
    neutral: left.neutral + right.neutral,
    positive: left.positive + right.positive,
  }
}

function scaleCount(count: number, factor: number) {
  return Math.max(0, Math.round(count * factor))
}

function scaleMix(mix: TextAnalysisSentimentMix, factor: number): TextAnalysisSentimentMix {
  return {
    negative: scaleCount(mix.negative, factor),
    neutral: scaleCount(mix.neutral, factor),
    positive: scaleCount(mix.positive, factor),
  }
}

function scaleTopic(topic: TextAnalysisTopic, factor: number): TextAnalysisTopic {
  const sentiment = scaleMix(topic.sentiment, factor)
  return {
    ...topic,
    sentiment,
    mentions: mixTotal(sentiment),
    subTopics: topic.subTopics?.map((subTopic) => {
      const subSentiment = scaleMix(subTopic.sentiment, factor)
      return { ...subTopic, sentiment: subSentiment, mentions: mixTotal(subSentiment) }
    }),
  }
}

function sliceMix(mix: TextAnalysisSentimentMix, filter: SentimentFilterValue): TextAnalysisSentimentMix {
  if (filter === 'all') return mix
  return { ...EMPTY_MIX, [filter]: mix[filter] }
}

function netScore(mix: TextAnalysisSentimentMix) {
  const total = mixTotal(mix)
  if (total === 0) return 0
  return Math.round(((mix.positive - mix.negative) / total) * 100)
}

function formatNet(net: number) {
  return net > 0 ? `+${net}` : `${net}`
}

function netTextColor(net: number) {
  if (net >= 10) return TONE.positive.text
  if (net <= -10) return TONE.negative.text
  return TONE.neutral.text
}

function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0
}

function hexToRgb(hex: string) {
  const value = parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function mixColor(from: string, to: string, t: number) {
  const a = hexToRgb(from)
  const b = hexToRgb(to)
  const rgb = a.map((channel, index) => Math.round(channel + (b[index] - channel) * t))
  return `rgb(${rgb.join(',')})`
}

/** Net sentiment bands, in the Scorecard / eNPS palette. Ordered from most negative. */
const NET_BANDS = [
  { max: -40, label: '−100 to −40', fill: TONE.negative.strong, darkText: false },
  { max: -10, label: '−39 to −10', fill: TONE.negative.color, darkText: true },
  { max: 9, label: '−9 to +9', fill: TONE.neutral.color, darkText: true },
  { max: 39, label: '+10 to +39', fill: TONE.positive.color, darkText: true },
  { max: 100, label: '+40 to +100', fill: TONE.positive.strong, darkText: true },
] as const

function netBand(net: number) {
  return NET_BANDS.find((band) => net <= band.max) ?? NET_BANDS[NET_BANDS.length - 1]
}

function commentsFor(topicId?: string, subTopicId?: string) {
  return mockTextAnalysisComments.filter((comment) => {
    if (topicId && topicId !== 'all' && comment.topicId !== topicId) return false
    if (subTopicId && subTopicId !== 'all' && comment.subTopicId !== subTopicId) return false
    return true
  })
}

function countBySentiment(comments: TextAnalysisComment[]): TextAnalysisSentimentMix {
  return comments.reduce<TextAnalysisSentimentMix>(
    (counts, comment) => {
      counts[comment.sentiment] += 1
      return counts
    },
    { ...EMPTY_MIX },
  )
}

function responseLabel(count: number) {
  return `${count.toLocaleString()} ${count === 1 ? 'response' : 'responses'}`
}

function optionByValue(options: SelectOption[], value: string) {
  return options.find((option) => option.value === value) ?? options[0]
}

function buildRow(
  base: { id: string; name: string; sentiment: TextAnalysisSentimentMix },
  topicId: string,
  filter: SentimentFilterValue,
  subTopicId?: string,
  children: AnalysisRow[] = [],
): AnalysisRow {
  const sentiment = sliceMix(base.sentiment, filter)
  return {
    id: base.id,
    name: base.name,
    topicId,
    subTopicId,
    full: base.sentiment,
    fullMentions: mixTotal(base.sentiment),
    sentiment,
    mentions: mixTotal(sentiment),
    children,
  }
}

function HighlightedText({ text, highlight }: { text: string; highlight: string }) {
  if (!highlight) return <>{text}</>
  const escaped = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === highlight.toLowerCase() ? (
          <mark key={`${part}-${index}`} className="rounded bg-yellow-100 px-0.5 text-gray-900">
            {part}
          </mark>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{children}</span>
  )
}

/* ------------------------------------------------------------------ */
/* Text analysis only — Topics breakdown                               */
/* ------------------------------------------------------------------ */

function themeBarFill(index: number, count: number) {
  const t = count <= 1 ? 0 : index / (count - 1)
  return mixColor('#0A2A6B', '#4FB3E8', t)
}

function TopicsBreakdown({
  topics,
  expandedIds,
  onToggle,
  onOpen,
}: {
  topics: TextAnalysisTopic[]
  expandedIds: string[]
  onToggle: (id: string) => void
  onOpen: (name: string, topicId: string, subTopicId?: string) => void
}) {
  if (topics.length === 0) {
    return (
      <WuText size="sm" as="p" className="py-8 text-center text-gray-500">
        No topics match this selection.
      </WuText>
    )
  }

  const totalMentions = topics.reduce((sum, topic) => sum + topic.mentions, 0)
  const maxMentions = Math.max(...topics.map((topic) => topic.mentions), 1)
  const topTopic = topics[0]
  const subTopicCount = topics.reduce((sum, topic) => sum + (topic.subTopics?.length ?? 0), 0)
  const rowCols = 'grid-cols-[28px_20px_minmax(150px,240px)_minmax(0,1fr)_72px_56px]'

  return (
    <div className="flex flex-col gap-5 pt-1">
      <div className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <SummaryTile label="Total responses" footer="Open-text answers analysed">
          <span className="text-[28px] font-semibold leading-none tabular-nums text-gray-900">
            {totalMentions.toLocaleString()}
          </span>
        </SummaryTile>
        <SummaryTile label="Topics" footer={`${subTopicCount} sub-topics`}>
          <span className="text-[28px] font-semibold leading-none tabular-nums text-gray-900">
            {topics.length}
          </span>
        </SummaryTile>
        <SummaryTile
          label="Top topic"
          onClick={() => onOpen(topTopic.name, topTopic.id)}
          footer={`${topTopic.mentions} responses · ${percent(topTopic.mentions, totalMentions)}% of all`}
        >
          <span className="block truncate text-base font-semibold text-gray-900" title={topTopic.name}>
            {topTopic.name}
          </span>
        </SummaryTile>
      </div>

      <div>
        <div className={cn('mb-1 grid items-center gap-x-3 border-b border-gray-200 px-2 pb-2', rowCols)}>
          <span />
          <span />
          <SectionLabel>Topic</SectionLabel>
          <span />
          <span className="text-right">
            <SectionLabel>Responses</SectionLabel>
          </span>
          <span className="text-right">
            <SectionLabel>Share</SectionLabel>
          </span>
        </div>

        {topics.map((topic, index) => {
          const fill = themeBarFill(index, topics.length)
          const share = percent(topic.mentions, totalMentions)
          const subTopics = topic.subTopics ?? []
          const expanded = subTopics.length > 0 && expandedIds.includes(topic.id)
          return (
            <div key={topic.id}>
              <div
                className={cn(
                  'group grid items-center gap-x-3 rounded-md px-2 py-2 transition-colors hover:bg-blue-50/60',
                  rowCols,
                )}
              >
                <span
                  className={cn(
                    'flex size-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums',
                    index < 3 ? 'text-white' : 'bg-gray-100 text-gray-500',
                  )}
                  style={index < 3 ? { background: fill } : undefined}
                >
                  {index + 1}
                </span>
                {subTopics.length > 0 ? (
                  <button
                    type="button"
                    className="flex size-5 items-center justify-center rounded text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                    onClick={() => onToggle(topic.id)}
                    aria-expanded={expanded}
                    aria-label={`${expanded ? 'Hide' : 'Show'} sub-topics for ${topic.name}`}
                  >
                    <span
                      className={cn('wm-chevron-right text-base leading-none transition-transform', expanded && 'rotate-90')}
                      aria-hidden
                    />
                  </button>
                ) : (
                  <span aria-hidden />
                )}
                <button
                  type="button"
                  className="col-span-4 grid grid-cols-subgrid items-center text-left"
                  onClick={() => onOpen(topic.name, topic.id)}
                  aria-label={`${topic.name}: ${topic.mentions} responses, ${share}% of all. View responses.`}
                >
                  <span
                    className={cn(
                      'truncate text-sm group-hover:text-blue-800',
                      index < 3 ? 'font-semibold text-gray-900' : 'text-gray-700',
                    )}
                    title={topic.name}
                  >
                    {topic.name}
                  </span>
                  <span className="relative h-3 overflow-hidden rounded-full bg-gray-100">
                    <span
                      className="absolute inset-y-0 left-0 rounded-full transition-[filter] group-hover:brightness-110"
                      style={{ width: `${Math.max((topic.mentions / maxMentions) * 100, 2)}%`, background: fill }}
                    />
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums text-gray-900">
                    {topic.mentions}
                  </span>
                  <span className="text-right text-sm tabular-nums text-gray-500">{share}%</span>
                </button>
              </div>

              {expanded
                ? subTopics.map((subTopic) => (
                    <button
                      key={subTopic.id}
                      type="button"
                      className={cn(
                        'group grid w-full items-center gap-x-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-blue-50/60',
                        rowCols,
                      )}
                      onClick={() => onOpen(subTopic.name, topic.id, subTopic.id)}
                      aria-label={`${subTopic.name}: ${subTopic.mentions} responses. View responses.`}
                    >
                      <span aria-hidden />
                      <span aria-hidden />
                      <span
                        className="truncate border-l-2 border-gray-200 pl-3 text-[13px] text-gray-600 group-hover:text-blue-800"
                        title={subTopic.name}
                      >
                        {subTopic.name}
                      </span>
                      <span className="relative h-2 overflow-hidden rounded-full bg-gray-100">
                        <span
                          className="absolute inset-y-0 left-0 rounded-full opacity-60"
                          style={{
                            width: `${Math.max((subTopic.mentions / maxMentions) * 100, 2)}%`,
                            background: fill,
                          }}
                        />
                      </span>
                      <span className="text-right text-[13px] tabular-nums text-gray-700">
                        {subTopic.mentions}
                      </span>
                      <span className="text-right text-[13px] tabular-nums text-gray-400">
                        {percent(subTopic.mentions, totalMentions)}%
                      </span>
                    </button>
                  ))
                : null}
            </div>
          )
        })}
      </div>
      <WuText size="sm" as="p" className="text-xs text-gray-400">
        Topics are ranked by responses. Share is each topic’s portion of all responses. Expand a topic
        to see its sub-topics; click any row to read its responses.
      </WuText>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sentiment analysis — summary strip                                  */
/* ------------------------------------------------------------------ */

function StackedMixBar({ mix, className }: { mix: TextAnalysisSentimentMix; className?: string }) {
  const total = mixTotal(mix)
  return (
    <div className={cn('flex h-2 w-full overflow-hidden rounded-full bg-gray-100', className)}>
      {SENTIMENT_ORDER.map((key) =>
        mix[key] > 0 ? (
          <span
            key={key}
            style={{ width: `${(mix[key] / Math.max(total, 1)) * 100}%`, background: TONE[key].color }}
            title={`${TONE[key].label}: ${mix[key]} (${percent(mix[key], total)}%)`}
          />
        ) : null,
      )}
    </div>
  )
}

function SummaryTile({
  label,
  children,
  footer,
  onClick,
}: {
  label: string
  children: React.ReactNode
  footer?: React.ReactNode
  onClick?: () => void
}) {
  const body = (
    <>
      <SectionLabel>{label}</SectionLabel>
      <div className="mt-1.5 min-w-0">{children}</div>
      {footer ? <div className="mt-2 text-xs text-gray-500">{footer}</div> : null}
    </>
  )
  if (onClick) {
    return (
      <button
        type="button"
        className="flex min-w-0 flex-col px-4 py-3 text-left transition-colors hover:bg-gray-50"
        onClick={onClick}
      >
        {body}
      </button>
    )
  }
  return <div className="flex min-w-0 flex-col px-4 py-3">{body}</div>
}

function TopicCallout({
  label,
  row,
  tone,
  onOpen,
}: {
  label: string
  row: AnalysisRow
  tone: 'positive' | 'negative'
  onOpen: (row: AnalysisRow) => void
}) {
  const net = netScore(row.full)
  return (
    <SummaryTile
      label={label}
      onClick={() => onOpen(row)}
      footer={`${row.fullMentions} responses · ${percent(row.full[tone], row.fullMentions)}% ${TONE[tone].label.toLowerCase()}`}
    >
      <div className="flex items-baseline gap-2">
        <span className="truncate text-base font-semibold text-gray-900" title={row.name}>
          {row.name}
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: netTextColor(net) }}>
          {formatNet(net)}
        </span>
      </div>
    </SummaryTile>
  )
}

function SentimentSummary({
  rows,
  filter,
  onOpenTopic,
}: {
  rows: AnalysisRow[]
  filter: SentimentFilterValue
  onOpenTopic: (row: AnalysisRow) => void
}) {
  const fullMix = rows.reduce((mix, row) => addMix(mix, row.full), { ...EMPTY_MIX })
  const total = mixTotal(fullMix)
  const visibleTotal = rows.reduce((sum, row) => sum + row.mentions, 0)

  const eligible = rows.filter((row) => row.fullMentions >= CALLOUT_MIN_RESPONSES)
  const pool = eligible.length > 0 ? eligible : rows
  const strongest = [...pool].sort((a, b) => netScore(b.full) - netScore(a.full))[0]
  const concern = [...pool].sort((a, b) => netScore(a.full) - netScore(b.full))[0]

  return (
    <div className="grid grid-cols-1 divide-y divide-gray-100 rounded-lg border border-gray-200 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
      <SummaryTile
        label={filter === 'all' ? 'Responses analysed' : `${TONE[filter].label} responses`}
        footer={
          filter === 'all'
            ? `${rows.length} topics detected`
            : `${percent(visibleTotal, total)}% of ${total.toLocaleString()} responses`
        }
      >
        <span className="text-[28px] font-semibold leading-none tabular-nums text-gray-900">
          {visibleTotal.toLocaleString()}
        </span>
      </SummaryTile>

      <OverallSentiment mix={fullMix} />

      {strongest ? (
        <TopicCallout label="Strongest topic" row={strongest} tone="positive" onOpen={onOpenTopic} />
      ) : null}
      {concern ? (
        <TopicCallout label="Biggest concern" row={concern} tone="negative" onOpen={onOpenTopic} />
      ) : null}
    </div>
  )
}

function OverallSentiment({ mix: fullMix }: { mix: TextAnalysisSentimentMix }) {
  const total = mixTotal(fullMix)

  return (
    <div className="flex min-w-0 flex-col px-4 py-3">
      <SectionLabel>Overall sentiment</SectionLabel>
      <div className="mt-2.5 flex h-2.5 w-full gap-px overflow-hidden rounded-full bg-gray-100">
        {SENTIMENT_ORDER.map((key) =>
          fullMix[key] > 0 ? (
            <span
              key={key}
              style={{ flexGrow: fullMix[key], flexBasis: 0, background: TONE[key].color }}
              title={`${TONE[key].label}: ${fullMix[key]} (${percent(fullMix[key], total)}%)`}
            />
          ) : null,
        )}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-3">
        {SENTIMENT_ORDER.map((key) => (
          <div key={key} className="flex min-w-0 items-start gap-2">
            <span className="mt-1 size-2.5 shrink-0 rounded-sm" style={{ background: TONE[key].color }} aria-hidden />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-lg font-semibold leading-none tabular-nums text-gray-900">
                  {percent(fullMix[key], total)}%
                </span>
                <span className="text-sm text-gray-500">{TONE[key].label}</span>
              </div>
              <div className="mt-1 text-xs tabular-nums text-gray-500">
                {fullMix[key].toLocaleString()} responses
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sentiment analysis — Sentiment by topic                             */
/* ------------------------------------------------------------------ */

function StackedSentimentBar({
  row,
  thin,
  onSegmentClick,
}: {
  row: AnalysisRow
  thin?: boolean
  onSegmentClick: (sentiment: TextAnalysisCommentSentiment) => void
}) {
  const percents = (() => {
    const raw = SENTIMENT_ORDER.map((key) => ({ key, value: percent(row.full[key], row.fullMentions) }))
    const drift = 100 - raw.reduce((sum, item) => sum + item.value, 0)
    if (drift !== 0 && row.fullMentions > 0) {
      const largest = [...raw].sort((a, b) => row.full[b.key] - row.full[a.key])[0]
      largest.value += drift
    }
    return Object.fromEntries(raw.map((item) => [item.key, item.value])) as Record<
      TextAnalysisCommentSentiment,
      number
    >
  })()
  const minLabel = thin ? 12 : 8

  return (
    <div className={cn('flex w-full gap-px overflow-hidden rounded', thin ? 'h-5' : 'h-7')}>
      {SENTIMENT_ORDER.map((key) =>
        row.full[key] > 0 ? (
          <button
            key={key}
            type="button"
            className="flex h-full min-w-[3px] items-center justify-center transition-[filter] hover:brightness-110"
            style={{ flexGrow: percents[key], flexBasis: 0, background: TONE[key].color }}
            title={`${TONE[key].label}: ${row.full[key]} responses (${percents[key]}%)`}
            onClick={(event) => {
              event.stopPropagation()
              onSegmentClick(key)
            }}
            aria-label={`${row.name}: ${percents[key]}% ${TONE[key].label.toLowerCase()}, ${row.full[key]} responses`}
          >
            {percents[key] >= minLabel ? (
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  thin ? 'text-[10px]' : 'text-xs',
                  'text-gray-900',
                )}
              >
                {percents[key]}%
              </span>
            ) : null}
          </button>
        ) : null,
      )}
    </div>
  )
}

function SingleSentimentBar({
  row,
  filter,
  maxCount,
  thin,
  onClick,
}: {
  row: AnalysisRow
  filter: TextAnalysisCommentSentiment
  maxCount: number
  thin?: boolean
  onClick: () => void
}) {
  const count = row.sentiment[filter]
  return (
    <div className="flex items-center gap-2">
      <div className={cn('relative min-w-0 flex-1', thin ? 'h-3' : 'h-[18px]')}>
        <button
          type="button"
          className="absolute inset-y-0 left-0 rounded-r-[3px] transition-[filter] hover:brightness-110"
          style={{ width: `${(count / Math.max(maxCount, 1)) * 100}%`, background: TONE[filter].color }}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          aria-label={`${row.name}: ${count} ${TONE[filter].label.toLowerCase()} responses`}
        />
      </div>
    </div>
  )
}

function SentimentByTopic({
  rows,
  filter,
  expandedIds,
  onToggle,
  onOpen,
}: {
  rows: AnalysisRow[]
  filter: SentimentFilterValue
  expandedIds: string[]
  onToggle: (id: string) => void
  onOpen: (row: AnalysisRow, sentiment?: SentimentFilterValue) => void
}) {
  if (rows.length === 0) {
    return (
      <WuText size="sm" as="p" className="py-10 text-center text-gray-500">
        No topics match this selection.
      </WuText>
    )
  }

  const allRows = rows.flatMap((row) => [row, ...row.children])
  const maxCount = Math.max(...allRows.map((row) => row.mentions), 1)
  const singleFilter = filter === 'all' ? null : filter

  const gridCols = 'grid grid-cols-[minmax(150px,1.1fr)_72px_minmax(220px,2.4fr)_88px] items-center gap-x-4'

  const renderRow = (row: AnalysisRow, nested: boolean) => {
    const expandable = !nested && row.children.length > 0
    const expanded = expandable && expandedIds.includes(row.id)
    const net = netScore(row.full)
    const share = singleFilter ? percent(row.sentiment[singleFilter], row.fullMentions) : 0
    return (
      <div
        key={`${row.topicId}-${row.id}`}
        className={cn(
          gridCols,
          'group border-b border-gray-100 px-3 transition-colors hover:bg-gray-50',
          nested ? 'bg-gray-50/60 py-1.5' : 'py-2.5',
        )}
      >
        <div className={cn('flex min-w-0 items-center gap-1', nested && 'pl-6')}>
          {expandable ? (
            <button
              type="button"
              className="flex size-5 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              onClick={() => onToggle(row.id)}
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${row.name}`}
            >
              <span
                className={cn('wm-chevron-right text-base leading-none transition-transform', expanded && 'rotate-90')}
                aria-hidden
              />
            </button>
          ) : (
            <span className="size-5 shrink-0" aria-hidden />
          )}
          <button
            type="button"
            className={cn(
              'min-w-0 truncate text-left hover:text-blue-700 hover:underline',
              nested ? 'text-[13px] text-gray-600' : 'text-sm font-medium text-gray-900',
            )}
            title={row.name}
            onClick={() => onOpen(row)}
          >
            {row.name}
          </button>
        </div>
        <span className="text-right text-sm tabular-nums text-gray-700">{row.mentions.toLocaleString()}</span>
        {singleFilter ? (
          <SingleSentimentBar
            row={row}
            filter={singleFilter}
            maxCount={maxCount}
            thin={nested}
            onClick={() => onOpen(row, singleFilter)}
          />
        ) : (
          <StackedSentimentBar
            row={row}
            thin={nested}
            onSegmentClick={(key) => onOpen(row, key)}
          />
        )}
        <span
          className="text-right text-sm font-semibold tabular-nums"
          style={{ color: singleFilter ? TONE[singleFilter].text : netTextColor(net) }}
        >
          {singleFilter ? `${share}%` : formatNet(net)}
        </span>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className={cn(gridCols, 'border-b border-gray-200 px-3 pb-2')}>
          <span className="pl-6">
            <SectionLabel>Topic</SectionLabel>
          </span>
          <span className="text-right">
            <SectionLabel>Responses</SectionLabel>
          </span>
          {singleFilter ? (
            <span className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <span className="size-2.5 rounded-sm" style={{ background: TONE[singleFilter].color }} aria-hidden />
              {TONE[singleFilter].label} responses
            </span>
          ) : (
            <div className="flex items-center justify-center gap-5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              {SENTIMENT_ORDER.map((key) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: TONE[key].color }} aria-hidden />
                  {TONE[key].label}
                </span>
              ))}
            </div>
          )}
          <span className="text-right">
            <SectionLabel>{singleFilter ? '% of topic' : 'Net'}</SectionLabel>
          </span>
        </div>
        {rows.map((row) => {
          const expanded = row.children.length > 0 && expandedIds.includes(row.id)
          return [renderRow(row, false), ...(expanded ? row.children.map((child) => renderRow(child, true)) : [])]
        })}
        <p className="px-3 pt-3 text-xs text-gray-400">
          {singleFilter
            ? `Bars show ${TONE[singleFilter].label.toLowerCase()} responses per topic. % of topic is the share of that topic’s responses that are ${TONE[singleFilter].label.toLowerCase()}.`
            : 'Each bar shows how a topic’s responses split across Negative, Neutral and Positive (adds up to 100%). Net = % positive − % negative: above 0 leans positive, below 0 leans negative.'}{' '}
          Click a topic or bar to read its responses.
        </p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sentiment analysis — Topic map (packed bubbles)                     */
/* ------------------------------------------------------------------ */

type PackedCircle<T> = { item: T; x: number; y: number; r: number }

/** `yWeight` > 1 favours spreading sideways (wide panels); 1 packs into a round cluster. */
function packCircles<T>(
  items: T[],
  radiusOf: (item: T) => number,
  gap = 4,
  yWeight = 1.6,
): PackedCircle<T>[] {
  const sorted = [...items].sort((a, b) => radiusOf(b) - radiusOf(a))
  const placed: PackedCircle<T>[] = []
  sorted.forEach((item) => {
    const r = radiusOf(item)
    if (placed.length === 0) {
      placed.push({ item, x: 0, y: 0, r })
      return
    }
    let best: { x: number; y: number; d: number } | null = null
    placed.forEach((anchor) => {
      for (let step = 0; step < 72; step += 1) {
        const angle = (step / 72) * Math.PI * 2
        const distance = anchor.r + r + gap
        const x = anchor.x + Math.cos(angle) * distance
        const y = anchor.y + Math.sin(angle) * distance
        const overlaps = placed.some(
          (other) => Math.hypot(other.x - x, other.y - y) < other.r + r + gap - 0.01,
        )
        if (overlaps) continue
        const d = Math.hypot(x, y * yWeight)
        if (!best || d < best.d) best = { x, y, d }
      }
    })
    const spot = best ?? { x: 0, y: 0 }
    placed.push({ item, x: spot.x, y: spot.y, r })
  })
  return placed
}

function fitLabel(name: string, width: number, fontSize: number) {
  const maxChars = Math.floor(width / (fontSize * 0.56))
  if (name.length <= maxChars) return name
  return `${name.slice(0, Math.max(maxChars - 1, 3)).trimEnd()}…`
}

type MapCircle = {
  row: AnalysisRow
  x: number
  y: number
  r: number
  children: { row: AnalysisRow; x: number; y: number; r: number }[]
}

/** Packs topics, then packs each topic's sub-topics inside it (below the topic label). */
function layoutTopicMap(rows: AnalysisRow[]): MapCircle[] {
  const maxMentions = Math.max(...rows.map((row) => row.mentions), 1)
  const packed = packCircles(rows, (row) => 36 + Math.sqrt(row.mentions / maxMentions) * 84, 8)
  return packed.map(({ item, x, y, r }) => {
    const subs = item.children.filter((child) => child.mentions > 0)
    if (subs.length === 0) return { row: item, x, y, r, children: [] }
    const inner = packCircles(subs, (sub) => Math.sqrt(sub.mentions) * 10, 2, 1)
    const minX = Math.min(...inner.map((c) => c.x - c.r))
    const maxX = Math.max(...inner.map((c) => c.x + c.r))
    const minY = Math.min(...inner.map((c) => c.y - c.r))
    const maxY = Math.max(...inner.map((c) => c.y + c.r))
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const enclosing = Math.max(...inner.map((c) => Math.hypot(c.x - cx, c.y - cy) + c.r))
    const scale = (r * 0.74) / enclosing
    return {
      row: item,
      x,
      y,
      r,
      children: inner.map((c) => ({
        row: c.item,
        x: x + (c.x - cx) * scale,
        y: y + r * 0.12 + (c.y - cy) * scale,
        r: c.r * scale,
      })),
    }
  })
}

function TopicBubbleMap({
  rows,
  onOpen,
}: {
  rows: AnalysisRow[]
  onOpen: (row: AnalysisRow) => void
}) {
  const visible = rows.filter((row) => row.mentions > 0)
  if (visible.length === 0) {
    return (
      <WuText size="sm" as="p" className="py-10 text-center text-gray-500">
        No topics match this selection.
      </WuText>
    )
  }
  const circles = layoutTopicMap(visible)
  const pad = 10
  const left = Math.min(...circles.map((c) => c.x - c.r)) - pad
  const right = Math.max(...circles.map((c) => c.x + c.r)) + pad
  const top = Math.min(...circles.map((c) => c.y - c.r)) - pad
  const bottom = Math.max(...circles.map((c) => c.y + c.r)) + pad
  // A floor on the viewBox keeps one or two topics from being blown up to fill the panel.
  const width = Math.max(right - left, 560)
  const height = Math.max(bottom - top, 360)
  const originX = (left + right) / 2 - width / 2
  const originY = (top + bottom) / 2 - height / 2

  const keyActivate = (row: AnalysisRow) => (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      onOpen(row)
    }
  }

  return (
    <svg
      viewBox={`${originX} ${originY} ${width} ${height}`}
      className="h-[460px] w-full"
      role="img"
      aria-label="Topic map"
    >
      {circles.map(({ row, x, y, r, children }) => {
        const net = netScore(row.sentiment)
        const band = netBand(net)
        const hasChildren = children.length > 0
        const topicFont = r >= 80 ? 14 : r >= 55 ? 12.5 : 11
        const labelY = hasChildren ? y - r + topicFont * 1.7 : y - topicFont * 0.2
        const chord = hasChildren
          ? 2 * Math.sqrt(Math.max(r * r - (labelY - y) ** 2, 0)) - 10
          : r * 1.7
        const labelFill = hasChildren || band.darkText ? '#111827' : '#ffffff'
        return (
          <g
            key={row.id}
            className="cursor-pointer [&:hover>circle:first-of-type]:[stroke-width:3]"
            onClick={() => onOpen(row)}
            role="button"
            tabIndex={0}
            aria-label={`${row.name}: ${row.mentions} responses, net sentiment ${formatNet(net)}`}
            onKeyDown={keyActivate(row)}
          >
            <title>{`${row.name} — ${row.mentions} responses · Net ${formatNet(net)}`}</title>
            <circle
              cx={x}
              cy={y}
              r={r}
              fill={band.fill}
              fillOpacity={hasChildren ? 0.16 : 1}
              stroke={band.fill}
              strokeWidth={hasChildren ? 2 : 1}
            />
            <text
              x={x}
              y={labelY}
              textAnchor="middle"
              fontSize={topicFont}
              fontWeight={700}
              fill={labelFill}
            >
              {fitLabel(row.name, chord, topicFont)}
            </text>
            {!hasChildren ? (
              <text
                x={x}
                y={labelY + topicFont * 1.2}
                textAnchor="middle"
                fontSize={topicFont - 1.5}
                fill={band.darkText ? '#374151' : 'rgba(255,255,255,0.9)'}
              >
                {row.mentions} · {formatNet(netScore(row.sentiment))}
              </text>
            ) : null}

            {children.map((child) => {
              const childNet = netScore(child.row.sentiment)
              const childBand = netBand(childNet)
              const childFont = child.r >= 34 ? 11.5 : child.r >= 24 ? 10.5 : 9.5
              const textFill = childBand.darkText ? '#111827' : '#ffffff'
              return (
                <g
                  key={child.row.id}
                  className="[&:hover>circle]:stroke-gray-900"
                  onClick={(event) => {
                    event.stopPropagation()
                    onOpen(child.row)
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${child.row.name}: ${child.row.mentions} responses, net sentiment ${formatNet(childNet)}`}
                  onKeyDown={keyActivate(child.row)}
                >
                  <title>{`${child.row.name} — ${child.row.mentions} responses · Net ${formatNet(childNet)}`}</title>
                  <circle
                    cx={child.x}
                    cy={child.y}
                    r={child.r}
                    fill={childBand.fill}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                  {child.r >= 15 ? (
                    <>
                      <text
                        x={child.x}
                        y={child.r >= 24 ? child.y - 1 : child.y + childFont * 0.35}
                        textAnchor="middle"
                        fontSize={childFont}
                        fontWeight={600}
                        fill={textFill}
                      >
                        {fitLabel(child.row.name, child.r * 1.85, childFont)}
                      </text>
                      {child.r >= 24 ? (
                        <text
                          x={child.x}
                          y={child.y + childFont * 1.15}
                          textAnchor="middle"
                          fontSize={childFont - 1}
                          fill={textFill}
                          fillOpacity={0.85}
                        >
                          {child.row.mentions}
                        </text>
                      ) : null}
                    </>
                  ) : null}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

function TopicMap({
  rows,
  filter,
  onOpen,
}: {
  rows: AnalysisRow[]
  filter: SentimentFilterValue
  onOpen: (row: AnalysisRow) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0 rounded-lg bg-gray-50/70">
        <TopicBubbleMap rows={rows} onOpen={onOpen} />
      </div>

      <aside className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
        <div>
          <SectionLabel>How to read this map</SectionLabel>
          <ul className="mt-2 flex flex-col gap-2 text-[13px] leading-snug text-gray-600">
            <li>
              <span className="font-medium text-gray-800">Each large circle is a topic.</span> The
              circles inside it are its sub-topics.
            </li>
            <li>
              <span className="font-medium text-gray-800">Size</span> is the number of responses. Area
              scales with volume, so twice the area means twice the responses.
            </li>
            <li>
              <span className="font-medium text-gray-800">Colour</span> is net sentiment (% positive minus
              % negative), grouped into the five bands below. A topic’s outline and tint use the topic’s
              overall score; each sub-topic is coloured by its own.
            </li>
            <li>Click a topic or sub-topic to read its responses. Position has no meaning.</li>
          </ul>
        </div>

        <div>
          <SectionLabel>Net sentiment</SectionLabel>
          <ul className="mt-2 flex flex-col gap-1.5">
            {[...NET_BANDS].reverse().map((band) => (
              <li key={band.label} className="flex items-center gap-2 text-xs tabular-nums text-gray-600">
                <span className="h-3 w-5 rounded-sm" style={{ background: band.fill }} aria-hidden />
                {band.label}
              </li>
            ))}
          </ul>
        </div>

        {filter !== 'all' ? (
          <p className="rounded-md bg-blue-50 px-3 py-2 text-xs leading-snug text-blue-900">
            Showing {TONE[filter].label.toLowerCase()} responses only, so size counts only those
            responses and every circle takes the {TONE[filter].label.toLowerCase()} colour.
          </p>
        ) : null}
      </aside>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Widget                                                              */
/* ------------------------------------------------------------------ */

export function TextAnalysisWidget({
  widget,
  activeFilters = [],
  onEdit,
  onDuplicate,
  onDelete,
}: {
  widget?: DashboardWidget
  onEdit?: () => void
  onDuplicate?: () => void
  onDelete?: () => void
  activeFilters?: ActiveFilter[]
}) {
  const showSentiment = Boolean(widget?.config?.showSentiment)
  const total = activeFilters.length > 0 ? respondentCount(activeFilters) : null
  const topics = useMemo(() => {
    const factor = total !== null && UNFILTERED_MENTIONS > 0 ? total / UNFILTERED_MENTIONS : 1
    return [...mockTextAnalysisData.topics]
      .map((topic) => (factor === 1 ? topic : scaleTopic(topic, factor)))
      .sort((left, right) => right.mentions - left.mentions)
  }, [total])

  const [view, setView] = useState<ViewTab>('sentiment')
  const [topicId, setTopicId] = useState('all')
  const [subTopicId, setSubTopicId] = useState('all')
  const [sentimentFilter, setSentimentFilter] = useState<SentimentFilterValue>('all')
  const [openIds, setOpenIds] = useState<string[] | null>(null)
  const [dialog, setDialog] = useState<ResponseDialog | null>(null)

  const topicOptions = useMemo(
    () => [ALL_TOPICS, ...topics.map((topic) => ({ value: topic.id, label: topic.name }))],
    [topics],
  )
  const selectedTopic = topics.find((topic) => topic.id === topicId)
  const subTopicOptions = useMemo(() => {
    const subs = selectedTopic?.subTopics ?? []
    return [ALL_SUB_TOPICS, ...subs.map((sub) => ({ value: sub.id, label: sub.name }))]
  }, [selectedTopic])

  const scopedTopics = useMemo(() => {
    const byTopic = topicId === 'all' ? topics : topics.filter((topic) => topic.id === topicId)
    if (subTopicId === 'all') return byTopic
    return byTopic.map((topic) => {
      const matched = (topic.subTopics ?? []).filter((sub) => sub.id === subTopicId)
      if (matched.length === 0) return topic
      const sentiment = matched.reduce((mix, sub) => addMix(mix, sub.sentiment), { ...EMPTY_MIX })
      return { ...topic, subTopics: matched, sentiment, mentions: mixTotal(sentiment) }
    })
  }, [subTopicId, topicId, topics])

  const rows = useMemo(() => {
    const built = scopedTopics.map((topic) =>
      buildRow(
        topic,
        topic.id,
        sentimentFilter,
        undefined,
        (topic.subTopics ?? [])
          .map((sub) => buildRow(sub, topic.id, sentimentFilter, sub.id))
          .filter((sub) => sub.mentions > 0),
      ),
    )
    const sortRows = (list: AnalysisRow[]) => [...list].sort((a, b) => b.mentions - a.mentions)
    return sortRows(built.filter((row) => row.mentions > 0)).map((row) => ({
      ...row,
      children: sortRows(row.children),
    }))
  }, [scopedTopics, sentimentFilter])

  const summaryRows = useMemo(
    () => scopedTopics.map((topic) => buildRow(topic, topic.id, sentimentFilter)),
    [scopedTopics, sentimentFilter],
  )

  const filterCounts = useMemo(() => {
    const mix = scopedTopics.reduce((acc, topic) => addMix(acc, topic.sentiment), { ...EMPTY_MIX })
    return { all: mixTotal(mix), ...mix }
  }, [scopedTopics])

  const defaultOpenId = showSentiment
    ? rows.find((row) => row.children.length > 0)?.id
    : topics.find((topic) => (topic.subTopics?.length ?? 0) > 0)?.id
  const expandedIds = openIds ?? (defaultOpenId ? [defaultOpenId] : [])

  function toggleTopic(id: string) {
    setOpenIds(
      expandedIds.includes(id) ? expandedIds.filter((item) => item !== id) : [...expandedIds, id],
    )
  }

  function openResponses(
    title: string,
    nextTopicId: string,
    nextSubTopicId?: string,
    filter: SentimentFilterValue = sentimentFilter,
  ) {
    setDialog({
      title,
      comments: commentsFor(nextTopicId, nextSubTopicId),
      filter: showSentiment ? filter : 'all',
    })
  }

  function openRow(row: AnalysisRow, filter: SentimentFilterValue = sentimentFilter) {
    openResponses(row.name, row.topicId, row.subTopicId, filter)
  }

  const visibleComments =
    dialog && dialog.filter !== 'all'
      ? dialog.comments.filter((comment) => comment.sentiment === dialog.filter)
      : (dialog?.comments ?? [])
  const sentimentCounts = dialog ? countBySentiment(dialog.comments) : null

  const tabs: IWuTabItem[] = [
    {
      value: 'sentiment',
      Trigger: 'Sentiment by topic',
      Content: (
        <div className="pt-4">
          <SentimentByTopic
            rows={rows}
            filter={sentimentFilter}
            expandedIds={expandedIds}
            onToggle={toggleTopic}
            onOpen={openRow}
          />
        </div>
      ),
    },
    {
      value: 'map',
      Trigger: 'Topic map',
      Content: (
        <div className="pt-4">
          <TopicMap
            rows={rows}
            filter={sentimentFilter}
            onOpen={(row) => openRow(row)}
          />
        </div>
      ),
    },
  ]

  const title =
    widget?.title && widget.title !== 'Text analysis' ? widget.title : mockTextAnalysisSource.title
  return (
    <WidgetCardShell
      title={title}
      titleClassName="text-teal-700"
      subtitle={
        <>
          {mockTextAnalysisSource.surveyName}
          <span className="mx-1.5 text-gray-300">·</span>
          {mockTextAnalysisSource.question}
        </>
      }
      onEdit={onEdit}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
    >
      <FilteredWidgetGuard activeFilters={activeFilters}>
        {showSentiment ? (
          <div className="flex min-w-0 flex-col gap-4 pt-1">
            <SentimentSummary rows={summaryRows} filter={sentimentFilter} onOpenTopic={(row) => openRow(row, 'all')} />

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <SectionLabel>Sentiment</SectionLabel>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by sentiment">
                  {(['all', ...SENTIMENT_ORDER] as const).map((key) => {
                    const active = sentimentFilter === key
                    return (
                      <WuButton
                        key={key}
                        size="sm"
                        variant={active ? 'primary' : 'outline'}
                        onClick={() => setSentimentFilter(key)}
                        aria-pressed={active}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {key !== 'all' ? (
                            <span
                              className="size-2 rounded-full ring-1 ring-white/70"
                              style={{ background: TONE[key].color }}
                              aria-hidden
                            />
                          ) : null}
                          {key === 'all' ? 'All' : TONE[key].label}
                          <span className={cn('tabular-nums', active ? 'opacity-80' : 'text-gray-500')}>
                            {filterCounts[key]}
                          </span>
                        </span>
                      </WuButton>
                    )
                  })}
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-[220px]">
                  <WuSelect
                    Label="Topic"
                    data={topicOptions}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={optionByValue(topicOptions, topicId)}
                    onSelect={(value) => {
                      const next = value as SelectOption
                      setTopicId(next.value)
                      setSubTopicId('all')
                      setOpenIds(next.value === 'all' ? null : [next.value])
                    }}
                    variant="outlined"
                  />
                </div>
                <div className="w-[200px]">
                  <WuSelect
                    Label="Sub-topic"
                    data={subTopicOptions}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={optionByValue(subTopicOptions, subTopicId)}
                    onSelect={(value) => setSubTopicId((value as SelectOption).value)}
                    variant="outlined"
                    disabled={topicId === 'all'}
                  />
                </div>
              </div>
            </div>

            <WuTab items={tabs} value={view} onValueChange={(value) => setView(value as ViewTab)} />
          </div>
        ) : (
          <TopicsBreakdown
            topics={topics}
            expandedIds={expandedIds}
            onToggle={toggleTopic}
            onOpen={(name, nextTopicId, nextSubTopicId) => openResponses(name, nextTopicId, nextSubTopicId)}
          />
        )}
      </FilteredWidgetGuard>

      <WuModal
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        size="lg"
        {...preventModalDismiss}
      >
        <WuModalHeader>{dialog?.title ?? 'Responses'}</WuModalHeader>
        <WuModalContent>
          {dialog ? (
            <div className="flex max-h-[460px] flex-col gap-3">
              {showSentiment && sentimentCounts ? (
                <div className="flex flex-col gap-2">
                  <StackedMixBar mix={sentimentCounts} />
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', ...SENTIMENT_ORDER] as const).map((key) => (
                      <WuButton
                        key={key}
                        size="sm"
                        variant={dialog.filter === key ? 'primary' : 'outline'}
                        onClick={() => setDialog({ ...dialog, filter: key })}
                      >
                        {key === 'all' ? 'All' : TONE[key].label}{' '}
                        {key === 'all' ? dialog.comments.length : sentimentCounts[key]}
                      </WuButton>
                    ))}
                  </div>
                </div>
              ) : null}
              <WuText size="sm" as="p" className="text-gray-500">
                {responseLabel(visibleComments.length)}
              </WuText>
              <div className="flex flex-col gap-2 overflow-y-auto pr-1">
                {visibleComments.length === 0 ? (
                  <WuText size="sm" as="p" className="py-8 text-center text-gray-500">
                    No responses for this selection.
                  </WuText>
                ) : (
                  visibleComments.map((comment) => (
                    <blockquote
                      key={comment.id}
                      className="rounded-lg border border-gray-100 bg-white px-4 py-3"
                      style={
                        showSentiment
                          ? { borderLeft: `3px solid ${TONE[comment.sentiment].color}` }
                          : undefined
                      }
                    >
                      {showSentiment ? (
                        <div className="mb-1.5">
                          <WuChip size="sm" variant="secondary" color={TONE[comment.sentiment].chipColor}>
                            {TONE[comment.sentiment].label}
                          </WuChip>
                        </div>
                      ) : null}
                      <p className="text-sm leading-relaxed text-gray-700">
                        &ldquo;
                        <HighlightedText text={comment.text} highlight={comment.highlight} />
                        &rdquo;
                      </p>
                    </blockquote>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </WuModalContent>
        <WuModalFooter>
          <WuButton variant="secondary" onClick={() => setDialog(null)}>
            Close
          </WuButton>
        </WuModalFooter>
      </WuModal>
    </WidgetCardShell>
  )
}
