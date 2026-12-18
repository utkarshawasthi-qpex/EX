'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  DEFAULT_FOLDER_CAPABILITIES,
  FOLDER_CAPABILITY_DEFINITIONS,
  type FolderCapabilitiesState,
  type FolderCapabilityKey,
} from '@/data/mock-folder-admin'
import {
  uniqueFolderId,
  loadFolders,
  type ExFolder,
} from '@/data/mock-folders'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTextarea })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
  { ssr: false },
)
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuToggle })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuFormGroup })),
  { ssr: false },
)

const WIZARD_STEPS = [
  { num: 1, label: 'Basics' },
  { num: 2, label: 'Admin & directory' },
  { num: 3, label: 'Capabilities' },
  { num: 4, label: 'Review & Create' },
] as const

const ADMIN_OPTIONS = [
  { value: 'Hannah Lee', label: 'Hannah Lee' },
  { value: 'Priya Nair', label: 'Priya Nair' },
  { value: 'Ethan Wilson', label: 'Ethan Wilson' },
  { value: 'Nora Scott', label: 'Nora Scott' },
  { value: 'Rajesh Kumar', label: 'Rajesh Kumar' },
  { value: 'Vikram Shah', label: 'Vikram Shah' },
]

const INTENDED_USE_OPTIONS = [
  { value: 'Single company', label: 'Single company' },
  { value: 'Client folder (for consultancies)', label: 'Client folder (for consultancies)' },
  { value: 'Brand/subsidiary', label: 'Brand/subsidiary' },
  { value: 'Other', label: 'Other' },
]

export type CreateFolderDrawerProps = {
  open: boolean
  onClose: () => void
  onCreated: (folder: ExFolder) => void
}

export function CreateFolderDrawer({ open, onClose, onCreated }: CreateFolderDrawerProps) {
  const { showToast } = useWuShowToast()
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [submitting, setSubmitting] = useState(false)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [intendedUse, setIntendedUse] = useState(INTENDED_USE_OPTIONS[0])
  const [intendedUseNotes, setIntendedUseNotes] = useState('')
  const [folderAdmin, setFolderAdmin] = useState(ADMIN_OPTIONS[0])
  const [employeeCount, setEmployeeCount] = useState('120')
  const [capabilities, setCapabilities] = useState<FolderCapabilitiesState>(() => ({
    ...DEFAULT_FOLDER_CAPABILITIES,
  }))

  useEffect(() => {
    if (!open) return
    setStep(1)
    setSubmitting(false)
    setName('')
    setDescription('')
    setIntendedUse(INTENDED_USE_OPTIONS[0])
    setIntendedUseNotes('')
    setFolderAdmin(ADMIN_OPTIONS[0])
    setEmployeeCount('120')
    setCapabilities({ ...DEFAULT_FOLDER_CAPABILITIES })
  }, [open])

  const enabledCapabilityLabels = useMemo(
    () =>
      FOLDER_CAPABILITY_DEFINITIONS.filter((item) => capabilities[item.key])
        .map((item) => item.label),
    [capabilities],
  )

  if (!open) return null

  function toggleCapability(key: FolderCapabilityKey, enabled: boolean) {
    setCapabilities((prev) => ({ ...prev, [key]: enabled }))
  }

  function handleNext() {
    if (step === 1) {
      if (!name.trim()) {
        showToast({ variant: 'error', message: 'Folder name is required.' })
        return
      }
      setStep(2)
      return
    }
    if (step === 2) {
      const count = Number(employeeCount)
      if (!Number.isFinite(count) || count < 1) {
        showToast({ variant: 'error', message: 'Enter a valid employee count.' })
        return
      }
      setStep(3)
      return
    }
    if (step === 3) {
      setStep(4)
    }
  }

  function handleBack() {
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4)
  }

  function handleCreate() {
    setSubmitting(true)
    window.setTimeout(() => {
      const existing = loadFolders()
      const folder: ExFolder = {
        id: uniqueFolderId(name.trim(), existing),
        name: name.trim(),
        description: description.trim(),
        intendedUse: intendedUseNotes.trim()
          ? `${intendedUse.value} — ${intendedUseNotes.trim()}`
          : intendedUse.value,
        folderAdminName: folderAdmin.value,
        employeeCount: Math.max(1, Math.floor(Number(employeeCount) || 1)),
        capabilities: { ...capabilities },
      }
      setSubmitting(false)
      onCreated(folder)
    }, 200)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label="Create folder wizard"
      onClick={onClose}
    >
      <div
        className="flex h-full w-[520px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Create folder</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Add a workforce directory for projects and surveys.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="absolute right-4 top-4 flex size-8 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <span className="wm-close text-lg" aria-hidden />
          </button>
        </div>

        <div className="border-b border-gray-200 bg-gray-50/70 px-6 py-3">
          <ol className="flex items-center justify-between gap-2">
            {WIZARD_STEPS.map((item, idx) => {
              const isCurrent = item.num === step
              const isCompleted = item.num < step
              return (
                <li key={item.num} className="flex flex-1 items-center gap-1.5">
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                      isCurrent
                        ? 'bg-[#1B87E6] text-white'
                        : isCompleted
                          ? 'bg-[#041f49] text-white'
                          : 'border border-gray-300 bg-white text-gray-500',
                    )}
                  >
                    {isCompleted ? '✓' : item.num}
                  </span>
                  <span
                    className={cn(
                      'truncate text-[11px]',
                      isCurrent
                        ? 'font-semibold text-[#041f49]'
                        : isCompleted
                          ? 'font-medium text-gray-700'
                          : 'text-gray-500',
                    )}
                  >
                    {item.label}
                  </span>
                  {idx < WIZARD_STEPS.length - 1 && (
                    <span className="mx-1 h-px flex-1 bg-gray-200" aria-hidden />
                  )}
                </li>
              )
            })}
          </ol>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Folder name *"
                Input={
                  <WuInput
                    variant="outlined"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. EMEA Workforce"
                  />
                }
              />
              <WuFormGroup
                Label="Description"
                Input={
                  <WuTextarea
                    variant="outlined"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What this folder contains"
                  />
                }
              />
              <WuFormGroup
                Label="Intended use"
                Hint="How admins should use this directory."
                Input={
                  <WuSelect
                    data={INTENDED_USE_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={intendedUse}
                    onSelect={(v) => {
                      const picked = (Array.isArray(v) ? v[0] : v) as typeof intendedUse
                      if (picked) setIntendedUse(picked)
                    }}
                    variant="outlined"
                  />
                }
              />
              <WuFormGroup
                Label="Notes (optional)"
                Input={
                  <WuTextarea
                    variant="outlined"
                    rows={2}
                    value={intendedUseNotes}
                    onChange={(e) => setIntendedUseNotes(e.target.value)}
                    placeholder="Any extra context for folder admins"
                  />
                }
              />
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Folder Admin"
                Hint="Primary admin responsible for roster and access."
                Input={
                  <WuSelect
                    data={ADMIN_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={folderAdmin}
                    onSelect={(v) => {
                      const picked = (Array.isArray(v) ? v[0] : v) as typeof folderAdmin
                      if (picked) setFolderAdmin(picked)
                    }}
                    variant="outlined"
                  />
                }
              />
              <WuFormGroup
                Label="Employee count"
                Input={
                  <WuInput
                    variant="outlined"
                    type="number"
                    min={1}
                    value={employeeCount}
                    onChange={(e) => setEmployeeCount(e.target.value)}
                  />
                }
              />
            </div>
          )}

          {step === 3 && (
            <ul className="flex flex-col gap-4">
              {FOLDER_CAPABILITY_DEFINITIONS.map((item) => (
                <li
                  key={item.key}
                  className="flex items-start justify-between gap-4 rounded-md border border-gray-200 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#041f49]">
                      {item.label}
                      {item.badge ? (
                        <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-gray-600">
                          {item.badge}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">{item.description}</p>
                  </div>
                  <WuToggle
                    checked={capabilities[item.key]}
                    onChange={(checked) => toggleCapability(item.key, checked)}
                  />
                </li>
              ))}
            </ul>
          )}

          {step === 4 && (
            <dl className="flex flex-col gap-3 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase text-gray-500">Name</dt>
                <dd className="text-[#041f49]">{name.trim()}</dd>
              </div>
              {description.trim() ? (
                <div>
                  <dt className="text-xs font-medium uppercase text-gray-500">Description</dt>
                  <dd className="text-gray-700">{description.trim()}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs font-medium uppercase text-gray-500">Intended use</dt>
                <dd className="text-gray-700">
                  {intendedUseNotes.trim()
                    ? `${intendedUse.value} — ${intendedUseNotes.trim()}`
                    : intendedUse.value}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-gray-500">Folder Admin</dt>
                <dd className="text-gray-700">{folderAdmin.label}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-gray-500">Employees</dt>
                <dd className="text-gray-700">{employeeCount}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-gray-500">Capabilities</dt>
                <dd className="text-gray-700">
                  {enabledCapabilityLabels.length > 0
                    ? enabledCapabilityLabels.join(', ')
                    : 'None enabled'}
                </dd>
              </div>
            </dl>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4">
          <WuButton variant="secondary" onClick={step === 1 ? onClose : handleBack}>
            {step === 1 ? 'Cancel' : 'Back'}
          </WuButton>
          {step < 4 ? (
            <WuButton variant="primary" onClick={handleNext}>
              Next
            </WuButton>
          ) : (
            <WuButton variant="primary" onClick={handleCreate} disabled={submitting}>
              {submitting ? 'Creating…' : 'Create folder'}
            </WuButton>
          )}
        </div>
      </div>
    </div>
  )
}