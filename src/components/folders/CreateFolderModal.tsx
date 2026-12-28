'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { DEFAULT_FOLDER_CAPABILITIES } from '@/data/mock-folder-admin'
import { uniqueFolderId, loadFolders, type ExFolder } from '@/data/mock-folders'
import { getCurrentUser } from '@/lib/userContext'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuFormGroup })),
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

export type CreateFolderModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (folder: ExFolder, shareAfterCreate: boolean) => void
}

export function CreateFolderModal({ open, onOpenChange, onCreated }: CreateFolderModalProps) {
  const { showToast } = useWuShowToast()
  const [submitting, setSubmitting] = useState(false)
  const [name, setName] = useState('')

  useEffect(() => {
    if (!open) return
    setSubmitting(false)
    setName('')
  }, [open])

  function handleCreate(shareAfterCreate: boolean) {
    const trimmed = name.trim()
    if (!trimmed) {
      showToast({ variant: 'error', message: 'Folder name is required.' })
      return
    }
    setSubmitting(true)
    window.setTimeout(() => {
      const existing = loadFolders()
      const user = getCurrentUser()
      const folder: ExFolder = {
        id: uniqueFolderId(trimmed, existing),
        name: trimmed,
        description: '',
        intendedUse: 'Single company',
        folderAdminName: user.name || 'Hannah Lee',
        employeeCount: 0,
        capabilities: { ...DEFAULT_FOLDER_CAPABILITIES },
      }
      setSubmitting(false)
      onCreated(folder, shareAfterCreate)
    }, 200)
  }

  return (
    <WuModal open={open} onOpenChange={onOpenChange} size="sm">
      <WuModalHeader>Create folder</WuModalHeader>
      <WuModalContent>
        <div className="flex flex-col gap-4">
          <WuFormGroup
            Label="Folder name *"
            Input={
              <WuInput
                variant="outlined"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. EMEA Workforce"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleCreate(false)
                  }
                }}
              />
            }
          />
          <button
            type="button"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-[#1B87E6] hover:underline disabled:opacity-50"
            disabled={submitting}
            onClick={() => handleCreate(true)}
          >
            <span className="wm-share text-base" aria-hidden />
            Share folder
          </button>
        </div>
      </WuModalContent>
      <WuModalFooter>
        <WuModalClose variant="secondary">Cancel</WuModalClose>
        <WuButton variant="primary" onClick={() => handleCreate(false)} disabled={submitting}>
          {submitting ? 'Creating…' : 'Create folder'}
        </WuButton>
      </WuModalFooter>
    </WuModal>
  )
}
