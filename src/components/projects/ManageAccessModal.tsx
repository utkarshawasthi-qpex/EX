'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  FOLDER_CAPABILITY_DEFINITIONS,
  loadFolderAdmins,
  loadFolderCapabilities,
  loadProjectAdmins,
  saveFolderAdmins,
  saveProjectAdmins,
  type AdminUserEntry,
  type FolderCapabilitiesState,
} from '@/data/mock-folder-admin'
import { MOCK_PROJECTS } from '@/data/mock-projects'
import { loadFolders } from '@/data/mock-folders'
import { canAssignFolderAdmins, canSetFolderCapabilities } from '@/lib/userContext'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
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

const PROJECT_OPTIONS = MOCK_PROJECTS.filter((p) => p.folderId === 'new-folks').map((p) => ({
  value: p.id,
  label: p.name.length > 44 ? `${p.name.slice(0, 44)}…` : p.name,
}))

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export type ManageAccessModalProps = {
  open: boolean
  folderName: string
  onOpenChange: (open: boolean) => void
}

export function ManageAccessModal({
  open,
  folderName,
  onOpenChange,
}: ManageAccessModalProps) {
  const { showToast } = useWuShowToast()
  const canInviteFolderAdmins = canAssignFolderAdmins()
  const canEditCapabilities = canSetFolderCapabilities()
  const [folderAdmins, setFolderAdmins] = useState<AdminUserEntry[]>([])
  const [projectAdmins, setProjectAdmins] = useState<AdminUserEntry[]>([])
  const [capabilities, setCapabilities] = useState<FolderCapabilitiesState | null>(null)

  const [openSections, setOpenSections] = useState({
    folderAdmins: true,
    projectAdmins: true,
    capabilities: true,
  })

  // Inline invite form: Folder Admin
  const [showFolderForm, setShowFolderForm] = useState(false)
  const [faEmail, setFaEmail] = useState('')
  const [faName, setFaName] = useState('')
  const [faNote, setFaNote] = useState('')
  const [faSubmitting, setFaSubmitting] = useState(false)

  // Inline assign form: Project Admin
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [paEmail, setPaEmail] = useState('')
  const [paName, setPaName] = useState('')
  const [paProject, setPaProject] = useState(PROJECT_OPTIONS[0])
  const [paNote, setPaNote] = useState('')
  const [paSubmitting, setPaSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    const folder =
      loadFolders().find((item) => item.name === folderName) ??
      loadFolders().find((item) => item.id === 'new-folks')
    setFolderAdmins(loadFolderAdmins())
    setProjectAdmins(loadProjectAdmins())
    setCapabilities(folder?.capabilities ?? loadFolderCapabilities())
    setShowFolderForm(false)
    setShowProjectForm(false)
  }, [open, folderName])

  const groupedProjectAdmins = useMemo(() => {
    const groups = new Map<string, AdminUserEntry[]>()
    projectAdmins.forEach((entry) => {
      const key = entry.projectName ?? 'Unassigned'
      const list = groups.get(key) ?? []
      list.push(entry)
      groups.set(key, list)
    })
    return Array.from(groups.entries())
  }, [projectAdmins])

  const enabledCapabilities = useMemo(() => {
    if (!capabilities) return []
    return FOLDER_CAPABILITY_DEFINITIONS.filter((def) => capabilities[def.key])
  }, [capabilities])

  function toggleSection(key: keyof typeof openSections) {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }))
  }

  function handleRemoveFolderAdmin(id: string, name: string) {
    const next = folderAdmins.filter((item) => item.id !== id)
    setFolderAdmins(next)
    saveFolderAdmins(next)
    showToast({ variant: 'success', message: `Removed ${name} from Folder Admins` })
  }

  function handleRemoveProjectAdmin(id: string, name: string) {
    const next = projectAdmins.filter((item) => item.id !== id)
    setProjectAdmins(next)
    saveProjectAdmins(next)
    showToast({ variant: 'success', message: `Removed ${name} from Project Admins` })
  }

  function handleInviteFolderAdmin() {
    const email = faEmail.trim()
    const name = faName.trim()
    if (!email || !email.includes('@')) {
      showToast({ variant: 'error', message: 'Enter a valid email address.' })
      return
    }
    if (!name) {
      showToast({ variant: 'error', message: 'Enter a full name.' })
      return
    }
    setFaSubmitting(true)
    window.setTimeout(() => {
      const entry: AdminUserEntry = {
        id: `adm_fld_${Date.now()}`,
        name,
        email,
        role: 'Folder Admin',
        folderId: 'new-folks',
      }
      const next = [...folderAdmins, entry]
      setFolderAdmins(next)
      saveFolderAdmins(next)
      setFaSubmitting(false)
      setFaEmail('')
      setFaName('')
      setFaNote('')
      setShowFolderForm(false)
      showToast({ variant: 'success', message: `Invitation sent to ${name}` })
    }, 200)
  }

  function handleAssignProjectAdmin() {
    const email = paEmail.trim()
    const name = paName.trim()
    if (!email || !email.includes('@')) {
      showToast({ variant: 'error', message: 'Enter a valid email address.' })
      return
    }
    if (!name) {
      showToast({ variant: 'error', message: 'Enter a full name.' })
      return
    }
    setPaSubmitting(true)
    window.setTimeout(() => {
      const entry: AdminUserEntry = {
        id: `adm_prj_${Date.now()}`,
        name,
        email,
        role: 'Project Admin',
        folderId: 'new-folks',
        projectId: paProject.value,
        projectName: paProject.label,
      }
      const next = [...projectAdmins, entry]
      setProjectAdmins(next)
      saveProjectAdmins(next)
      setPaSubmitting(false)
      setPaEmail('')
      setPaName('')
      setPaNote('')
      setShowProjectForm(false)
      showToast({ variant: 'success', message: `Assigned ${name} to ${paProject.label}` })
    }, 200)
  }

  return (
    <WuModal open={open} onOpenChange={onOpenChange} size="md" maxHeight="90vh">
      <WuModalHeader>
        <div>
          <div className="text-base font-semibold text-[#041f49]">
            Manage access — {folderName === 'All folders' ? 'New folks' : folderName}
          </div>
          <p className="mt-1 text-xs font-normal text-gray-500">
            {canInviteFolderAdmins
              ? 'Account Admin assigns Folder Admins. Folder Admins assign Project Admins.'
              : 'Assign Project Admins for this folder. Folder Admins are assigned by Account Admin.'}
          </p>
        </div>
      </WuModalHeader>

      <WuModalContent>
        <div className="flex max-h-[calc(90vh-11rem)] w-full min-w-[540px] max-w-[600px] flex-col gap-3 overflow-y-auto pr-1">
          {/* 1. Folder Admins */}
          <div className="rounded-md border border-gray-200 bg-white">
            <button
              type="button"
              onClick={() => toggleSection('folderAdmins')}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span className="text-sm font-semibold text-[#041f49]">
                Folder Admins ({folderAdmins.length})
              </span>
              <span className="text-xs text-gray-500">
                {openSections.folderAdmins ? '▾' : '▸'}
              </span>
            </button>

            {openSections.folderAdmins && (
              <div className="border-t border-gray-100 px-4 pb-4 pt-3">
                <ul className="flex flex-col gap-2">
                  {folderAdmins.map((admin) => (
                    <li
                      key={admin.id}
                      className="flex items-center justify-between gap-3 rounded border border-gray-100 bg-gray-50/50 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#1B87E6] text-xs font-semibold text-white">
                          {initials(admin.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-gray-900">
                            {admin.name}
                          </div>
                          <div className="truncate text-xs text-gray-500">{admin.email}</div>
                        </div>
                      </div>
                      {canInviteFolderAdmins ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveFolderAdmin(admin.id, admin.name)}
                          className="shrink-0 text-xs font-medium text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>

                {canInviteFolderAdmins && !showFolderForm ? (
                  <div className="mt-3">
                    <WuButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowFolderForm(true)}
                    >
                      + Invite Folder Admin
                    </WuButton>
                  </div>
                ) : canInviteFolderAdmins && showFolderForm ? (
                  <div className="mt-3 flex flex-col gap-2.5 rounded-md border border-blue-100 bg-blue-50/30 p-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                          Email
                        </label>
                        <WuInput
                          variant="outlined"
                          type="email"
                          value={faEmail}
                          onChange={(e) => setFaEmail(e.target.value)}
                          placeholder="name@company.com"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Name</label>
                        <WuInput
                          variant="outlined"
                          value={faName}
                          onChange={(e) => setFaName(e.target.value)}
                          placeholder="Full name"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">
                        Optional note
                      </label>
                      <WuInput
                        variant="outlined"
                        value={faNote}
                        onChange={(e) => setFaNote(e.target.value)}
                        placeholder="Add a note for the invitee"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <WuButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowFolderForm(false)}
                      >
                        Cancel
                      </WuButton>
                      <WuButton
                        size="sm"
                        variant="primary"
                        disabled={faSubmitting}
                        onClick={handleInviteFolderAdmin}
                      >
                        {faSubmitting ? 'Sending...' : 'Send invite'}
                      </WuButton>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* 2. Project Admins */}
          <div className="rounded-md border border-gray-200 bg-white">
            <button
              type="button"
              onClick={() => toggleSection('projectAdmins')}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span className="text-sm font-semibold text-[#041f49]">
                Project Admins ({projectAdmins.length})
              </span>
              <span className="text-xs text-gray-500">
                {openSections.projectAdmins ? '▾' : '▸'}
              </span>
            </button>

            {openSections.projectAdmins && (
              <div className="border-t border-gray-100 px-4 pb-4 pt-3">
                <div className="flex flex-col gap-3">
                  {groupedProjectAdmins.map(([projectName, members]) => (
                    <div key={projectName}>
                      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                        {projectName}
                      </div>
                      <ul className="flex flex-col gap-1.5">
                        {members.map((admin) => (
                          <li
                            key={admin.id}
                            className="flex items-center justify-between gap-3 rounded border border-gray-100 bg-gray-50/50 px-3 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-xs font-semibold text-white">
                                {initials(admin.name)}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-gray-900">
                                  {admin.name}
                                </div>
                                <div className="truncate text-xs text-gray-500">{admin.email}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveProjectAdmin(admin.id, admin.name)}
                              className="shrink-0 text-xs font-medium text-red-600 hover:underline"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {!showProjectForm ? (
                  <div className="mt-3">
                    <WuButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowProjectForm(true)}
                    >
                      + Assign Project Admin
                    </WuButton>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-2.5 rounded-md border border-blue-100 bg-blue-50/30 p-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">
                        Project
                      </label>
                      <WuSelect
                        data={PROJECT_OPTIONS}
                        accessorKey={{ value: 'value', label: 'label' }}
                        value={paProject}
                        onSelect={(val) => {
                          const picked = Array.isArray(val) ? val[0] : val
                          if (picked) setPaProject(picked as (typeof PROJECT_OPTIONS)[number])
                        }}
                        variant="outlined"
                        className="min-w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                          Email
                        </label>
                        <WuInput
                          variant="outlined"
                          type="email"
                          value={paEmail}
                          onChange={(e) => setPaEmail(e.target.value)}
                          placeholder="name@company.com"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Name</label>
                        <WuInput
                          variant="outlined"
                          value={paName}
                          onChange={(e) => setPaName(e.target.value)}
                          placeholder="Full name"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">
                        Optional note
                      </label>
                      <WuInput
                        variant="outlined"
                        value={paNote}
                        onChange={(e) => setPaNote(e.target.value)}
                        placeholder="Add a note for the assignee"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <WuButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowProjectForm(false)}
                      >
                        Cancel
                      </WuButton>
                      <WuButton
                        size="sm"
                        variant="primary"
                        disabled={paSubmitting}
                        onClick={handleAssignProjectAdmin}
                      >
                        {paSubmitting ? 'Assigning...' : 'Send invite'}
                      </WuButton>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Capability summary */}
          <div className="rounded-md border border-gray-200 bg-white">
            <button
              type="button"
              onClick={() => toggleSection('capabilities')}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span className="text-sm font-semibold text-[#041f49]">Capability summary</span>
              <span className="text-xs text-gray-500">
                {openSections.capabilities ? '▾' : '▸'}
              </span>
            </button>

            {openSections.capabilities && (
              <div className="border-t border-gray-100 px-4 pb-4 pt-3">
                <p className="mb-2.5 text-xs text-gray-500">
                  {canEditCapabilities
                    ? `Folder-level permissions set by Account Admin (${enabledCapabilities.length} of ${FOLDER_CAPABILITY_DEFINITIONS.length} enabled):`
                    : `Set by Account Admin. You work inside these permissions (${enabledCapabilities.length} of ${FOLDER_CAPABILITY_DEFINITIONS.length} enabled):`}
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {FOLDER_CAPABILITY_DEFINITIONS.map((cap) => {
                    const isOn = capabilities ? capabilities[cap.key] : cap.defaultEnabled
                    return (
                      <div
                        key={cap.key}
                        className="flex items-center gap-2 text-xs text-gray-700"
                      >
                        <span
                          className={
                            isOn
                              ? 'flex size-4 shrink-0 items-center justify-center rounded-full bg-green-100 text-[10px] font-bold text-green-700'
                              : 'flex size-4 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[10px] font-bold text-gray-400'
                          }
                          aria-label={isOn ? 'Enabled' : 'Disabled'}
                        >
                          {isOn ? '✓' : '✗'}
                        </span>
                        <span className={isOn ? 'font-medium text-gray-900' : 'text-gray-500'}>
                          {cap.label}
                        </span>
                        {cap.badge && (
                          <span className="rounded bg-gray-100 px-1 py-0.5 text-[9px] font-semibold uppercase text-gray-500">
                            {cap.badge}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="mt-3 pt-1">
                  <Link
                    href="/lifecycle/roster?tab=admin#capabilities"
                    onClick={() => onOpenChange(false)}
                    className="text-xs font-medium text-[#1B87E6] hover:underline"
                  >
                    {canEditCapabilities ? 'Manage capabilities →' : 'View capabilities →'}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </WuModalContent>

      <WuModalFooter>
        <WuModalClose variant="secondary">Done</WuModalClose>
      </WuModalFooter>
    </WuModal>
  )
}
