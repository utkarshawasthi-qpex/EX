'use client'

import { formatDistanceToNow, parseISO } from 'date-fns'
import { useState } from 'react'
import { COACH_TOPICS, NUDGE_TRIGGER_LABELS, type CoachTopicId } from '@/data/mock/exCoach'
import type { Nudge, NudgePreferences } from '@/lib/agent/types'
import { cn } from '@/lib/utils'

const CHANNELS: Array<{ value: NudgePreferences['channel']; label: string }> = [
  { value: 'both', label: 'Portal + email' },
  { value: 'portal', label: 'Portal only' },
  { value: 'email', label: 'Email only' },
  { value: 'off', label: 'Off' },
]

function ago(value?: string) {
  if (!value) return ''
  try {
    return formatDistanceToNow(parseISO(value), { addSuffix: true })
  } catch {
    return ''
  }
}

function NudgeCard({ nudge, onOpen, onSnooze, onDismiss, onViewEmail }: { nudge: Nudge; onOpen: () => void; onSnooze: () => void; onDismiss: () => void; onViewEmail: () => void }) {
  const unread = nudge.status === 'unread'
  return (
    <div className={cn('rounded-xl border bg-white px-3.5 py-3', unread ? 'border-blue-200 bg-[#F8FAFE]' : 'border-gray-200')}>
      <div className="flex items-start gap-2.5">
        <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', unread ? 'bg-[#1A73E8]' : 'bg-gray-300')} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-gray-500">
            {NUDGE_TRIGGER_LABELS[nudge.trigger]} · {ago(nudge.sentAt ?? nudge.generatedAt)}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-gray-900">{nudge.headline}</p>
          <p className="mt-1 text-xs leading-relaxed text-gray-600">{nudge.message}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <button type="button" onClick={onOpen} className="rounded-lg bg-[#1A73E8] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#155fc0]">
              {nudge.cta}
            </button>
            <button type="button" onClick={onSnooze} className="text-xs text-gray-500 hover:text-gray-800">
              Snooze
            </button>
            <button type="button" onClick={onDismiss} className="text-xs text-gray-500 hover:text-gray-800">
              Dismiss
            </button>
            {nudge.channels.includes('email') ? (
              <button type="button" onClick={onViewEmail} className="text-xs text-gray-500 hover:text-gray-800">
                View email
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

export function CoachHome({
  nudges,
  prefs,
  onOpenNudge,
  onSnooze,
  onDismiss,
  onViewEmail,
  onPickTopic,
  onPrefsChange,
  onResetNudges,
}: {
  nudges: Nudge[]
  prefs: NudgePreferences
  onOpenNudge: (nudge: Nudge) => void
  onSnooze: (nudge: Nudge) => void
  onDismiss: (nudge: Nudge) => void
  onViewEmail: (nudge: Nudge) => void
  onPickTopic: (topicId: CoachTopicId) => void
  onPrefsChange: (prefs: NudgePreferences) => void
  onResetNudges: () => void
}) {
  const [showPrefs, setShowPrefs] = useState(false)
  const [showHeld, setShowHeld] = useState(false)
  const inbox = nudges.filter((nudge) => (nudge.status === 'unread' || nudge.status === 'read') && nudge.channels.includes('portal')).sort((a, b) => a.priority - b.priority)
  const snoozed = nudges.filter((nudge) => nudge.status === 'snoozed')
  const held = nudges.filter((nudge) => nudge.status === 'rate_limited')

  return (
    <div className="flex flex-col gap-4">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-gray-500">Nudges for you</h3>
          <button type="button" className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800" onClick={() => setShowPrefs((current) => !current)}>
            <span className="wm-settings text-sm" aria-hidden />
            Preferences
          </button>
        </div>
        {showPrefs ? (
          <div className="mb-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5">
            <p className="text-xs text-gray-600">Where should the Coach reach you? Max 3 nudges a week, never the same one within 14 days.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CHANNELS.map((channel) => (
                <button
                  key={channel.value}
                  type="button"
                  onClick={() => onPrefsChange({ ...prefs, channel: channel.value, emailUnsubscribed: channel.value === 'portal' || channel.value === 'off' ? prefs.emailUnsubscribed : false })}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs',
                    prefs.channel === channel.value ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A56B8]' : 'border-gray-200 text-gray-600 hover:border-gray-300',
                  )}
                >
                  {channel.label}
                </button>
              ))}
            </div>
            {prefs.emailUnsubscribed ? <p className="mt-2 text-xs text-amber-700">You unsubscribed from Coach emails. Pick “Portal + email” to resubscribe.</p> : null}
            <button type="button" className="mt-2 text-xs text-[#1A73E8] hover:underline" onClick={onResetNudges}>
              Re-run today&apos;s nudge check (prototype)
            </button>
          </div>
        ) : null}
        {inbox.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-200 bg-white px-3 py-4 text-center text-xs text-gray-500">
            {prefs.channel === 'off' ? 'Nudges are turned off.' : "You're all caught up. The Coach will nudge you when something in your data needs attention."}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {inbox.map((nudge) => (
              <NudgeCard
                key={nudge.id}
                nudge={nudge}
                onOpen={() => onOpenNudge(nudge)}
                onSnooze={() => onSnooze(nudge)}
                onDismiss={() => onDismiss(nudge)}
                onViewEmail={() => onViewEmail(nudge)}
              />
            ))}
          </div>
        )}
        {snoozed.length > 0 || held.length > 0 ? (
          <button type="button" className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800" onClick={() => setShowHeld((current) => !current)}>
            <span className={showHeld ? 'wm-expand-less' : 'wm-expand-more'} aria-hidden />
            {snoozed.length > 0 ? `${snoozed.length} snoozed` : ''}
            {snoozed.length > 0 && held.length > 0 ? ' · ' : ''}
            {held.length > 0 ? `${held.length} held by rate limit` : ''}
          </button>
        ) : null}
        {showHeld ? (
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {[...snoozed, ...held].map((nudge) => (
              <li key={nudge.id} className="rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs text-gray-600">
                <span className="font-medium text-gray-800">{nudge.headline}</span>
                <span className="block text-gray-500">
                  {nudge.status === 'snoozed' ? `Snoozed — back ${ago(nudge.snoozedUntil)}` : nudge.holdReason}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-gray-500">What would you like help with?</h3>
        <div className="grid grid-cols-1 gap-2">
          {COACH_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onPickTopic(topic.id)}
              className="flex items-start gap-2.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-teal-200 hover:bg-teal-50/40"
            >
              <span className={cn(topic.icon, 'mt-0.5 text-base text-teal-600')} aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-gray-900">{topic.label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">{topic.description}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
          Uses de-identified, aggregated data only. No legal, medical, or HR-compliance advice.
        </p>
      </section>
    </div>
  )
}
