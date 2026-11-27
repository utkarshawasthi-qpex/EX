'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  getActiveNudgesForUser,
  recordNudgeDismissed,
  recordNudgeEngaged,
  recordNudgeShown,
  resubscribeNudges,
  getNudgePreferences,
} from '@/lib/actionPlans/nudges'
import { EMPOWER_DATA_CHANGED_EVENT } from '@/lib/empowerEvents'
import { getCurrentUser } from '@/lib/userContext'
import type { PortalNudge } from '@/lib/actionPlans/nudges'
import {
  NUDGES_EVENT,
  dismissNudge,
  loadNudges,
  syncNudges,
  unreadNudgeCount,
} from '@/lib/agent/nudges'
import { openCoachNudge } from '@/lib/agent/exAgentEvents'
import type { Nudge } from '@/lib/agent/types'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { cn } from '@/lib/utils'

function ago(value?: string) {
  if (!value) return ''
  try {
    return formatDistanceToNow(parseISO(value), { addSuffix: true })
  } catch {
    return ''
  }
}

export function PortalNudgeCenter() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [empowerNudges, setEmpowerNudges] = useState<PortalNudge[]>([])
  const [coachNudges, setCoachNudges] = useState<Nudge[]>([])

  const refreshEmpower = useCallback(() => {
    const user = getCurrentUser()
    if (!user) {
      setEmpowerNudges([])
      return
    }
    const active = getActiveNudgesForUser(user)
    setEmpowerNudges(active)
    if (active.length > 0) recordNudgeShown(user.id, active[0])
  }, [])

  const refreshCoach = useCallback(() => {
    setCoachNudges(syncNudges().filter((nudge) => nudge.channels.includes('portal') && (nudge.status === 'unread' || nudge.status === 'read')))
  }, [])

  useEffect(() => {
    refreshEmpower()
    refreshCoach()
  }, [refreshEmpower, refreshCoach, pathname])

  useEffect(() => {
    window.addEventListener(EMPOWER_DATA_CHANGED_EVENT, refreshEmpower)
    window.addEventListener(NUDGES_EVENT, refreshCoach)
    return () => {
      window.removeEventListener(EMPOWER_DATA_CHANGED_EVENT, refreshEmpower)
      window.removeEventListener(NUDGES_EVENT, refreshCoach)
    }
  }, [refreshEmpower, refreshCoach])

  const user = getCurrentUser()
  if (!user) return null

  const prefs = getNudgePreferences(user.id)
  const coachInbox = coachNudges.sort((a, b) => a.priority - b.priority)
  const coachUnread = unreadNudgeCount(loadNudges())
  const count = empowerNudges.length + coachUnread

  return (
    <div className="relative">
      <button
        type="button"
        className="relative flex size-8 items-center justify-center rounded text-white hover:bg-white/10"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="wm-notifications text-lg leading-none" aria-hidden />
        {count > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-[#041f49]">
            {count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-10 z-50 max-h-[min(28rem,70vh)] w-80 overflow-y-auto rounded-md border border-gray-200 bg-white py-2 text-gray-900 shadow-lg">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Notifications</p>

          {coachInbox.length > 0 ? (
            <div className="border-t border-gray-100">
              <p className="px-3 pt-2 text-[11px] font-medium text-teal-700">Coach</p>
              {coachInbox.map((nudge) => (
                <div
                  key={nudge.id}
                  className={cn('border-t border-gray-50 px-3 py-2.5', nudge.status === 'unread' && 'bg-[#F8FAFE]')}
                >
                  <p className="text-[11px] text-gray-400">{ago(nudge.sentAt ?? nudge.generatedAt)}</p>
                  <p className="text-sm font-medium text-gray-900">{nudge.headline}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{nudge.message}</p>
                  <div className="mt-2 flex gap-3">
                    <button
                      type="button"
                      className="text-xs font-medium text-blue-600 hover:underline"
                      onClick={() => {
                        openCoachNudge(nudge.id)
                        setOpen(false)
                      }}
                    >
                      {nudge.cta}
                    </button>
                    <button
                      type="button"
                      className="text-xs text-gray-500 hover:text-gray-700"
                      onClick={() => {
                        dismissNudge(nudge.id)
                        refreshCoach()
                      }}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {prefs.unsubscribed ? (
            <div className="border-t border-gray-100 px-3 py-2 text-sm text-gray-600">
              Action-plan nudges paused.{' '}
              <button
                type="button"
                className="text-blue-600 hover:underline"
                onClick={() => {
                  resubscribeNudges(user.id)
                  refreshEmpower()
                }}
              >
                Turn back on
              </button>
            </div>
          ) : empowerNudges.length > 0 ? (
            <div className="border-t border-gray-100">
              <p className="px-3 pt-2 text-[11px] font-medium text-gray-500">Action planning</p>
              {empowerNudges.map((n) => (
                <div key={n.id} className="border-t border-gray-50 px-3 py-2">
                  <p className="text-sm text-gray-800">{n.message}</p>
                  <div className="mt-2 flex gap-3">
                    <Link
                      href={n.href}
                      className="text-xs font-medium text-blue-600 hover:underline"
                      onClick={() => {
                        recordNudgeEngaged(user.id)
                        setOpen(false)
                      }}
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      className="text-xs text-gray-500 hover:text-gray-700"
                      onClick={() => {
                        recordNudgeDismissed(user.id)
                        refreshEmpower()
                      }}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {coachInbox.length === 0 && empowerNudges.length === 0 && !prefs.unsubscribed ? (
            <p className="px-3 py-2 text-sm text-gray-500">You&apos;re caught up.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
