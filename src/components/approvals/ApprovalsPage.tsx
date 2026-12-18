'use client'

import dynamic from 'next/dynamic'
import { format } from 'date-fns'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { IWuTabItem, IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { ApprovalStatusBadge } from '@/components/shared/ApprovalStatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  APPROVAL_PERSONAS,
  loadApprovalQueue,
  saveApprovalQueue,
  type ApprovalItemKind,
  type ApprovalQueueItem,
} from '@/data/mock-approvals'
import type { SurveyStatus } from '@/types'
import {
  getApprovalPersonaSnapshot,
  setApprovalPersona,
  subscribeApprovalPersona,
  type ApprovalPersona,
} from '@/lib/approvalPersona'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTextarea })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuText })),
  { ssr: false },
)
const WuTab = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTab })),
  { ssr: false },
)
const WuTable = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTable })),
  { ssr: false },
)

type QueueTab = 'pending' | 'approved' | 'changes_requested' | 'all'

type PersonaOption = ApprovalPersona

const PERSONA_OPTIONS: PersonaOption[] = [...APPROVAL_PERSONAS].sort((a, b) => {
  const order = ['utkarsh', 'hannah', 'vikram'] as const
  return order.indexOf(a.id) - order.indexOf(b.id)
})

const ALL_STATUS_FILTER_OPTIONS: { value: 'all' | ApprovalQueueItem['status']; label: string }[] =
  [
    { value: 'all', label: 'All statuses' },
    { value: 'pending_approval', label: 'Pending approval' },
    { value: 'approved', label: 'Approved' },
    { value: 'changes_requested', label: 'Changes requested' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Draft' },
  ]

function todayLabel() {
  return format(new Date(), 'MMM d, yyyy')
}

function filterByPersona(items: ApprovalQueueItem[], persona: PersonaOption): ApprovalQueueItem[] {
  if (persona.id === 'utkarsh') return items
  if (persona.id === 'hannah') {
    return items.filter((row) => row.approverName === persona.name)
  }
  return items
}

function KindBadge({ kind }: { kind: ApprovalItemKind }) {
  const is360 = kind === '360'
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        is360 ? 'bg-violet-100 text-violet-900' : 'bg-blue-100 text-[#041f49]',
      )}
    >
      {is360 ? '360' : 'Survey'}
    </span>
  )
}

type ReviewDrawerProps = {
  item: ApprovalQueueItem
  onClose: () => void
  onApprove: () => void
  onRequestChanges: (reason: string) => void
  busy: boolean
}

function ApprovalReviewDrawer({ item, onClose, onApprove, onRequestChanges, busy }: ReviewDrawerProps) {
  const { showToast } = useWuShowToast()
  const [showChanges, setShowChanges] = useState(false)
  const [changeReason, setChangeReason] = useState('')
  const [confirmApprove, setConfirmApprove] = useState(false)
  const [confirmChanges, setConfirmChanges] = useState(false)

  useEffect(() => {
    setShowChanges(false)
    setChangeReason('')
    setConfirmApprove(false)
    setConfirmChanges(false)
  }, [item.id])

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label={`Review ${item.itemName}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-[600px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#041f49]">{item.itemName}</h2>
              <KindBadge kind={item.kind} />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {item.projectName} · {item.folderName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review drawer"
            className="absolute right-4 top-4 flex size-8 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <span className="wm-close text-lg" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <section>
            <WuText size="sm" as="p" className="font-semibold text-[#041f49]">
              Context from submitter
            </WuText>
            <p className="mt-2 text-sm text-gray-700">
              <span className="font-medium text-gray-900">{item.submittedBy}</span>
              <span className="text-gray-500"> · submitted {item.submittedAt}</span>
            </p>
            {item.submitterNote ? (
              <blockquote className="mt-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800">
                {item.submitterNote}
              </blockquote>
            ) : (
              <p className="mt-2 text-sm text-gray-500 italic">No note provided.</p>
            )}
          </section>

          <section className="mt-6">
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-lg border border-[#1B87E6]/30 bg-[#1B87E6]/5 px-4 py-3 text-left transition-colors hover:bg-[#1B87E6]/10"
              onClick={() =>
                showToast({
                  variant: 'info',
                  message: 'Survey preview would open in a new tab in production.',
                })
              }
            >
              <span className="text-sm font-medium text-[#041f49]">Open preview in new tab →</span>
              <span className="wm-open-in-new text-lg text-[#1B87E6]" aria-hidden />
            </button>
          </section>

          <section className="mt-8 border-t border-gray-200 pt-6">
            <WuText size="sm" as="p" className="font-semibold text-[#041f49]">
              Decision
            </WuText>

            {showChanges && (
              <label className="mt-4 block text-xs font-medium text-gray-700">
                What needs to change? <span className="text-orange-600">*</span>
                <WuTextarea
                  variant="outlined"
                  className="mt-1.5"
                  rows={4}
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="Describe the changes required before approval..."
                />
              </label>
            )}

            {confirmApprove && (
              <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-950">
                <p>
                  Approve &apos;{item.itemName}&apos;? {item.submittedBy} will be notified.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <WuButton
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    className="!bg-green-600 !border-green-600 hover:!bg-green-700"
                    onClick={onApprove}
                  >
                    {busy ? 'Saving...' : 'Confirm approve'}
                  </WuButton>
                  <WuButton
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmApprove(false)}
                  >
                    Back
                  </WuButton>
                </div>
              </div>
            )}

            {confirmChanges && (
              <div className="mt-4 rounded-md border border-orange-200 bg-orange-50 px-3 py-3 text-sm text-orange-950">
                <p>
                  Request changes on &apos;{item.itemName}&apos;? {item.submittedBy} will be
                  notified.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <WuButton
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    className="!border-orange-300 !bg-orange-100 !text-orange-900"
                    onClick={() => onRequestChanges(changeReason.trim())}
                  >
                    {busy ? 'Saving...' : 'Confirm request'}
                  </WuButton>
                  <WuButton
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmChanges(false)}
                  >
                    Back
                  </WuButton>
                </div>
              </div>
            )}

            {!confirmApprove && !confirmChanges && (
              <div className="mt-4 flex flex-wrap gap-2">
                <WuButton
                  variant="primary"
                  disabled={busy}
                  className="!bg-green-600 !border-green-600 hover:!bg-green-700"
                  onClick={() => setConfirmApprove(true)}
                >
                  Approve
                </WuButton>
                <WuButton
                  variant="secondary"
                  disabled={busy}
                  className={cn(
                    '!border-orange-300 !text-orange-900',
                    showChanges && '!bg-orange-50',
                  )}
                  onClick={() => {
                    if (!showChanges) {
                      setShowChanges(true)
                      return
                    }
                    if (!changeReason.trim()) {
                      showToast({
                        variant: 'error',
                        message: 'Describe what needs to change before sending.',
                      })
                      return
                    }
                    setConfirmChanges(true)
                  }}
                >
                  {showChanges ? 'Send change request' : 'Request changes'}
                </WuButton>
                <WuButton variant="secondary" disabled={busy} onClick={onClose}>
                  Cancel
                </WuButton>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function QueueTable({
  rows,
  columns,
  emptyTitle,
}: {
  rows: ApprovalQueueItem[]
  columns: IWuTableColumnDef<ApprovalQueueItem>[]
  emptyTitle: string
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon="wm-inbox"
        title={emptyTitle}
        description="Nothing in this view right now. Submissions will appear here when authors send items for approval."
      />
    )
  }

  return (
    <div className="w-full min-w-0 overflow-x-hidden [&_table]:w-full [&_th]:px-2 [&_td]:px-2 [&_button]:!opacity-100">
      <WuTable
        data={rows as unknown[]}
        columns={columns as unknown as IWuTableColumnDef<unknown>[]}
        variant="striped"
        tableLayout="fixed"
        className="w-full"
      />
    </div>
  )
}

export function ApprovalsPage() {
  const { showToast } = useWuShowToast()
  const [queue, setQueue] = useState<ApprovalQueueItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [tab, setTab] = useState<QueueTab>('pending')
  const personaId = useSyncExternalStore(
    subscribeApprovalPersona,
    getApprovalPersonaSnapshot,
    () => 'utkarsh',
  )
  const persona =
    PERSONA_OPTIONS.find((p) => p.id === personaId) ??
    PERSONA_OPTIONS.find((p) => p.id === 'utkarsh') ??
    PERSONA_OPTIONS[0]
  const [allStatusFilter, setAllStatusFilter] = useState(ALL_STATUS_FILTER_OPTIONS[0])
  const [reviewItem, setReviewItem] = useState<ApprovalQueueItem | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setQueue(loadApprovalQueue())
    setHydrated(true)
  }, [])

  const personaQueue = useMemo(() => filterByPersona(queue, persona), [queue, persona])

  const pendingCount = useMemo(
    () => personaQueue.filter((row) => row.status === 'pending_approval').length,
    [personaQueue],
  )

  const pendingRows = useMemo(
    () => personaQueue.filter((row) => row.status === 'pending_approval'),
    [personaQueue],
  )
  const approvedRows = useMemo(
    () => personaQueue.filter((row) => row.status === 'approved'),
    [personaQueue],
  )
  const changesRows = useMemo(
    () => personaQueue.filter((row) => row.status === 'changes_requested'),
    [personaQueue],
  )
  const allRows = useMemo(() => {
    if (allStatusFilter.value === 'all') return personaQueue
    return personaQueue.filter((row) => row.status === allStatusFilter.value)
  }, [personaQueue, allStatusFilter])

  function persist(next: ApprovalQueueItem[]) {
    setQueue(next)
    saveApprovalQueue(next)
  }

  function patchItem(id: string, patch: Partial<ApprovalQueueItem>) {
    persist(queue.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  function handleApprove(item: ApprovalQueueItem) {
    setBusy(true)
    window.setTimeout(() => {
      patchItem(item.id, {
        status: 'approved',
        approvedAt: todayLabel(),
        daysWaiting: 0,
      })
      setBusy(false)
      setReviewItem(null)
      showToast({
        variant: 'success',
        message: `Approved — ${item.submittedBy} notified`,
      })
    }, 200)
  }

  function handleRequestChanges(item: ApprovalQueueItem, reason: string) {
    setBusy(true)
    window.setTimeout(() => {
      patchItem(item.id, {
        status: 'changes_requested',
        requestedAt: todayLabel(),
        changeRequestNote: reason,
        daysWaiting: 0,
      })
      setBusy(false)
      setReviewItem(null)
      showToast({
        variant: 'success',
        message: `Changes requested — ${item.submittedBy} notified`,
      })
    }, 200)
  }

  const openReview = (item: ApprovalQueueItem) => setReviewItem(item)

  const pendingColumns: IWuTableColumnDef<ApprovalQueueItem>[] = useMemo(
    () => [
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <span className="font-medium text-[#041f49]">{row.original.itemName}</span>
        ),
      },
      {
        accessorKey: 'kind',
        header: 'Type',
        cell: ({ row }) => <KindBadge kind={row.original.kind} />,
      },
      { accessorKey: 'projectName', header: 'Project' },
      { accessorKey: 'folderName', header: 'Folder' },
      { accessorKey: 'submittedBy', header: 'Submitted by' },
      { accessorKey: 'submittedAt', header: 'Submitted' },
      {
        accessorKey: 'daysWaiting',
        header: 'Days waiting',
        cell: ({ row }) => (
          <span
            className={cn(
              row.original.daysWaiting >= 2 ? 'font-medium text-amber-800' : 'text-gray-700',
            )}
          >
            {row.original.daysWaiting}
          </span>
        ),
      },
      {
        accessorKey: 'id',
        id: 'actions',
        header: 'Actions',
        size: 110,
        minSize: 100,
        maxSize: 120,
        cellAlign: 'right',
        headerAlign: 'right',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end opacity-100">
            <WuButton
              size="sm"
              variant="primary"
              className="!opacity-100"
              onClick={() => openReview(row.original)}
            >
              Review
            </WuButton>
          </div>
        ),
      },
    ],
    [],
  )

  const approvedColumns: IWuTableColumnDef<ApprovalQueueItem>[] = useMemo(
    () => [
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <span className="font-medium text-[#041f49]">{row.original.itemName}</span>
        ),
      },
      {
        accessorKey: 'kind',
        header: 'Type',
        cell: ({ row }) => <KindBadge kind={row.original.kind} />,
      },
      { accessorKey: 'projectName', header: 'Project' },
      { accessorKey: 'submittedBy', header: 'Submitted by' },
      { accessorKey: 'approvedAt', header: 'Approved on' },
      {
        accessorKey: 'status',
        header: 'Current status',
        cell: ({ row }) => <ApprovalStatusBadge status={row.original.status as SurveyStatus} />,
      },
    ],
    [],
  )

  const changesColumns: IWuTableColumnDef<ApprovalQueueItem>[] = useMemo(
    () => [
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <span className="font-medium text-[#041f49]">{row.original.itemName}</span>
        ),
      },
      {
        accessorKey: 'kind',
        header: 'Type',
        cell: ({ row }) => <KindBadge kind={row.original.kind} />,
      },
      { accessorKey: 'projectName', header: 'Project' },
      { accessorKey: 'submittedBy', header: 'Submitted by' },
      { accessorKey: 'requestedAt', header: 'Requested on' },
      {
        accessorKey: 'status',
        header: 'Current status',
        cell: ({ row }) => <ApprovalStatusBadge status={row.original.status as SurveyStatus} />,
      },
    ],
    [],
  )

  const allColumns: IWuTableColumnDef<ApprovalQueueItem>[] = useMemo(
    () => [
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <span className="font-medium text-[#041f49]">{row.original.itemName}</span>
        ),
      },
      {
        accessorKey: 'kind',
        header: 'Type',
        cell: ({ row }) => <KindBadge kind={row.original.kind} />,
      },
      { accessorKey: 'projectName', header: 'Project' },
      { accessorKey: 'folderName', header: 'Folder' },
      { accessorKey: 'submittedBy', header: 'Submitted by' },
      { accessorKey: 'submittedAt', header: 'Submitted' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <ApprovalStatusBadge status={row.original.status as SurveyStatus} />,
      },
      {
        accessorKey: 'id',
        id: 'actions',
        header: 'Actions',
        cellAlign: 'right',
        headerAlign: 'right',
        cell: ({ row }) =>
          row.original.status === 'pending_approval' ? (
            <WuButton size="sm" variant="primary" onClick={() => openReview(row.original)}>
              Review
            </WuButton>
          ) : (
            <span className="text-xs text-gray-400">—</span>
          ),
      },
    ],
    [],
  )

  const tabs: IWuTabItem[] = useMemo(
    () => [
      {
        value: 'pending',
        Trigger: `Pending (${personaQueue.filter((r) => r.status === 'pending_approval').length})`,
        Content: (
          <QueueTable rows={pendingRows} columns={pendingColumns} emptyTitle="No pending approvals" />
        ),
      },
      {
        value: 'approved',
        Trigger: 'Approved',
        Content: (
          <QueueTable rows={approvedRows} columns={approvedColumns} emptyTitle="No approved items" />
        ),
      },
      {
        value: 'changes_requested',
        Trigger: 'Changes requested',
        Content: (
          <QueueTable
            rows={changesRows}
            columns={changesColumns}
            emptyTitle="No change requests"
          />
        ),
      },
      {
        value: 'all',
        Trigger: 'All',
        Content: (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <WuText size="sm" as="span" className="text-gray-600">
                Status
              </WuText>
              <WuSelect
                data={ALL_STATUS_FILTER_OPTIONS}
                accessorKey={{ value: 'value', label: 'label' }}
                value={allStatusFilter}
                onSelect={(v) => setAllStatusFilter(v as (typeof ALL_STATUS_FILTER_OPTIONS)[number])}
                variant="outlined"
                className="min-w-[200px]"
              />
            </div>
            <QueueTable rows={allRows} columns={allColumns} emptyTitle="No items match this filter" />
          </div>
        ),
      },
    ],
    [
      allColumns,
      allRows,
      allStatusFilter,
      approvedColumns,
      approvedRows,
      changesColumns,
      changesRows,
      pendingColumns,
      pendingRows,
      personaQueue,
    ],
  )

  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <WuText size="sm" className="text-gray-500">
          Loading approval queue…
        </WuText>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <nav className="text-xs font-medium text-gray-500" aria-label="Breadcrumb">
              <span className="text-[#1B87E6]">Employee Experience</span>
              <span className="mx-1.5 text-gray-300">/</span>
              <span className="text-[#041f49]">Approvals</span>
            </nav>
            <h1 className="mt-2 text-xl font-semibold text-[#041f49]">
              Approval queue — {pendingCount} pending
            </h1>
            <WuText size="sm" as="p" className="mt-1 text-gray-500">
              Review surveys and 360 cycles before they are sent to employees.
            </WuText>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-gray-500">View as</span>
            <WuSelect
              data={PERSONA_OPTIONS}
              accessorKey={{ value: 'id', label: 'label' }}
              value={persona}
              onSelect={(v) => {
                setApprovalPersona(v as PersonaOption)
              }}
              variant="outlined"
              className="min-w-[280px]"
            />
          </div>
        </div>
      </div>

      <div className="px-6 pt-4 pb-8">
        <WuTab items={tabs} value={tab} onValueChange={(value) => setTab(value as QueueTab)} />
      </div>

      {reviewItem ? (
        <ApprovalReviewDrawer
          item={reviewItem}
          busy={busy}
          onClose={() => !busy && setReviewItem(null)}
          onApprove={() => handleApprove(reviewItem)}
          onRequestChanges={(reason) => handleRequestChanges(reviewItem, reason)}
        />
      ) : null}
    </div>
  )
}