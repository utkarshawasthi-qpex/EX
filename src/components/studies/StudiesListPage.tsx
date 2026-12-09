'use client'

import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { EmptyState } from '@/components/ui/EmptyState'
import { STUDY_FOLDERS } from '@/data/mock-studies'
import { ProjectPolicyForm } from '@/components/projects/ProjectPolicyForm'
import {
  defaultProjectPolicy,
  MOCK_PROJECTS,
  saveCreatedProject,
  setActiveProjectId,
  type Project,
  type ProjectPolicy,
  type ProjectStatus,
} from '@/data/mock-projects'
import { useRosterStore } from '@/lib/rosterStore'
import { formatStudyDate } from '@/data/mock-utils'

const WuTable = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTable })),
  { ssr: false },
)
const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
  { ssr: false },
)
const WuMenu = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuMenu })),
  { ssr: false },
)
const WuMenuItem = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuMenuItem })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuText })),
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
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuFormGroup })),
  { ssr: false },
)

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]

type FolderOption = (typeof STUDY_FOLDERS)[number]

function ProjectStatusSelect({ status }: { status: ProjectStatus }) {
  const [value, setValue] = useState(
    STATUS_OPTIONS.find((option) => option.value === status) ?? STATUS_OPTIONS[0],
  )

  return (
    <WuSelect
      data={STATUS_OPTIONS}
      accessorKey={{ value: 'value', label: 'label' }}
      value={value}
      onSelect={(v) => setValue(v as (typeof STATUS_OPTIONS)[number])}
      variant="outlined"
      className="min-w-[110px]"
    />
  )
}

function ProjectRowActions({
  project,
  onOpen,
}: {
  project: Project
  onOpen: (project: Project) => void
}) {
  const { showToast } = useWuShowToast()

  return (
    <div className="flex items-center justify-end gap-1">
      <WuButton size="sm" variant="primary" onClick={() => onOpen(project)}>
        Open surveys
      </WuButton>
      <WuMenu
        Trigger={
          <button
            type="button"
            className="rounded p-1 text-gray-500 hover:bg-gray-100"
            aria-label={`More actions for ${project.name}`}
          >
            ...
          </button>
        }
        align="end"
      >
        <WuMenuItem onSelect={() => onOpen(project)}>Open surveys</WuMenuItem>
        <WuMenuItem
          onSelect={() =>
            showToast({ message: 'Project settings opened (prototype)', variant: 'info' })
          }
        >
          Settings
        </WuMenuItem>
        <WuMenuItem
          onSelect={() =>
            showToast({ message: 'Share project opened (prototype)', variant: 'success' })
          }
        >
          Share
        </WuMenuItem>
      </WuMenu>
    </div>
  )
}

export function StudiesListPage() {
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const { employees, setup } = useRosterStore()
  const folders = useMemo(
    () =>
      STUDY_FOLDERS.map((item) =>
        item.value === 'new-folks' ? { ...item, label: setup.folderName } : item,
      ),
    [setup.folderName],
  )
  const [folder, setFolder] = useState<FolderOption>(folders[0])
  const [projects, setProjects] = useState<Project[]>(MOCK_PROJECTS)
  const [createOpen, setCreateOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [createPolicy, setCreatePolicy] = useState<ProjectPolicy>(() => defaultProjectPolicy())

  useEffect(() => {
    setFolder((current) => folders.find((item) => item.value === current.value) ?? folders[0])
  }, [folders])

  const visibleProjects = useMemo(() => {
    if (folder.value === 'all-folders') return projects
    return projects.filter((project) => project.folderId === folder.value)
  }, [folder.value, projects])

  function folderIdForNewProject() {
    return folder.value === 'all-folders' ? 'new-folks' : folder.value
  }

  function openProject(project: Project) {
    setActiveProjectId(project.id)
    showToast({ variant: 'success', message: `Opened ${project.name}` })
    router.push(`/lifecycle/projects/${project.id}`)
  }

  function resetCreateForm() {
    setNewProjectName('')
    setCreatePolicy(defaultProjectPolicy())
  }

  function handleCreateProject() {
    const name = newProjectName.trim()
    if (!name) {
      showToast({ variant: 'error', message: 'Project name is required.' })
      return
    }
    if (!createPolicy.ownerEmployeeId) {
      showToast({ variant: 'error', message: 'Select a project owner from the employee list.' })
      return
    }
    if (createPolicy.requireApproval && !createPolicy.approverEmployeeId) {
      showToast({ variant: 'error', message: 'Select an approver from the employee list.' })
      return
    }
    if (
      createPolicy.authoringMode !== 'create_edit_freely' &&
      createPolicy.allowedTemplateIds.length === 0
    ) {
      showToast({
        variant: 'error',
        message: 'Select at least one folder template for this authoring mode.',
      })
      return
    }

    const now = format(new Date(), 'yyyy-MM-dd')
    const created: Project = {
      id: `proj_${Date.now()}`,
      folderId: folderIdForNewProject(),
      name,
      description: '',
      type: 'Engagement',
      status: 'draft',
      owner: createPolicy.ownerName,
      createdAt: now,
      updatedAt: now,
      responses: 0,
      deployments: 0,
      tags: [],
      surveyCount: 0,
      policy: createPolicy,
    }
    saveCreatedProject(created)
    setProjects((current) => [created, ...current])
    setCreateOpen(false)
    resetCreateForm()
    showToast({ variant: 'success', message: `Project “${created.name}” created` })
    openProject(created)
  }

  const columns: IWuTableColumnDef<Project>[] = [
    {
      accessorKey: 'name',
      header: 'Project',
      size: 420,
      minSize: 220,
      cell: ({ row }) => (
        <button
          type="button"
          className="block min-w-0 truncate text-left font-normal text-blue-700 hover:underline"
          title={row.original.name}
          onClick={() => openProject(row.original)}
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      size: 120,
      minSize: 100,
    },
    {
      accessorKey: 'owner',
      header: 'Owner',
      size: 140,
      minSize: 120,
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      size: 120,
      minSize: 110,
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-gray-700">
          {formatStudyDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      accessorKey: 'surveyCount',
      header: 'Surveys',
      size: 100,
      headerAlign: 'right',
      cellAlign: 'right',
      cell: ({ row }) => (
        <span className="tabular-nums text-gray-700">
          {row.original.surveyCount ?? 0}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 132,
      minSize: 132,
      cell: ({ row }) => (
        <div className="min-w-[120px] pr-2">
          <ProjectStatusSelect status={row.original.status} />
        </div>
      ),
    },
    {
      accessorKey: 'id',
      id: 'actions',
      header: ' ',
      size: 200,
      minSize: 200,
      maxSize: 220,
      cellAlign: 'right',
      enableSorting: false,
      cell: ({ row }) => (
        <ProjectRowActions project={row.original} onOpen={openProject} />
      ),
    },
  ]

  return (
    <div className="flex min-h-full flex-col bg-white pt-5">
      <div className="border-b border-gray-200 bg-white px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <WuSelect
              data={folders}
              accessorKey={{ value: 'value', label: 'label' }}
              value={folder}
              onSelect={(v) => setFolder(v as FolderOption)}
              variant="outlined"
              className="min-w-[120px]"
            />
            <Link
              href="/lifecycle/roster"
              className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"
            >
              <span className="wm-person text-base" aria-hidden />
              Employee list ({employees.length} Employees)
            </Link>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
                onClick={() =>
                  showToast({ message: 'Share folder opened', variant: 'success' })
                }
              >
                <span className="wm-share text-base" aria-hidden />
                Share folder
              </button>
              <WuButton variant="primary" onClick={() => setCreateOpen(true)}>
                + New project
              </WuButton>
            </div>
            <WuText size="sm" className="text-gray-500">
              {visibleProjects.length} Projects
            </WuText>
          </div>
        </div>
      </div>

      <div className="relative min-w-0 flex-1 px-6 py-4">
        {visibleProjects.length === 0 ? (
          <EmptyState
            icon="wm-folder"
            title="No projects in this folder"
            description="Create a project to organize surveys for this folder."
            action={
              <WuButton onClick={() => setCreateOpen(true)}>+ New project</WuButton>
            }
          />
        ) : (
          <div className="w-full min-w-0 [&_table]:w-full [&_th]:px-3 [&_td]:px-3">
            <WuTable
              data={visibleProjects as unknown[]}
              columns={columns as unknown as IWuTableColumnDef<unknown>[]}
              variant="striped"
              size="default"
              tableLayout="fixed"
              sort={{ enabled: true }}
              className="w-full"
            />
          </div>
        )}
      </div>

      <WuModal
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open)
          if (!open) resetCreateForm()
        }}
        size="lg"
        maxHeight="90vh"
      >
        <WuModalHeader>Create project</WuModalHeader>
        <WuModalContent>
          <div className="flex max-h-[calc(90vh-10rem)] flex-col gap-4 overflow-y-auto pr-1">
            <WuText size="sm" as="p" className="text-gray-500">
              Folder Admins set ownership and policy. Project owners then work inside those rules.
            </WuText>
            <WuFormGroup
              Label="Project name"
              Input={
                <WuInput
                  variant="outlined"
                  value={newProjectName}
                  onChange={(event) => setNewProjectName(event.target.value)}
                  placeholder="e.g. Engineering Pulse"
                />
              }
            />
            <ProjectPolicyForm
              folderId={folderIdForNewProject()}
              policy={createPolicy}
              onChange={setCreatePolicy}
            />
          </div>
        </WuModalContent>
        <WuModalFooter>
          <WuModalClose variant="secondary">Cancel</WuModalClose>
          <WuButton onClick={handleCreateProject} disabled={!newProjectName.trim()}>
            Create
          </WuButton>
        </WuModalFooter>
      </WuModal>
    </div>
  )
}
