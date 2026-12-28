'use client'

import { formatRelativeDate } from '@/data/mock-utils'
import type { SavedChatSession } from '@/lib/agent/sessionHistory'
import type { NudgePreferences } from '@/lib/agent/types'
import { cn } from '@/lib/utils'

const CHANNELS: Array<{ value: NudgePreferences['channel']; label: string }> = [
  { value: 'both', label: 'Portal + email' },
  { value: 'portal', label: 'Portal only' },
  { value: 'email', label: 'Email only' },
  { value: 'off', label: 'Off' },
]

export function AgentHistory({
  sessions,
  prefs,
  disabled,
  onOpen,
  onDelete,
  onBack,
  onPrefsChange,
}: {
  sessions: SavedChatSession[]
  prefs: NudgePreferences
  disabled: boolean
  onOpen: (session: SavedChatSession) => void
  onDelete: (id: string) => void
  onBack: () => void
  onPrefsChange: (prefs: NudgePreferences) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#1B3380]">Your chats</h3>
        <button type="button" className="text-sm text-[#1B87E6] hover:underline" onClick={onBack}>
          Back
        </button>
      </div>
      {sessions.length === 0 ? (
        <p className="rounded bg-[#F5F8FF] px-3 py-6 text-center text-sm text-[#545E6B]">
          No saved chats yet. When you start a new chat, the last one is saved here.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-start gap-1 rounded bg-[#F5F8FF] pr-1.5">
              <button
                type="button"
                disabled={disabled}
                className="min-w-0 flex-1 rounded px-3 py-2 text-left"
                onClick={() => onOpen(session)}
              >
                <span className="block truncate text-sm font-medium text-gray-900">{session.title}</span>
                <span className="mt-0.5 block text-xs text-[#8A94A6]">
                  {session.surface === 'coach' ? 'Coaching · ' : ''}
                  {formatRelativeDate(session.savedAt)}
                </span>
              </button>
              <button
                type="button"
                className="mt-2 rounded p-1 text-[#8A94A6] hover:bg-white hover:text-red-600"
                aria-label={`Delete ${session.title}`}
                onClick={() => onDelete(session.id)}
              >
                <span className="wm-delete text-base leading-none" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-gray-200 pt-3">
        <p className="text-sm text-gray-900">Coaching nudges</p>
        <p className="mt-0.5 text-xs text-[#545E6B]">Choose where you hear about changes in your team’s results.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CHANNELS.map((channel) => (
            <button
              key={channel.value}
              type="button"
              aria-pressed={prefs.channel === channel.value}
              onClick={() =>
                onPrefsChange({
                  ...prefs,
                  channel: channel.value,
                  emailUnsubscribed: channel.value === 'portal' || channel.value === 'off' ? prefs.emailUnsubscribed : false,
                })
              }
              className={cn(
                'rounded-full border px-2.5 py-1 text-xs',
                prefs.channel === channel.value ? 'border-[#1B87E6] bg-[#F5F8FF] text-[#0D66BF]' : 'border-gray-200 text-[#545E6B] hover:border-gray-300',
              )}
            >
              {channel.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
