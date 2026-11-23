'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import type { IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { EmptyState } from '@/components/ui/EmptyState'
import { AUDIT_EVENT, clearAuditLog, loadAuditLog } from '@/lib/agent/audit'
import type { AuditEntry } from '@/lib/agent/types'
import { formatDate } from '@/data/mock-utils'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuTable = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTable })),
  { ssr: false },
)

function statusClass(status: AuditEntry['status']) {
  if (status === 'success' || status === 'sent') return 'text-green-700'
  if (status === 'permission_denied' || status === 'error') return 'text-red-700'
  if (status === 'cancelled' || status === 'rate_limited') return 'text-amber-700'
  return 'text-gray-700'
}

function surfaceLabel(surface: AuditEntry['surface']) {
  if (surface === 'coach') return 'Coach'
  if (surface === 'nudge') return 'Nudge'
  return 'Agent'
}

export function AgentAuditTab() {
  const { showToast } = useWuShowToast()
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [surface, setSurface] = useState<'all' | AuditEntry['surface']>('all')

  useEffect(() => {
    function refresh() {
      setEntries(loadAuditLog())
    }
    refresh()
    window.addEventListener(AUDIT_EVENT, refresh)
    return () => window.removeEventListener(AUDIT_EVENT, refresh)
  }, [])

  const visible = useMemo(
    () => (surface === 'all' ? entries : entries.filter((entry) => entry.surface === surface)),
    [entries, surface],
  )

  const columns = useMemo<IWuTableColumnDef<AuditEntry>[]>(
    () => [
      {
        accessorKey: 'at',
        header: 'When',
        size: 140,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs tabular-nums text-gray-600">
            {formatDate(row.original.at)}
          </span>
        ),
      },
      {
        accessorKey: 'surface',
        header: 'Surface',
        size: 90,
        cell: ({ row }) => (
          <span className="text-xs font-medium text-gray-800">{surfaceLabel(row.original.surface)}</span>
        ),
      },
      {
        accessorKey: 'tool',
        header: 'Tool',
        size: 180,
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="truncate font-mono text-xs text-gray-900" title={row.original.tool}>
              {row.original.tool}
            </div>
            <div className="truncate text-[11px] text-gray-500">{row.original.category}</div>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 120,
        cell: ({ row }) => (
          <span className={cn('text-xs font-medium capitalize', statusClass(row.original.status))}>
            {row.original.status.replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        accessorKey: 'message',
        header: 'Result',
        cell: ({ row }) => (
          <div className="min-w-0 max-w-md">
            <div className="truncate text-sm text-gray-800" title={row.original.message}>
              {row.original.message}
            </div>
            <div className="mt-0.5 text-[11px] tabular-nums text-gray-400">
              {row.original.latencyMs} ms · {row.original.tokensIn}/{row.original.tokensOut} tok ·{' '}
              {row.original.userName}
            </div>
          </div>
        ),
      },
    ],
    [],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-600">
            Every Agent tool call, Coach session event, and nudge delivery is logged here. Simulated
            token counts stand in for OpenAI usage.
          </p>
          <p className="mt-1 text-xs text-gray-400">{entries.length} entries (kept locally, max 500)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'agent', 'coach', 'nudge'] as const).map((key) => (
            <WuButton
              key={key}
              size="sm"
              variant={surface === key ? 'primary' : 'outline'}
              onClick={() => setSurface(key)}
            >
              {key === 'all' ? 'All' : surfaceLabel(key)}
            </WuButton>
          ))}
          <WuButton
            size="sm"
            variant="secondary"
            onClick={() => {
              clearAuditLog()
              setEntries([])
              showToast({ variant: 'success', message: 'Audit log cleared' })
            }}
            disabled={entries.length === 0}
          >
            Clear log
          </WuButton>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No audit entries yet"
          description="Ask the EX Agent to create a dashboard, apply a filter, or open Coach. Every tool call will appear here."
        />
      ) : (
        <WuTable
          data={visible as unknown[]}
          columns={columns as unknown as IWuTableColumnDef<unknown>[]}
        />
      )}
    </div>
  )
}
