'use client'

import type { SurveyStatus } from '@/types'
import { cn } from '@/lib/utils'

const STATUS_META: Record<
  SurveyStatus,
  { label: string; className: string; icon?: string }
> = {
  draft: {
    label: 'Draft',
    className: 'bg-gray-100 text-gray-700',
  },
  pending_approval: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-900 whitespace-nowrap',
    icon: 'wm-schedule',
  },
  changes_requested: {
    label: 'Changes requested',
    className: 'bg-orange-100 text-orange-900',
    icon: 'wm-chat-bubble-outline',
  },
  approved: {
    label: 'Approved',
    className: 'bg-green-100 text-green-800',
    icon: 'wm-check-circle',
  },
  scheduled: {
    label: 'Scheduled',
    className: 'bg-blue-100 text-blue-800',
    icon: 'wm-event',
  },
  active: {
    label: 'Active',
    className: 'bg-emerald-100 text-emerald-800',
  },
  paused: {
    label: 'Paused',
    className: 'bg-amber-50 text-amber-800',
  },
  closed: {
    label: 'Closed',
    className: 'bg-gray-100 text-gray-600',
    icon: 'wm-check-circle',
  },
  archived: {
    label: 'Archived',
    className: 'bg-gray-100 text-gray-500',
  },
}

export function ApprovalStatusBadge({
  status,
  className,
}: {
  status: SurveyStatus | string
  className?: string
}) {
  const meta = STATUS_META[status as SurveyStatus] ?? {
    label: String(status),
    className: 'bg-gray-100 text-gray-700',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        meta.className,
        className,
      )}
    >
      {meta.icon ? <span className={`${meta.icon} text-sm`} aria-hidden /> : null}
      {meta.label}
    </span>
  )
}
