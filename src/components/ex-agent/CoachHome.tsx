'use client'

import { useState } from 'react'
import { COACH_TOPICS, type CoachTopicId } from '@/data/mock/exCoach'
import type { NudgePreferences } from '@/lib/agent/types'
import { cn } from '@/lib/utils'

const CHANNELS: Array<{ value: NudgePreferences['channel']; label: string }> = [
  { value: 'both', label: 'Portal + email' },
  { value: 'portal', label: 'Portal only' },
  { value: 'email', label: 'Email only' },
  { value: 'off', label: 'Off' },
]

/** Short catalog labels — keep one long field (description) only. */
const TOPIC_BLURBS: Record<CoachTopicId, string> = {
  feedback: 'Give clear, useful feedback',
  difficult_news: 'Share hard news carefully',
  team_meeting: 'Plan a meeting that lands',
  receiving_feedback: 'Respond to survey results',
  wellbeing: 'Act on stress or burnout signals',
  alignment: 'Get everyone on the same page',
  review_360: 'Make sense of 360 feedback',
  survey_data: 'Turn results into next steps',
}

export function CoachHome({
  prefs,
  onPickTopic,
  onPrefsChange,
}: {
  prefs: NudgePreferences
  onPickTopic: (topicId: CoachTopicId) => void
  onPrefsChange: (prefs: NudgePreferences) => void
}) {
  const [showPrefs, setShowPrefs] = useState(false)
  const [expandedId, setExpandedId] = useState<CoachTopicId | null>(null)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-gray-900">How can I help?</p>
          <p className="mt-0.5 text-sm text-gray-500">Pick a topic to start a coaching chat.</p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-md px-1.5 py-1 text-xs text-gray-400 hover:bg-gray-50 hover:text-gray-700"
          onClick={() => setShowPrefs((current) => !current)}
          aria-label="Nudge preferences"
        >
          <span className="wm-settings text-base" aria-hidden />
        </button>
      </div>

      {showPrefs ? (
        <div className="rounded-xl border border-gray-200 bg-gray-50/80 px-3 py-2.5">
          <p className="text-xs text-gray-600">Nudges appear in the header bell. Where else should we reach you?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHANNELS.map((channel) => (
              <button
                key={channel.value}
                type="button"
                onClick={() =>
                  onPrefsChange({
                    ...prefs,
                    channel: channel.value,
                    emailUnsubscribed:
                      channel.value === 'portal' || channel.value === 'off' ? prefs.emailUnsubscribed : false,
                  })
                }
                className={cn(
                  'rounded-full border px-2.5 py-1 text-xs',
                  prefs.channel === channel.value
                    ? 'border-teal-500 bg-teal-50 text-teal-800'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300',
                )}
              >
                {channel.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        {COACH_TOPICS.map((topic) => {
          const expanded = expandedId === topic.id
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => {
                if (expanded) onPickTopic(topic.id)
                else setExpandedId(topic.id)
              }}
              onDoubleClick={() => onPickTopic(topic.id)}
              className={cn(
                'flex flex-col items-start rounded-xl border bg-white px-3 py-3 text-left transition-colors',
                expanded ? 'col-span-2 border-teal-300 bg-teal-50/40' : 'border-gray-200 hover:border-teal-200 hover:bg-teal-50/30',
              )}
            >
              <span className={cn(topic.icon, 'text-lg text-teal-600')} aria-hidden />
              <span className="mt-2 text-sm font-semibold text-gray-900">{topic.label}</span>
              <span className="mt-0.5 text-[11px] leading-snug text-gray-500">{TOPIC_BLURBS[topic.id]}</span>
              {expanded ? (
                <span className="mt-2 text-xs leading-relaxed text-gray-600">
                  {topic.description}. Click again to start.
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <p className="text-[11px] leading-relaxed text-gray-400">
        Aggregated data only · no legal, medical, or HR-compliance advice
      </p>
    </div>
  )
}
