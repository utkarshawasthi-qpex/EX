'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  ADMIN_ROLE_MAPPING_ROWS,
  UNMAPPED_USER_OPTIONS,
  type MappedRoleOption,
  type UnmappedUserPolicy,
} from '@/data/mock-migration'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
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

/* -------------------------------------------------------------------------- */
/* Screen 4 — Admin role mapping                                               */
/* -------------------------------------------------------------------------- */

export type AdminMappingProps = {
  roleMappings: Record<string, MappedRoleOption>
  onChangeRoleMapping: (id: string, role: MappedRoleOption) => void
  unmappedPolicy: UnmappedUserPolicy
  onChangeUnmappedPolicy: (policy: UnmappedUserPolicy) => void
  mergedFolderName: string
}

export function MigrationAdminMappingScreen({
  roleMappings,
  onChangeRoleMapping,
  unmappedPolicy,
  onChangeUnmappedPolicy,
  mergedFolderName,
}: AdminMappingProps) {
  const folderLabel = mergedFolderName.trim() || 'Acme Inc.'

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Map admins to the new model</h1>
        <p className="mt-1 text-sm text-gray-600">
          Here&apos;s how we propose to assign roles. You can override any row.
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-5 py-3">Person</th>
                <th className="px-5 py-3">Current access</th>
                <th className="px-5 py-3">New role</th>
                <th className="px-5 py-3">Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {ADMIN_ROLE_MAPPING_ROWS.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-gray-900">{row.person}</div>
                    <div className="text-xs text-gray-500">{row.email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600">{row.currentAccess}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={roleMappings[row.id] ?? row.defaultNewRole}
                      onChange={(e) =>
                        onChangeRoleMapping(row.id, e.target.value as MappedRoleOption)
                      }
                      aria-label={`New role for ${row.person}`}
                      className="h-9 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                    >
                      <option value="Folder Admin">Folder Admin</option>
                      <option value="Project Admin">Project Admin</option>
                      <option value="Approver">Approver</option>
                      <option value="Read-only">Read-only</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-gray-700">
                    {row.scope.replace(/Acme Inc\./g, folderLabel)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-xs">
        <label className="block text-sm font-medium text-gray-800">
          What happens to unmapped users?
        </label>
        <p className="mt-0.5 text-xs text-gray-500">
          Applies to any secondary collaborators or legacy reviewers not listed above.
        </p>
        <select
          value={unmappedPolicy}
          onChange={(e) => onChangeUnmappedPolicy(e.target.value as UnmappedUserPolicy)}
          className="mt-2.5 h-9 w-72 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
        >
          {UNMAPPED_USER_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Screen 5 — Preview                                                          */
/* -------------------------------------------------------------------------- */

export type PreviewScreenProps = {
  mergedFolderName: string
  commitModalOpen: boolean
  onCommitModalOpenChange: (open: boolean) => void
  onCommitSuccess: () => void
}

export function MigrationPreviewScreen({
  mergedFolderName,
  commitModalOpen,
  onCommitModalOpenChange,
  onCommitSuccess,
}: PreviewScreenProps) {
  const folderLabel = mergedFolderName.trim() || 'Acme Inc.'
  const [confirmText, setConfirmText] = useState('')
  const [running, setRunning] = useState(false)

  function handleRunMigration() {
    if (confirmText.trim().toUpperCase() !== 'MIGRATE') return
    setRunning(true)
    window.setTimeout(() => {
      setRunning(false)
      setConfirmText('')
      onCommitModalOpenChange(false)
      onCommitSuccess()
    }, 2000)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Preview — before and after</h1>
        <p className="mt-1 text-sm text-gray-600">
          This is exactly what your account will look like after the migration. Click Commit to run
          it.
        </p>
      </div>

      {/* Side-by-side diagrams */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* BEFORE */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              BEFORE (today)
            </span>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              5 folders · 600 duplicates
            </span>
          </div>

          <div className="rounded-md border border-[#041f49]/20 bg-[#041f49] px-4 py-2.5 text-center text-sm font-semibold text-white">
            Account: {folderLabel}
          </div>

          <div className="mx-auto h-4 w-px bg-gray-300" />

          <div className="flex flex-col gap-2.5">
            {[
              { name: 'Engineering (legacy)', emp: '420 employees', surveys: '3 surveys', dup: true },
              { name: 'Sales (legacy)', emp: '180 employees', surveys: '2 surveys', dup: true },
              {
                name: 'HR Admin (legacy)',
                emp: '2,500 employees',
                surveys: '1 survey',
                dup: true,
                canonical: true,
              },
              { name: 'New folks', emp: '120 employees', surveys: '24 surveys', dup: false },
              { name: 'CA-500', emp: '145 employees', surveys: '1 survey', dup: false },
            ].map((item) => (
              <div
                key={item.name}
                className={
                  item.dup
                    ? 'rounded-md border border-amber-300 bg-amber-50/70 px-3.5 py-2.5'
                    : 'rounded-md border border-gray-200 bg-gray-50 px-3.5 py-2.5'
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-900">{item.name}</span>
                  {item.dup && (
                    <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-900">
                      {item.canonical ? 'canonical · duplicated' : 'duplicated'}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-gray-600">
                  {item.emp} · {item.surveys}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AFTER */}
        <div className="rounded-lg border border-blue-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1B87E6]">
              AFTER (post-migration)
            </span>
            <span className="rounded bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">
              3 folders · 0 duplicates
            </span>
          </div>

          <div className="rounded-md border border-[#041f49]/20 bg-[#041f49] px-4 py-2.5 text-center text-sm font-semibold text-white">
            Account: {folderLabel}
          </div>

          <div className="mx-auto h-4 w-px bg-blue-300" />

          <div className="flex flex-col gap-3">
            {/* Merged folder */}
            <div className="rounded-md border-2 border-[#1B87E6] bg-blue-50/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#041f49]">{folderLabel}</span>
                <span className="rounded bg-[#1B87E6] px-2 py-0.5 text-[10px] font-semibold text-white">
                  MERGED FOLDER · 2,500 employees
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { name: 'Engineering Pulse', meta: '3 surveys · Priya Nair' },
                  { name: 'Sales Pulse', meta: '2 surveys · Rajesh Kumar' },
                  { name: 'All-hands Engagement', meta: '1 survey · Vikram Shah' },
                ].map((proj) => (
                  <div
                    key={proj.name}
                    className="rounded border border-blue-200 bg-white px-2.5 py-2"
                  >
                    <div className="text-xs font-semibold text-[#041f49]">{proj.name}</div>
                    <div className="mt-0.5 text-[11px] text-gray-500">{proj.meta}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Unchanged folders */}
            {[
              { name: 'New folks', emp: '120 employees', note: 'Separate folder · unchanged' },
              { name: 'CA-500', emp: '145 employees', note: 'Separate folder · unchanged' },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-md border border-gray-200 bg-gray-50 px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900">{item.name}</span>
                  <span className="text-[11px] text-gray-500">{item.note}</span>
                </div>
                <div className="mt-0.5 text-xs text-gray-600">{item.emp}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Summary strip */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 px-5 py-3 text-center text-xs font-medium text-gray-700">
        3 folders merged into 1 · 600 duplicate records consolidated · 6 surveys reorganized into 3
        Projects · 4 admin assignments mapped · All data preserved
      </div>

      {/* Yellow callout */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <span aria-hidden>⚠</span>
        <span>
          This action is reversible for 30 days. After 30 days, a full restore requires support
          with CSM involvement.
        </span>
      </div>

      {/* Commit confirmation modal */}
      <WuModal
        open={commitModalOpen}
        onOpenChange={(open) => {
          if (running) return
          onCommitModalOpenChange(open)
          if (!open) setConfirmText('')
        }}
        size="sm"
      >
        <WuModalHeader>Confirm architecture migration</WuModalHeader>
        <WuModalContent>
          {running ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <div className="size-8 animate-spin rounded-full border-2 border-[#1B87E6] border-t-transparent" />
              <div className="text-sm font-semibold text-[#041f49]">Running migration...</div>
              <p className="text-xs text-gray-500">
                Consolidating folders, deduplicating records, and creating rollback snapshot.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-gray-700">
                Are you sure? This will restructure your <strong>{folderLabel}</strong> account.
                Type <strong>&apos;MIGRATE&apos;</strong> to confirm.
              </p>
              <WuInput
                variant="outlined"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type MIGRATE"
              />
            </div>
          )}
        </WuModalContent>
        {!running && (
          <WuModalFooter>
            <WuModalClose variant="secondary">Cancel</WuModalClose>
            <button
              type="button"
              disabled={confirmText.trim().toUpperCase() !== 'MIGRATE'}
              onClick={handleRunMigration}
              className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300"
            >
              Run migration
            </button>
          </WuModalFooter>
        )}
      </WuModal>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Screen 6 — Success + rollback                                               */
/* -------------------------------------------------------------------------- */

export function MigrationSuccessScreen({ mergedFolderName }: { mergedFolderName: string }) {
  const { showToast } = useWuShowToast()
  const folderLabel = mergedFolderName.trim() || 'Acme Inc.'
  const [revertOpen, setRevertOpen] = useState(false)
  const [reverting, setReverting] = useState(false)

  function handleConfirmRevert() {
    setReverting(true)
    window.setTimeout(() => {
      setReverting(false)
      setRevertOpen(false)
      showToast({
        variant: 'success',
        message: 'Revert initiated — this may take a few minutes',
      })
    }, 200)
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 py-4 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-green-100 text-green-700">
        <span className="wm-check-circle text-4xl" aria-hidden />
      </div>

      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Migration complete</h1>
        <p className="mt-1.5 text-sm text-gray-600">
          {folderLabel} is now on the new architecture. Here&apos;s what changed.
        </p>
      </div>

      {/* 4 stats tiles */}
      <div className="grid w-full grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Folders', value: '5 → 3' },
          { label: 'Duplicate records removed', value: '600' },
          { label: 'Projects created', value: '3' },
          { label: 'Admins remapped', value: '4' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-gray-200 bg-white p-4 text-left shadow-xs"
          >
            <div className="text-xs font-medium text-gray-500">{stat.label}</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#041f49]">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Rollback window timeline card */}
      <div className="w-full rounded-lg border border-gray-200 bg-white p-5 text-left shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#041f49]">Rollback window</h2>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#1B87E6]">
            29 days 23 hours remaining
          </span>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
          <div className="h-full w-[99%] rounded-full bg-[#1B87E6]" />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-gray-600">
          A full snapshot of your pre-migration state is preserved. You can revert to the
          pre-migration structure at any time during this window. After 30 days the snapshot is
          archived (restorable by support only).
        </p>
      </div>

      {/* Primary / Secondary actions */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <Link href="/lifecycle?folder=acme">
          <WuButton variant="primary">View migrated account →</WuButton>
        </Link>
        <WuButton
          variant="secondary"
          onClick={() =>
            showToast({
              variant: 'success',
              message: 'Migration report (PDF) download started',
            })
          }
        >
          Download migration report (PDF)
        </WuButton>
      </div>

      {/* Greyed-out Revert migration link */}
      <button
        type="button"
        onClick={() => setRevertOpen(true)}
        className="text-xs font-medium text-gray-400 underline underline-offset-2 hover:text-gray-600"
      >
        Revert migration
      </button>

      {/* Revert confirmation modal */}
      <WuModal open={revertOpen} onOpenChange={setRevertOpen} size="sm">
        <WuModalHeader>Revert to pre-migration state?</WuModalHeader>
        <WuModalContent>
          <p className="text-sm leading-relaxed text-gray-700">
            This will undo the consolidation and restore your 5 original folders. All data from the
            migration window will be preserved.
          </p>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <button
            type="button"
            disabled={reverting}
            onClick={handleConfirmRevert}
            className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {reverting ? 'Reverting...' : 'Revert'}
          </button>
        </WuModalFooter>
      </WuModal>
    </div>
  )
}
