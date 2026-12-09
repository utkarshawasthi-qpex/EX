'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  DEFAULT_FOLDER_CAPABILITIES,
  FOLDER_CAPABILITY_DEFINITIONS,
  loadFolderAdmins,
  loadFolderCapabilities,
  loadProjectAdmins,
  saveFolderAdmins,
  saveFolderCapabilities,
  saveProjectAdmins,
  SEEDED_ACCOUNT_ADMINS,
  SEEDED_ADMIN_TEMPLATES,
  SEEDED_AUDIT_LOG,
  type AdminUserEntry,
  type FolderCapabilitiesState,
  type FolderCapabilityKey,
  type FolderTemplateAdminRow,
} from '@/data/mock-folder-admin'
import { MOCK_PROJECTS } from '@/data/mock-projects'
import { STUDY_FOLDERS } from '@/data/mock-studies'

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

const PROJECT_OPTIONS = MOCK_PROJECTS.filter((p) => p.folderId === 'new-folks').map((p) => ({
  value: p.id,
  label: p.name.length > 48 ? `${p.name.slice(0, 48)}…` : p.name,
  fullName: p.name,
}))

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

  // Section A: Capabilities
  const [capabilities, setCapabilities] = useState<FolderCapabilitiesState>(() => ({
    ...DEFAULT_FOLDER_CAPABILITIES,
  }))

  // Section B: Users & Roles
  const [folderAdmins, setFolderAdmins] = useState<AdminUserEntry[]>(() => loadFolderAdmins())
  const [projectAdmins, setProjectAdmins] = useState<AdminUserEntry[]>(() => loadProjectAdmins())
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteRole, setInviteRole] = useState<InviteModalRole>('Folder Admin')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteFolder, setInviteFolder] = useState(FOLDER_OPTIONS[0])
  const [inviteProject, setInviteProject] = useState(PROJECT_OPTIONS[0])
  const [inviteNote, setInviteNote] = useState('')
  const [inviteSubmitting, setInviteSubmitting] = useState(false)

  // Section C: Templates
  const [templates, setTemplates] = useState<FolderTemplateAdminRow[]>(SEEDED_ADMIN_TEMPLATES)
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  const [templateName, setTemplateName] = useState('')
  const [templateDesc, setTemplateDesc] = useState('')
  const [templateSaving, setTemplateSaving] = useState(false)

  useEffect(() => {
    setCapabilities(loadFolderCapabilities())
    setFolderAdmins(loadFolderAdmins())
    setProjectAdmins(loadProjectAdmins())
  }, [])

  function handleToggleCapability(key: FolderCapabilityKey, enabled: boolean, label: string) {
    const next = { ...capabilities, [key]: enabled }
    setCapabilities(next)
    saveFolderCapabilities(next)
    showToast({
      variant: 'success',
      message: `${label} ${enabled ? 'enabled' : 'disabled'} for this folder`,
    })
  }

  function openInviteModal(role: InviteModalRole) {
    setInviteRole(role)
    setInviteEmail('')
    setInviteFolder(FOLDER_OPTIONS[0])
    setInviteProject(PROJECT_OPTIONS[0])
    setInviteNote('')
    setInviteOpen(true)
  }

  function handleInviteSubmit() {
    const email = inviteEmail.trim()
    if (!email || !email.includes('@')) {
      showToast({ variant: 'error', message: 'Enter a valid email address.' })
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
      } else {
        const entry: AdminUserEntry = {
          id: `adm_prj_${Date.now()}`,
          name: displayName,
          email,
          role: 'Project Admin',
          folderId: 'new-folks',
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

  function openCreateTemplateModal() {
    setEditingTemplateId(null)
    setTemplateName('')
    setTemplateDesc('')
    setTemplateModalOpen(true)
  }

  function openEditTemplateModal(tpl: FolderTemplateAdminRow) {
    setEditingTemplateId(tpl.id)
    setTemplateName(tpl.name)
    setTemplateDesc(tpl.description)
    setTemplateModalOpen(true)
  }

  function handleSaveTemplate() {
    const name = templateName.trim()
    if (!name) {
      showToast({ variant: 'error', message: 'Template name is required.' })
      return
    }
    setTemplateSaving(true)
    window.setTimeout(() => {
      const today = format(new Date(), 'MMM d, yyyy')
      if (editingTemplateId) {
        setTemplates((current) =>
          current.map((item) =>
            item.id === editingTemplateId
              ? { ...item, name, description: templateDesc.trim(), lastUpdated: today }
              : item,
          ),
        )
        showToast({ variant: 'success', message: `Template “${name}” updated` })
      } else {
        const created: FolderTemplateAdminRow = {
          id: `ftpl_${Date.now()}`,
          folderId: 'new-folks',
          name,
          description: templateDesc.trim() || 'Folder survey template.',
          projectsUsing: 0,
          lastUpdated: today,
        }
        setTemplates((current) => [created, ...current])
        showToast({ variant: 'success', message: `Template “${name}” created` })
      }
      setTemplateSaving(false)
      setTemplateModalOpen(false)
    }, 200)
  }

  function handleDuplicateTemplate(tpl: FolderTemplateAdminRow) {
    const today = format(new Date(), 'MMM d, yyyy')
    const copy: FolderTemplateAdminRow = {
      ...tpl,
      id: `ftpl_${Date.now()}`,
      name: `${tpl.name} (Copy)`,
      projectsUsing: 0,
      lastUpdated: today,
    }
    setTemplates((current) => [copy, ...current])
    showToast({ variant: 'success', message: `Duplicated “${tpl.name}”` })
  }

  function handleDeleteTemplate(tpl: FolderTemplateAdminRow) {
    setTemplates((current) => current.filter((item) => item.id !== tpl.id))
    showToast({ variant: 'success', message: `Deleted “${tpl.name}”` })
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
      {/* Section A — Capability Toggles */}
      <section
        id="capabilities"
        className="rounded-lg border border-gray-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[#041f49]">Capabilities</h2>
          <p className="mt-1 text-xs text-gray-500">
            Switches here control what Project Owners in this folder can do. Changes apply to all
            existing and future Projects.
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
                    disabled={isPhase2}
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
            Three admin types. Admin above has full control of everything below.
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
              <WuButton size="sm" variant="secondary" onClick={() => openInviteModal('Folder Admin')}>
                + Invite Folder Admin
              </WuButton>
            </div>
            <p className="mb-3 text-xs text-gray-500">Full control over this folder and its Projects</p>
            <ul className="flex flex-col gap-2.5">
              {folderAdmins.map((admin) => (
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
              <WuButton size="sm" variant="secondary" onClick={() => openInviteModal('Project Admin')}>
                + Assign Project Admin
              </WuButton>
            </div>
            <p className="mb-3 text-xs text-gray-500">Manage surveys within assigned Projects</p>
            <ul className="flex flex-col gap-2.5">
              {projectAdmins.map((admin) => (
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
          <WuButton variant="primary" size="sm" onClick={openCreateTemplateModal}>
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
                        onClick={() => openEditTemplateModal(tpl)}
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
                        onClick={() => handleDeleteTemplate(tpl)}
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

      {/* Section E — Architecture Migration */}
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
                  data={ROLE_OPTIONS}
                  accessorKey={{ value: 'value', label: 'label' }}
                  value={ROLE_OPTIONS.find((r) => r.value === inviteRole) ?? ROLE_OPTIONS[0]}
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
                    data={PROJECT_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={inviteProject}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) setInviteProject(picked as (typeof PROJECT_OPTIONS)[number])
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

      {/* Create / Edit Template Modal */}
      <WuModal open={templateModalOpen} onOpenChange={setTemplateModalOpen} size="md">
        <WuModalHeader>{editingTemplateId ? 'Edit template' : 'New folder template'}</WuModalHeader>
        <WuModalContent>
          <div className="flex flex-col gap-4">
            <WuFormGroup
              Label="Template name"
              Input={
                <WuInput
                  variant="outlined"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. Quarterly Engagement Pulse"
                />
              }
            />
            <WuFormGroup
              Label="Description"
              Input={
                <WuTextarea
                  variant="outlined"
                  rows={3}
                  value={templateDesc}
                  onChange={(e) => setTemplateDesc(e.target.value)}
                  placeholder="Describe when Project Owners should use this template"
                />
              }
            />
          </div>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton
            variant="primary"
            disabled={templateSaving || !templateName.trim()}
            onClick={handleSaveTemplate}
          >
            {templateSaving ? 'Saving...' : 'Save template'}
          </WuButton>
        </WuModalFooter>
      </WuModal>
    </div>
  )
}
