'use client'

import { format, parseISO } from 'date-fns'
import { NUDGE_EMAIL_FROM } from '@/data/mock/exCoach'
import type { Nudge } from '@/lib/agent/types'
import { getCurrentUser } from '@/lib/userContext'
import { WuButton, WuModal, WuModalClose, WuModalContent, WuModalFooter, WuModalHeader } from './wu'

export function NudgeEmailModal({
  nudge,
  onOpenChange,
  onOpenInPortal,
  onUnsubscribe,
}: {
  nudge: Nudge | null
  onOpenChange: (open: boolean) => void
  onOpenInPortal: (nudge: Nudge) => void
  onUnsubscribe: () => void
}) {
  const user = getCurrentUser()
  return (
    <WuModal open={Boolean(nudge)} onOpenChange={onOpenChange} size="md">
      <WuModalHeader>Email preview</WuModalHeader>
      <WuModalContent>
        {nudge ? (
          <div className="flex flex-col gap-3 text-sm">
            <dl className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs text-gray-600">
              <dt className="text-gray-400">From</dt>
              <dd>{NUDGE_EMAIL_FROM}</dd>
              <dt className="text-gray-400">To</dt>
              <dd>{user.name}</dd>
              <dt className="text-gray-400">Subject</dt>
              <dd className="font-medium text-gray-900">{nudge.headline}</dd>
              <dt className="text-gray-400">Sent</dt>
              <dd>{nudge.sentAt ? format(parseISO(nudge.sentAt), 'MMM d, yyyy · h:mm a') : '—'}</dd>
            </dl>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="mx-auto max-w-md rounded-md bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1A73E8]">EX Coach</p>
                <p className="mt-2 text-gray-800">Hi {user.name.split(' ')[0]},</p>
                <p className="mt-2 text-gray-700">{nudge.message}</p>
                <div className="mt-4">
                  <WuButton size="sm" onClick={() => onOpenInPortal(nudge)}>
                    Open in portal
                  </WuButton>
                </div>
                <p className="mt-5 border-t border-gray-100 pt-3 text-[11px] text-gray-400">
                  You get at most 3 Coach nudges a week.{' '}
                  <button type="button" className="underline hover:text-gray-600" onClick={onUnsubscribe}>
                    Unsubscribe from Coach emails
                  </button>
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </WuModalContent>
      <WuModalFooter>
        <WuModalClose variant="secondary">Close</WuModalClose>
      </WuModalFooter>
    </WuModal>
  )
}
