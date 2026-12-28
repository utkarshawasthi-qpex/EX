'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  DEFAULT_FOLDER_CAPABILITIES,
  FOLDER_CAPABILITY_DEFINITIONS,
  type FolderCapabilitiesState,
  type FolderCapabilityKey,
} from '@/data/mock-folder-admin'
import { getFolderById, type ExFolder } from '@/data/mock-folders'
import { canAssignFolderAdmins, canSetFolderCapabilities } from '@/lib/userContext'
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

const EDIT_TABS = [
  { value: 'basics', label: 'Basics' },
  { value: 'admin', label: 'Admin' },
  { value: 'capabilities', label: 'Capabilities' },
] as const

const ADMIN_OPTIONS = [
  { value: 'Hannah Lee', label: 'Hannah Lee' },
  { value: 'Priya Nair', label: 'Priya Nair' },
  { value: 'Ethan Wilson', label: 'Ethan Wilson' },
  { value: 'Nora Scott', label: 'Nora Scott' },
  { value: 'Rajesh Kumar', label: 'Rajesh Kumar' },
  { value: 'Vikram Shah', label: 'Vikram Shah' },
]

export type EditFolderDrawerProps = {
  open: boolean
  folderId: string | null
  onClose: () => void
  onSave: (folder: ExFolder) => void
  onDeleted: (folderId: string) => void
}

export function EditFolderDrawer({
  open,
  folderId,
  onClose,
  onSave,
  onDeleted,
}: EditFolderDrawerProps) {
  const { showToast } = useWuShowToast()
  const [tab, setTab] = useState('basics')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [intendedUse, setIntendedUse] = useState('')
  const [folderAdmin, setFolderAdmin] = useState(ADMIN_OPTIONS[0])
  const [employeeCount, setEmployeeCount] = useState('120')
  const [capabilities, setCapabilities] = useState<FolderCapabilitiesState | null>(null)
  const [deleteConfirmName, setDeleteConfirmName] = useState('')

  const canEditCapabilities = canSetFolderCapabilities()
  const canAssignAdmins = canAssignFolderAdmins()
  const visibleTabs = EDIT_TABS.filter((item) => {
    if (item.value === 'admin') return canAssignAdmins
    return true
  })

  const sourceFolder = useMemo(
    () => (open && folderId ? getFolderById(folderId) : undefined),
    [open, folderId],
  )

  useEffect(() => {
    if (!open || !sourceFolder) return
    setTab('basics')
    setName(sourceFolder.name)
    setDescription(sourceFolder.description)
    setIntendedUse(sourceFolder.intendedUse)
    setFolderAdmin(
      ADMIN_OPTIONS.find((o) => o.value === sourceFolder.folderAdminName) ?? ADMIN_OPTIONS[0],
    )
    setEmployeeCount(String(sourceFolder.employeeCount))
    setCapabilities({ ...sourceFolder.capabilities })
    setDeleteConfirmName('')
  }, [open, sourceFolder])

  if (!open || !folderId || !sourceFolder || !capabilities) return null

  const folder = sourceFolder
  const caps: FolderCapabilitiesState = { ...DEFAULT_FOLDER_CAPABILITIES, ...capabilities }

  function toggleCapability(key: FolderCapabilityKey, enabled: boolean) {
    setCapabilities((prev) =>
      prev ? { ...prev, [key]: enabled } : { ...DEFAULT_FOLDER_CAPABILITIES, [key]: enabled },
    )
  }

  function handleSave() {
    if (!name.trim()) {
      showToast({ variant: 'error', message: 'Folder name is required.' })
      return
    }
    const count = Number(employeeCount)
    if (!Number.isFinite(count) || count < 0) {
      showToast({ variant: 'error', message: 'Enter a valid employee count.' })
      return
    }
    const base = getFolderById(folderId!)
    if (!base) return
    onSave({
      ...base,
      name: name.trim(),
      description: description.trim(),
      intendedUse: intendedUse.trim(),
      folderAdminName: canAssignAdmins ? folderAdmin.value : base.folderAdminName,
      employeeCount: Math.max(0, Math.floor(count)),
      capabilities: canEditCapabilities ? caps : base.capabilities,
    })
    showToast({ variant: 'success', message: 'Folder updated' })
    onClose()
  }

  function handleDelete() {
    if (deleteConfirmName.trim() !== folder.name) {
      showToast({
        variant: 'error',
        message: 'Type the folder name exactly to confirm deletion.',
      })
      return
    }
    onDeleted(folder.id)
    showToast({ variant: 'success', message: 'Folder deleted' })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label="Edit folder"
      onClick={onClose}
    >
      <div
        className="flex h-full w-[520px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Edit folder</h2>
            <p className="mt-0.5 text-xs text-gray-500">{folder.name}</p>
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

        <div className="flex gap-1 border-b border-gray-200 px-6 pt-3">
          {visibleTabs.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={cn(
                'border-b-2 px-3 pb-2.5 text-sm',
                tab === item.value
                  ? 'border-[#1B87E6] font-semibold text-[#1B87E6]'
                  : 'border-transparent text-gray-600 hover:text-gray-900',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'basics' && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Folder name *"
                Input={
                  <WuInput
                    variant="outlined"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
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
                  />
                }
              />
              <WuFormGroup
                Label="Intended use"
                Input={
                  <WuTextarea
                    variant="outlined"
                    rows={2}
                    value={intendedUse}
                    onChange={(e) => setIntendedUse(e.target.value)}
                  />
                }
              />
            </div>
          )}

          {tab === 'admin' && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Folder Admin"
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
                    min={0}
                    value={employeeCount}
                    onChange={(e) => setEmployeeCount(e.target.value)}
                  />
                }
              />
            </div>
          )}

          {tab === 'capabilities' && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-gray-600">
                {canEditCapabilities
                  ? 'Folder-level permissions. These set what Projects in this folder are allowed to use.'
                  : 'Set by Account Admin. Folder Admins work inside these permissions.'}{' '}
                <Link
                  href="/lifecycle/roster?tab=admin#capabilities"
                  className="text-blue-700 hover:underline"
                >
                  {canEditCapabilities ? 'Open full admin settings' : 'View in Admin'}
                </Link>
              </p>
              <ul className="flex flex-col gap-3">
                {FOLDER_CAPABILITY_DEFINITIONS.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-start justify-between gap-4 rounded-md border border-gray-200 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#041f49]">{item.label}</p>
                      <p className="mt-0.5 text-xs text-gray-500">{item.description}</p>
                    </div>
                    <WuToggle
                      checked={capabilities[item.key]}
                      disabled={!canEditCapabilities}
                      onChange={(checked) => {
                        if (!canEditCapabilities) return
                        toggleCapability(item.key, checked)
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canAssignAdmins ? (
          <div className="mt-8 rounded-md border border-red-200 bg-red-50/80 p-4">
            <h3 className="text-sm font-semibold text-red-900">Danger zone</h3>
            <p className="mt-1 text-xs text-red-800">
              Deleting this folder removes it from the selector. Projects are not deleted in this
              prototype.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <label className="text-xs font-medium text-red-900" htmlFor="delete-folder-confirm">
                Type <span className="font-semibold">{sourceFolder.name}</span> to confirm
              </label>
              <WuInput
                id="delete-folder-confirm"
                variant="outlined"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={sourceFolder.name}
              />
              <WuButton
                variant="secondary"
                className={cn('border-red-300 text-red-800 hover:bg-red-100')}
                onClick={handleDelete}
              >
                Delete folder
              </WuButton>
            </div>
          </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4">
          <WuButton variant="secondary" onClick={onClose}>
            Cancel
          </WuButton>
          <WuButton variant="primary" onClick={handleSave}>
            Save changes
          </WuButton>
        </div>
      </div>
    </div>
  )
}