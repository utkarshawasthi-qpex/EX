'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { format } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  DEFAULT_FOLDER_CAPABILITIES,
  defaultFolderTemplateDraft,
  FOLDER_CAPABILITY_DEFINITIONS,
  loadAdminTemplates,
  loadFolderAdmins,
  loadFolderCapabilities,
  loadProjectAdmins,
  loadTemplateDetails,
  saveAdminTemplates,
  saveFolderAdmins,
  saveFolderCapabilities,
  saveProjectAdmins,
  saveTemplateDetails,
  SEEDED_ACCOUNT_ADMINS,
  SEEDED_AUDIT_LOG,
  type AdminUserEntry,
  type FolderCapabilitiesState,
  type FolderCapabilityKey,
  type FolderTemplateAdminRow,
  type FolderTemplateDraft,
} from '@/data/mock-folder-admin'
import { getFolderApprovalStats } from '@/data/mock-approvals'
import {
  loadFolderEmailTemplates,
  saveFolderEmailTemplates,
  type FolderEmailTemplateRow,
} from '@/data/mock-email-templates'
import { MOCK_PROJECTS } from '@/data/mock-projects'
import { STUDY_FOLDERS } from '@/data/mock-studies'
import { FolderTemplateDrawer } from '@/components/templates/FolderTemplateDrawer'
import {
  defaultEmailTemplateDraft,
  EmailTemplateDrawer,
  type EmailTemplateDraft,
} from '@/components/templates/EmailTemplateDrawer'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { getFolderById, updateFolder } from '@/data/mock-folders'
import { getSelectedFolderId } from '@/lib/folderContext'
import {
  canAssignFolderAdmins,
  canSetFolderCapabilities,
  getCurrentUser,
  isAccountAdmin,
} from '@/lib/userContext'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuToggle })),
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
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuFormGroup })),
  { ssr: false },
)

type InviteModalRole = 'Folder Admin' | 'Project Admin'

const ROLE_OPTIONS: { value: InviteModalRole; label: string }[] = [
  { value: 'Folder Admin', label: 'Folder Admin' },
  { value: 'Project Admin', label: 'Project Admin' },
]

const FOLDER_OPTIONS = STUDY_FOLDERS.filter((f) => f.value !== 'all-folders')

function resolveAdminFolderId(): string {
  const selected = getSelectedFolderId()
  if (selected && selected !== 'all-folders') return selected
  const user = getCurrentUser()
  if (user.folderId) return user.folderId
  return 'new-folks'
}

function projectOptionsForFolder(folderId: string) {
  return MOCK_PROJECTS.filter((p) => p.folderId === folderId).map((p) => ({
    value: p.id,
    label: p.name.length > 48 ? `${p.name.slice(0, 48)}…` : p.name,
    fullName: p.name,
  }))
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'User'
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function FolderAdminTab() {
  const { showToast } = useWuShowToast()
  const [approvalStats, setApprovalStats] = useState(() => getFolderApprovalStats())
  const [folderId, setFolderId] = useState('new-folks')
  const [folderLabel, setFolderLabel] = useState('New folks')
  const canEditCapabilities = canSetFolderCapabilities()
  const canInviteFolderAdmins = canAssignFolderAdmins()
  const accountAdmin = isAccountAdmin()
  const projectOptions = useMemo(() => projectOptionsForFolder(folderId), [folderId])
  const inviteRoleOptions = canInviteFolderAdmins
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((role) => role.value === 'Project Admin')

  useEffect(() => {
    setApprovalStats(getFolderApprovalStats())
  }, [])

  // Section A: Capabilities
  const [capabilities, setCapabilities] = useState<FolderCapabilitiesState>(() => ({
    ...DEFAULT_FOLDER_CAPABILITIES,
  }))

  // Section B: Users & Roles
  const [folderAdmins, setFolderAdmins] = useState<AdminUserEntry[]>(() => loadFolderAdmins())
  const [projectAdmins, setProjectAdmins] = useState<AdminUserEntry[]>(() => loadProjectAdmins())
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteRole, setInviteRole] = useState<InviteModalRole>('Project Admin')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteFolder, setInviteFolder] = useState(FOLDER_OPTIONS[0])
  const [inviteProject, setInviteProject] = useState(() => projectOptionsForFolder('new-folks')[0])
  const [inviteNote, setInviteNote] = useState('')
  const [inviteSubmitting, setInviteSubmitting] = useState(false)

  // Section C: Survey templates
  const [templates, setTemplates] = useState<FolderTemplateAdminRow[]>(() => loadAdminTemplates())
  const [templateDetails, setTemplateDetails] = useState<Record<string, FolderTemplateDraft>>(() =>
    loadTemplateDetails(),
  )
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false)
  const [templateDrawerMode, setTemplateDrawerMode] = useState<'create' | 'edit'>('create')
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)

  // Email templates
  const [emailTemplates, setEmailTemplates] = useState<FolderEmailTemplateRow[]>(() =>
    loadFolderEmailTemplates(),
  )
  const [emailDrawerOpen, setEmailDrawerOpen] = useState(false)
  const [emailDrawerMode, setEmailDrawerMode] = useState<'create' | 'edit'>('create')
  const [editingEmailTemplateId, setEditingEmailTemplateId] = useState<string | null>(null)
  const [deleteSurveyTemplate, setDeleteSurveyTemplate] = useState<FolderTemplateAdminRow | null>(
    null,
  )
  const [deleteEmailTemplate, setDeleteEmailTemplate] = useState<FolderEmailTemplateRow | null>(
    null,
  )

  useEffect(() => {
    const nextFolderId = resolveAdminFolderId()
    const folder = getFolderById(nextFolderId)
    const nextProjects = projectOptionsForFolder(nextFolderId)
    setFolderId(nextFolderId)
    setFolderLabel(folder?.name ?? 'This folder')
    setCapabilities({
      ...DEFAULT_FOLDER_CAPABILITIES,
      ...(folder?.capabilities ?? loadFolderCapabilities()),
    })
    setFolderAdmins(loadFolderAdmins())
    setProjectAdmins(loadProjectAdmins())
    setTemplates(loadAdminTemplates())
    setTemplateDetails(loadTemplateDetails())
    setEmailTemplates(loadFolderEmailTemplates())
    setInviteFolder(
      FOLDER_OPTIONS.find((option) => option.value === nextFolderId) ?? FOLDER_OPTIONS[0],
    )
    if (nextProjects[0]) setInviteProject(nextProjects[0])
  }, [])

  function handleToggleCapability(key: FolderCapabilityKey, enabled: boolean, label: string) {
    if (!canEditCapabilities) return
    const next = { ...capabilities, [key]: enabled }
    setCapabilities(next)
    updateFolder(folderId, { capabilities: next })
    saveFolderCapabilities(next)
    showToast({
      variant: 'success',
      message: `${label} ${enabled ? 'enabled' : 'disabled'} for this folder`,
    })
  }

  function openInviteModal(role: InviteModalRole) {
    if (role === 'Folder Admin' && !canInviteFolderAdmins) return
    setInviteRole(role)
    setInviteEmail('')
    setInviteFolder(
      FOLDER_OPTIONS.find((option) => option.value === folderId) ?? FOLDER_OPTIONS[0],
    )
    setInviteProject(projectOptions[0] ?? inviteProject)
    setInviteNote('')
    setInviteOpen(true)
  }

  function handleInviteSubmit() {
    const email = inviteEmail.trim()
    if (!email || !email.includes('@')) {
      showToast({ variant: 'error', message: 'Enter a valid email address.' })
      return
    }
    if (inviteRole === 'Folder Admin' && !canInviteFolderAdmins) {
      showToast({ variant: 'error', message: 'Only Account Admins can invite Folder Admins.' })
      return
    }
    if (inviteRole === 'Project Admin' && !inviteProject) {
      showToast({ variant: 'error', message: 'Create a Project in this folder before assigning a Project Admin.' })
      return
    }
    setInviteSubmitting(true)
    window.setTimeout(() => {
      const displayName = nameFromEmail(email)
      if (inviteRole === 'Folder Admin') {
        const entry: AdminUserEntry = {
          id: `adm_fld_${Date.now()}`,
          name: displayName,
          email,
          role: 'Folder Admin',
          folderId: inviteFolder.value,
        }
        const next = [...folderAdmins, entry]
        setFolderAdmins(next)
        saveFolderAdmins(next)
      } else if (inviteProject) {
        const entry: AdminUserEntry = {
          id: `adm_prj_${Date.now()}`,
          name: displayName,
          email,
          role: 'Project Admin',
          folderId,
          projectId: inviteProject.value,
          projectName: inviteProject.label,
        }
        const next = [...projectAdmins, entry]
        setProjectAdmins(next)
        saveProjectAdmins(next)
      }
      setInviteSubmitting(false)
      setInviteOpen(false)
      showToast({ variant: 'success', message: 'Invitation sent' })
    }, 200)
  }

  const editingTemplateDraft = useMemo(() => {
    if (!templateDrawerOpen || templateDrawerMode !== 'edit' || !editingTemplateId) return undefined
    const row = templates.find((t) => t.id === editingTemplateId)
    return defaultFolderTemplateDraft({
      ...templateDetails[editingTemplateId],
      name: row?.name ?? '',
      description: row?.description ?? '',
    })
  }, [
    templateDrawerOpen,
    templateDrawerMode,
    editingTemplateId,
    templateDetails,
    templates,
  ])

  const editingEmailDraft = useMemo(() => {
    if (!emailDrawerOpen || emailDrawerMode !== 'edit' || !editingEmailTemplateId) return undefined
    return defaultEmailTemplateDraft(
      emailTemplates.find((row) => row.id === editingEmailTemplateId),
    )
  }, [emailDrawerOpen, emailDrawerMode, editingEmailTemplateId, emailTemplates])

  function openCreateTemplateDrawer() {
    setTemplateDrawerMode('create')
    setEditingTemplateId(null)
    setTemplateDrawerOpen(true)
  }

  function openEditTemplateDrawer(tpl: FolderTemplateAdminRow) {
    setTemplateDrawerMode('edit')
    setEditingTemplateId(tpl.id)
    setTemplateDrawerOpen(true)
  }

  function persistTemplates(next: FolderTemplateAdminRow[]) {
    setTemplates(next)
    saveAdminTemplates(next)
  }

  function handleSaveSurveyTemplate(draft: FolderTemplateDraft) {
    const today = format(new Date(), 'MMM d, yyyy')
    const name = draft.name.trim()
    if (templateDrawerMode === 'edit' && editingTemplateId) {
      const nextRows = templates.map((item) =>
        item.id === editingTemplateId
          ? { ...item, name, description: draft.description.trim() || item.description, lastUpdated: today }
          : item,
      )
      const nextDetails = { ...templateDetails, [editingTemplateId]: draft }
      persistTemplates(nextRows)
      setTemplateDetails(nextDetails)
      saveTemplateDetails(nextDetails)
      showToast({ variant: 'success', message: `Template “${name}” updated` })
    } else {
      const id = `ftpl_${Date.now()}`
      const created: FolderTemplateAdminRow = {
        id,
        folderId,
        name,
        description: draft.description.trim() || 'Folder survey template.',
        projectsUsing: 0,
        lastUpdated: today,
      }
      const nextDetails = { ...templateDetails, [id]: draft }
      persistTemplates([created, ...templates])
      setTemplateDetails(nextDetails)
      saveTemplateDetails(nextDetails)
      showToast({ variant: 'success', message: `Template “${name}” created` })
    }
    setTemplateDrawerOpen(false)
  }

  function handleDuplicateTemplate(tpl: FolderTemplateAdminRow) {
    const today = format(new Date(), 'MMM d, yyyy')
    const newId = `ftpl_${Date.now()}`
    const copy: FolderTemplateAdminRow = {
      ...tpl,
      id: newId,
      name: `${tpl.name} (Copy)`,
      projectsUsing: 0,
      lastUpdated: today,
    }
    const sourceDetail = templateDetails[tpl.id]
    const nextDetails = sourceDetail
      ? { ...templateDetails, [newId]: { ...sourceDetail, name: copy.name } }
      : templateDetails
    persistTemplates([copy, ...templates])
    setTemplateDetails(nextDetails)
    saveTemplateDetails(nextDetails)
    showToast({ variant: 'success', message: `Duplicated “${tpl.name}”` })
  }

  function confirmDeleteSurveyTemplate() {
    const tpl = deleteSurveyTemplate
    if (!tpl) return
    const nextDetails = { ...templateDetails }
    delete nextDetails[tpl.id]
    persistTemplates(templates.filter((item) => item.id !== tpl.id))
    setTemplateDetails(nextDetails)
    saveTemplateDetails(nextDetails)
    showToast({ variant: 'success', message: `Deleted “${tpl.name}”` })
    setDeleteSurveyTemplate(null)
  }

  function openCreateEmailDrawer() {
    setEmailDrawerMode('create')
    setEditingEmailTemplateId(null)
    setEmailDrawerOpen(true)
  }

  function openEditEmailDrawer(row: FolderEmailTemplateRow) {
    setEmailDrawerMode('edit')
    setEditingEmailTemplateId(row.id)
    setEmailDrawerOpen(true)
  }

  function persistEmailTemplates(next: FolderEmailTemplateRow[]) {
    setEmailTemplates(next)
    saveFolderEmailTemplates(next)
  }

  function handleSaveEmailTemplate(draft: EmailTemplateDraft) {
    const today = format(new Date(), 'MMM d, yyyy')
    const name = draft.name.trim()
    if (emailDrawerMode === 'edit' && editingEmailTemplateId) {
      const next = emailTemplates.map((item) =>
        item.id === editingEmailTemplateId
          ? {
              ...item,
              ...draft,
              lastUpdated: today,
            }
          : item,
      )
      persistEmailTemplates(next)
      showToast({ variant: 'success', message: `Email template “${name}” updated` })
    } else {
      const created: FolderEmailTemplateRow = {
        id: `etpl_${Date.now()}`,
        folderId,
        ...draft,
        projectsUsing: 0,
        lastUpdated: today,
      }
      persistEmailTemplates([created, ...emailTemplates])
      showToast({ variant: 'success', message: `Email template “${name}” created` })
    }
    setEmailDrawerOpen(false)
  }

  function handleDuplicateEmailTemplate(row: FolderEmailTemplateRow) {
    const today = format(new Date(), 'MMM d, yyyy')
    const copy: FolderEmailTemplateRow = {
      ...row,
      id: `etpl_${Date.now()}`,
      name: `${row.name} (Copy)`,
      projectIds: [...row.projectIds],
      projectsUsing: 0,
      lastUpdated: today,
    }
    persistEmailTemplates([copy, ...emailTemplates])
    showToast({ variant: 'success', message: `Duplicated “${row.name}”` })
  }

  function confirmDeleteEmailTemplate() {
    const row = deleteEmailTemplate
    if (!row) return
    persistEmailTemplates(emailTemplates.filter((item) => item.id !== row.id))
    showToast({ variant: 'success', message: `Deleted “${row.name}”` })
    setDeleteEmailTemplate(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
      {/* Approval activity */}
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Approval activity</h2>
            <p className="mt-1 text-xs text-gray-500">
              Survey approvals across Projects in this folder.
            </p>
          </div>
          <Link
            href="/approvals"
            className="text-sm font-medium text-[#1B87E6] hover:underline"
          >
            View approval queue →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <ApprovalStatTile label="Pending" value={String(approvalStats.pending)} />
          <ApprovalStatTile
            label="Approved this month"
            value={String(approvalStats.approvedThisMonth)}
          />
          <ApprovalStatTile
            label="Changes requested"
            value={String(approvalStats.changesRequestedThisMonth)}
          />
          <ApprovalStatTile
            label="Avg approval time"
            value={`${approvalStats.avgApprovalHours} hours`}
          />
        </div>
      </section>

      {/* Section A — Capability Toggles */}
      <section
        id="capabilities"
        className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[#041f49]">Capabilities</h2>
          <p className="mt-1 text-xs text-gray-500">
            {canEditCapabilities
              ? 'Folder-level permissions for this folder. They set what Projects here are allowed to use. Folder Admins work inside these limits.'
              : 'Set by Account Admin. These are the folder-level permissions you work inside. You can allow Projects to use what is enabled here.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {FOLDER_CAPABILITY_DEFINITIONS.map((cap) => {
            const isPhase2 = Boolean(cap.badge)
            return (
              <div
                key={cap.key}
                className="flex items-start justify-between gap-4 rounded-md border border-gray-200 bg-gray-50/40 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{cap.label}</span>
                    {cap.badge && (
                      <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600">
                        {cap.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">{cap.description}</p>
                </div>
                <div className="shrink-0 pt-0.5">
                  <WuToggle
                    checked={capabilities[cap.key]}
                    disabled={isPhase2 || !canEditCapabilities}
                    onChange={(checked) => handleToggleCapability(cap.key, checked, cap.label)}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Section B — Users & Roles */}
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[#041f49]">Users &amp; Roles</h2>
          <p className="mt-1 text-xs text-gray-500">
            Account Admin assigns Folder Admins. Folder Admins assign Project Admins and set what
            each Project is allowed to do.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Account Admins */}
          <div className="flex flex-col rounded-md border border-gray-200 bg-gray-50/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Account Admins</h3>
              <button
                type="button"
                disabled
                title="Managed at Account level"
                className="cursor-not-allowed rounded border border-gray-200 bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-400"
              >
                + Invite
              </button>
            </div>
            <p className="mb-3 text-xs text-gray-500">Managed at Account level</p>
            <ul className="flex flex-col gap-2.5">
              {SEEDED_ACCOUNT_ADMINS.map((admin) => (
                <li
                  key={admin.id}
                  className="flex items-center gap-2.5 rounded border border-gray-200 bg-white px-3 py-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#041f49] text-xs font-semibold text-white">
                    {initialsFromName(admin.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-900">{admin.name}</div>
                    <div className="truncate text-xs text-gray-500">{admin.email}</div>
                  </div>
                  <span className="shrink-0 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1B87E6]">
                    {admin.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Folder Admins */}
          <div className="flex flex-col rounded-md border border-gray-200 bg-gray-50/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Folder Admins</h3>
              {canInviteFolderAdmins ? (
                <WuButton size="sm" variant="secondary" onClick={() => openInviteModal('Folder Admin')}>
                  + Invite Folder Admin
                </WuButton>
              ) : null}
            </div>
            <p className="mb-3 text-xs text-gray-500">
              {canInviteFolderAdmins
                ? 'Assigned by Account Admin. Run this folder and set Project policy.'
                : 'Assigned by Account Admin. You cannot change who administers this folder.'}
            </p>
            <ul className="flex flex-col gap-2.5">
              {folderAdmins
                .filter((admin) => !admin.folderId || admin.folderId === folderId)
                .map((admin) => (
                <li
                  key={admin.id}
                  className="flex items-center gap-2.5 rounded border border-gray-200 bg-white px-3 py-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#1B87E6] text-xs font-semibold text-white">
                    {initialsFromName(admin.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-900">{admin.name}</div>
                    <div className="truncate text-xs text-gray-500">{admin.email}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Project Admins */}
          <div className="flex flex-col rounded-md border border-gray-200 bg-gray-50/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Project Admins</h3>
              <WuButton
                size="sm"
                variant="secondary"
                disabled={projectOptions.length === 0}
                onClick={() => openInviteModal('Project Admin')}
              >
                + Assign Project Admin
              </WuButton>
            </div>
            <p className="mb-3 text-xs text-gray-500">Manage surveys within assigned Projects</p>
            <ul className="flex flex-col gap-2.5">
              {projectAdmins
                .filter((admin) => !admin.folderId || admin.folderId === folderId)
                .map((admin) => (
                <li
                  key={admin.id}
                  className="flex items-center gap-2.5 rounded border border-gray-200 bg-white px-3 py-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-xs font-semibold text-white">
                    {initialsFromName(admin.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-900">
                      {admin.name}{' '}
                      {admin.projectName ? (
                        <span className="font-normal text-gray-500">({admin.projectName})</span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-gray-500">{admin.email}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Section C — Templates */}
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Folder templates</h2>
            <p className="mt-1 text-xs text-gray-500">
              Templates created here can be made available to Projects via Project settings.
            </p>
          </div>
          <WuButton variant="primary" size="sm" onClick={openCreateTemplateDrawer}>
            + New template
          </WuButton>
        </div>

        <div className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-4 py-2.5">Template</th>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5 text-right">Projects using</th>
                <th className="px-4 py-2.5">Last updated</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {templates.map((tpl) => (
                <tr key={tpl.id} className="hover:bg-gray-50/70">
                  <td className="px-4 py-3 font-medium text-gray-900">{tpl.name}</td>
                  <td className="px-4 py-3 text-gray-600">{tpl.description}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                    {tpl.projectsUsing}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">{tpl.lastUpdated}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-3 text-xs font-medium">
                      <button
                        type="button"
                        className="text-[#1B87E6] hover:underline"
                        onClick={() => openEditTemplateDrawer(tpl)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-gray-600 hover:text-gray-900 hover:underline"
                        onClick={() => handleDuplicateTemplate(tpl)}
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        className="text-red-600 hover:underline"
                        onClick={() => setDeleteSurveyTemplate(tpl)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Email templates */}
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Email templates</h2>
            <p className="mt-1 text-xs text-gray-500">
              Invitations, reminders, and approval messages available to Projects in this folder.
            </p>
          </div>
          <WuButton variant="primary" size="sm" onClick={openCreateEmailDrawer}>
            + New email template
          </WuButton>
        </div>

        <div className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-4 py-2.5">Template</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5 text-right">Projects using</th>
                <th className="px-4 py-2.5">Last updated</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {emailTemplates.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50/70">
                  <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                  <td className="px-4 py-3 text-gray-600">{row.type}</td>
                  <td className="max-w-[200px] truncate px-4 py-3 text-gray-600">{row.subject}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                    {row.projectsUsing}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">{row.lastUpdated}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-3 text-xs font-medium">
                      <button
                        type="button"
                        className="text-[#1B87E6] hover:underline"
                        onClick={() => openEditEmailDrawer(row)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-gray-600 hover:text-gray-900 hover:underline"
                        onClick={() => handleDuplicateEmailTemplate(row)}
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        className="text-red-600 hover:underline"
                        onClick={() => setDeleteEmailTemplate(row)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section D — Audit log */}
      <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">Audit log</h2>
            <p className="mt-1 text-xs text-gray-500">
              Every admin action in this folder, exportable for compliance review.
            </p>
          </div>
          <WuButton variant="secondary" size="sm" disabled>
            Export CSV
          </WuButton>
        </div>

        <div className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {SEEDED_AUDIT_LOG.map((entry) => (
                <tr key={entry.id} className="hover:bg-gray-50/70">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-500 tabular-nums">
                    {entry.timestamp}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-900">
                    {entry.actor}
                  </td>
                  <td className="px-4 py-2.5 text-gray-700">{entry.action}</td>
                  <td className="px-4 py-2.5 text-gray-700">{entry.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {accountAdmin ? (
        <section className="rounded-lg border border-blue-200 bg-blue-50/40 p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-base font-semibold text-[#041f49]">Architecture Migration</h2>
              <p className="mt-1 text-xs text-gray-600">
                Consolidate legacy folders into the new 4-level Account → Folder → Project → Survey
                model to eliminate duplicate employee directories. Reversible for 30 days with zero
                data loss.
              </p>
            </div>
            <Link href="/migration">
              <WuButton variant="primary" size="sm">
                Start migration
              </WuButton>
            </Link>
          </div>
        </section>
      ) : null}

      {/* Invite / Assign Admin Modal */}
      <WuModal open={inviteOpen} onOpenChange={setInviteOpen} size="md">
        <WuModalHeader>
          {inviteRole === 'Folder Admin' ? 'Invite Folder Admin' : 'Assign Project Admin'}
        </WuModalHeader>
        <WuModalContent>
          <div className="flex flex-col gap-4">
            <WuFormGroup
              Label="Email address"
              Input={
                <WuInput
                  variant="outlined"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="name@company.com"
                />
              }
            />
            <WuFormGroup
              Label="Role"
              Input={
                <WuSelect
                  data={inviteRoleOptions}
                  accessorKey={{ value: 'value', label: 'label' }}
                  value={inviteRoleOptions.find((r) => r.value === inviteRole) ?? inviteRoleOptions[0]}
                  onSelect={(val) => {
                    const picked = Array.isArray(val) ? val[0] : val
                    if (picked) setInviteRole((picked as { value: InviteModalRole }).value)
                  }}
                  variant="outlined"
                  className="min-w-full"
                />
              }
            />
            {inviteRole === 'Folder Admin' ? (
              <WuFormGroup
                Label="Folder"
                Input={
                  <WuSelect
                    data={FOLDER_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={inviteFolder}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) setInviteFolder(picked as (typeof FOLDER_OPTIONS)[number])
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />
            ) : (
              <WuFormGroup
                Label="Project"
                Input={
                  <WuSelect
                    data={projectOptions}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={inviteProject}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) setInviteProject(picked as (typeof projectOptions)[number])
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />
            )}
            <WuFormGroup
              Label="Note (optional)"
              Input={
                <WuTextarea
                  variant="outlined"
                  rows={3}
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  placeholder="Add an optional note to include in the invitation email"
                />
              }
            />
          </div>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton
            variant="primary"
            disabled={inviteSubmitting || !inviteEmail.trim()}
            onClick={handleInviteSubmit}
          >
            {inviteSubmitting ? 'Sending...' : 'Send invitation'}
          </WuButton>
        </WuModalFooter>
      </WuModal>

      <FolderTemplateDrawer
        open={templateDrawerOpen}
        mode={templateDrawerMode}
        folderId={folderId}
        folderLabel={folderLabel}
        initialDraft={templateDrawerMode === 'edit' ? editingTemplateDraft : undefined}
        onClose={() => setTemplateDrawerOpen(false)}
        onSave={handleSaveSurveyTemplate}
      />

      <EmailTemplateDrawer
        open={emailDrawerOpen}
        mode={emailDrawerMode}
        folderId={folderId}
        folderLabel={folderLabel}
        initialDraft={emailDrawerMode === 'edit' ? editingEmailDraft : undefined}
        onClose={() => setEmailDrawerOpen(false)}
        onSave={handleSaveEmailTemplate}
      />

      <ConfirmModal
        open={deleteSurveyTemplate !== null}
        onOpenChange={(open) => !open && setDeleteSurveyTemplate(null)}
        title="Delete folder template?"
        description={`“${deleteSurveyTemplate?.name ?? ''}” will be removed from the library. Projects already using it are not affected.`}
        confirmLabel="Delete"
        variant="critical"
        onConfirm={confirmDeleteSurveyTemplate}
      />

      <ConfirmModal
        open={deleteEmailTemplate !== null}
        onOpenChange={(open) => !open && setDeleteEmailTemplate(null)}
        title="Delete email template?"
        description={`“${deleteEmailTemplate?.name ?? ''}” will be removed. Scheduled sends already using it will keep the last saved copy.`}
        confirmLabel="Delete"
        variant="critical"
        onConfirm={confirmDeleteEmailTemplate}
      />
    </div>
  )
}

function ApprovalStatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-gray-200 bg-gradient-to-br from-white to-blue-50/40 px-4 py-3">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-[#041f49]">{value}</p>
    </div>
  )
}
