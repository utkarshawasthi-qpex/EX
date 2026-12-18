'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { ApprovalStatusBadge } from '@/components/shared/ApprovalStatusBadge'
import {
  loadApprovalQueue,
  saveApprovalQueue,
  type ApprovalQueueItem,
} from '@/data/mock-approvals'
import type { ApprovalMeta, SurveyStatus } from '@/types'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuModal = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuModal })),
  { ssr: false },
)
const WuModalHeader = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuModalHeader })),
  { ssr: false },
)
const WuModalContent = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuModalContent })),
  { ssr: false },
)
const WuModalFooter = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuModalFooter })),
  { ssr: false },
)
const WuModalClose = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuModalClose })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTextarea })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)

export type ApprovalStatusPanelProps = {
  itemId: string
  itemName: string
  itemKind: 'survey' | '360'
  status: SurveyStatus
  approval?: ApprovalMeta
  requireApproval: boolean
  onStatusChange: (next: SurveyStatus, approval?: ApprovalMeta) => void
}

function upsertQueueItem(item: ApprovalQueueItem) {
  const queue = loadApprovalQueue()
  const next = [item, ...queue.filter((row) => row.itemId !== item.itemId)]
  saveApprovalQueue(next)
}

function patchQueueStatus(itemId: string, status: ApprovalQueueItem['status'], extra?: Partial<ApprovalQueueItem>) {
  const queue = loadApprovalQueue()
  saveApprovalQueue(
    queue.map((row) => (row.itemId === itemId ? { ...row, status, ...extra } : row)),
  )
}

export function ApprovalStatusPanel({
  itemId,
  itemName,
  itemKind,
  status,
  approval,
  requireApproval,
  onStatusChange,
}: ApprovalStatusPanelProps) {
  const { showToast } = useWuShowToast()
  const [submitOpen, setSubmitOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [note, setNote] = useState('')
  const [scheduleDate, setScheduleDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [localStatus, setLocalStatus] = useState(status)
  const [localApproval, setLocalApproval] = useState(approval)

  useEffect(() => {
    setLocalStatus(status)
    setLocalApproval(approval)
  }, [status, approval])

  useEffect(() => {
    function openSubmit() {
      if (requireApproval && localStatus === 'draft') setSubmitOpen(true)
    }
    window.addEventListener('ex-open-submit-approval', openSubmit)
    return () => window.removeEventListener('ex-open-submit-approval', openSubmit)
  }, [requireApproval, localStatus])

  const label = itemKind === '360' ? '360 cycle' : 'survey'
  const approver = localApproval?.approverName ?? 'Hannah Lee'

  function run(action: () => void) {
    setBusy(true)
    window.setTimeout(() => {
      action()
      setBusy(false)
    }, 200)
  }

  function handleSubmit() {
    run(() => {
      const nextApproval: ApprovalMeta = {
        ...(localApproval ?? {
          requireApproval: true,
          approverName: approver,
          itemKind,
        }),
        requireApproval: true,
        submittedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        submitterName: 'You',
        submitterNote: note.trim() || undefined,
      }
      setLocalStatus('pending_approval')
      setLocalApproval(nextApproval)
      onStatusChange('pending_approval', nextApproval)
      upsertQueueItem({
        id: `appr_${Date.now()}`,
        itemId,
        itemName,
        kind: itemKind,
        projectId: nextApproval.projectId ?? 'proj_engineering_pulse',
        projectName: nextApproval.projectName ?? 'Engineering Pulse',
        folderId: nextApproval.folderId ?? 'new-folks',
        folderName: nextApproval.folderName ?? 'New folks',
        submittedBy: nextApproval.submitterName ?? 'You',
        submittedAt: 'just now',
        daysWaiting: 0,
        status: 'pending_approval',
        submitterNote: nextApproval.submitterNote,
        detailHref:
          itemKind === '360'
            ? `/360/surveys/${itemId}/edit`
            : `/lifecycle/surveys/${itemId}/edit`,
        approverName: approver,
      })
      setSubmitOpen(false)
      setNote('')
      showToast({ variant: 'success', message: `Submitted to ${approver} for approval` })
    })
  }

  function handleWithdraw() {
    run(() => {
      setLocalStatus('draft')
      onStatusChange('draft', localApproval)
      patchQueueStatus(itemId, 'draft' as ApprovalQueueItem['status'])
      setWithdrawOpen(false)
      showToast({ variant: 'success', message: 'Submission withdrawn — back to Draft' })
    })
  }

  function handleResubmit() {
    run(() => {
      const nextApproval: ApprovalMeta = {
        ...(localApproval as ApprovalMeta),
        submittedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      }
      setLocalStatus('pending_approval')
      setLocalApproval(nextApproval)
      onStatusChange('pending_approval', nextApproval)
      patchQueueStatus(itemId, 'pending_approval', { submittedAt: 'just now', daysWaiting: 0 })
      showToast({ variant: 'success', message: `Resubmitted to ${approver} for approval` })
    })
  }

  function handleSchedule() {
    if (!scheduleDate) {
      showToast({ variant: 'error', message: 'Pick a send date.' })
      return
    }
    run(() => {
      setLocalStatus('scheduled')
      onStatusChange('scheduled', localApproval)
      setScheduleOpen(false)
      showToast({ variant: 'success', message: `Scheduled for ${scheduleDate}` })
    })
  }

  if (!requireApproval && localStatus === 'draft') {
    return (
      <aside className="w-[280px] shrink-0 rounded-lg border border-gray-200 bg-white p-4 shadow-xs">
        <h3 className="text-sm font-semibold text-[#041f49]">Approval status</h3>
        <p className="mt-2 text-xs text-gray-500">
          This Project does not require approval. You can schedule or activate when ready.
        </p>
        <div className="mt-3">
          <ApprovalStatusBadge status={localStatus} />
        </div>
      </aside>
    )
  }

  return (
    <aside
      className={cn(
        'w-[280px] shrink-0 rounded-lg border bg-white p-4 shadow-xs',
        localStatus === 'draft' && requireApproval
          ? 'border-amber-300 ring-1 ring-amber-100'
          : 'border-gray-200',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#041f49]">
          {localStatus === 'draft' && requireApproval ? (
            <span className="wm-warning text-base text-amber-600" aria-hidden />
          ) : null}
          Approval status
        </h3>
        <ApprovalStatusBadge status={localStatus} />
      </div>

      {localStatus === 'draft' && requireApproval && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium text-gray-900">Not yet submitted</p>
            <p className="mt-1 text-xs text-gray-500">
              This Project requires approval before send. Submit when ready.
            </p>
          </div>
          <WuButton variant="primary" size="sm" onClick={() => setSubmitOpen(true)}>
            Submit for approval
          </WuButton>
        </div>
      )}

      {localStatus === 'pending_approval' && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium text-gray-900">Awaiting approval</p>
            <p className="mt-1 text-xs text-gray-500">
              Submitted to {approver} on {localApproval?.submittedAt ?? 'recently'}. Typical
              response: 24–48 hours.
            </p>
          </div>
          <WuButton variant="secondary" size="sm" onClick={() => setWithdrawOpen(true)}>
            Withdraw submission
          </WuButton>
        </div>
      )}

      {localStatus === 'changes_requested' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-md border border-orange-200 bg-orange-50/70 p-3">
            <p className="text-sm font-medium text-orange-950">Changes requested</p>
            <p className="mt-1 text-xs text-orange-900/80">
              {approver} requested changes on {localApproval?.decidedAt ?? 'recently'}
            </p>
            {localApproval?.changeRequestNote && (
              <blockquote className="mt-2 border-l-2 border-orange-300 pl-2 text-xs italic text-orange-950">
                {localApproval.changeRequestNote}
              </blockquote>
            )}
          </div>
          <WuButton variant="primary" size="sm" disabled={busy} onClick={handleResubmit}>
            Resubmit for approval
          </WuButton>
        </div>
      )}

      {localStatus === 'approved' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-md border border-green-200 bg-green-50/70 p-3">
            <p className="text-sm font-medium text-green-900">Approved</p>
            <p className="mt-1 text-xs text-green-800">
              Approved by {approver} on {localApproval?.decidedAt ?? 'recently'}. Ready to send.
            </p>
          </div>
          <WuButton variant="primary" size="sm" onClick={() => setScheduleOpen(true)}>
            Schedule send
          </WuButton>
        </div>
      )}

      {localStatus === 'scheduled' && (
        <p className="text-xs text-gray-600">
          This {label} is scheduled. It will move to Active on the send date.
        </p>
      )}

      {(localStatus === 'active' || localStatus === 'closed') && (
        <p className="text-xs text-gray-600">
          No approval action needed while the {label} is {localStatus}.
        </p>
      )}

      {/* Submit modal */}
      <WuModal open={submitOpen} onOpenChange={setSubmitOpen} size="sm">
        <WuModalHeader>
          <div className="pr-6">
            <div className="text-lg font-semibold leading-tight text-[#041f49]">
              Submit for approval
            </div>
            <div className="mt-1 text-sm font-normal text-gray-500">{itemName}</div>
          </div>
        </WuModalHeader>
        <WuModalContent>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5 rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#1B87E6] text-xs font-semibold text-white">
                HL
              </span>
              <div>
                <div className="text-sm font-medium text-gray-900">{approver}</div>
                <div className="text-xs text-gray-500">Approver · set by Folder Admin</div>
              </div>
            </div>
            <label className="text-xs font-medium text-gray-700">
              Context for the approver (optional)
              <WuTextarea
                variant="outlined"
                className="mt-1"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Context for the approver..."
              />
            </label>
          </div>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton variant="primary" disabled={busy} onClick={handleSubmit}>
            {busy ? 'Submitting...' : 'Submit'}
          </WuButton>
        </WuModalFooter>
      </WuModal>

      {/* Withdraw */}
      <WuModal open={withdrawOpen} onOpenChange={setWithdrawOpen} size="sm">
        <WuModalHeader>Withdraw submission?</WuModalHeader>
        <WuModalContent>
          <p className="text-sm text-gray-700">
            This returns the {label} to Draft. You can submit again when ready.
          </p>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton variant="primary" disabled={busy} onClick={handleWithdraw}>
            {busy ? 'Withdrawing...' : 'Withdraw'}
          </WuButton>
        </WuModalFooter>
      </WuModal>

      {/* Schedule */}
      <WuModal open={scheduleOpen} onOpenChange={setScheduleOpen} size="sm">
        <WuModalHeader>Schedule send</WuModalHeader>
        <WuModalContent>
          <label className="text-xs font-medium text-gray-700">
            Send date
            <WuInput
              type="date"
              variant="outlined"
              className="mt-1"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
          </label>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton variant="primary" disabled={busy} onClick={handleSchedule}>
            {busy ? 'Scheduling...' : 'Schedule'}
          </WuButton>
        </WuModalFooter>
      </WuModal>
    </aside>
  )
}

export function ApprovalStatusPanelShell({
  children,
  panel,
}: {
  children: React.ReactNode
  panel: React.ReactNode
}) {
  return (
    <div className={cn('flex min-h-0 flex-1 gap-4 overflow-hidden px-4 py-4')}>
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">{children}</div>
      {panel}
    </div>
  )
}
