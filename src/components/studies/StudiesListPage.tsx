'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { EmptyState } from '@/components/ui/EmptyState'
import { ManageAccessModal } from '@/components/projects/ManageAccessModal'
import { NewProjectDrawer } from '@/components/projects/NewProjectDrawer'
import { STUDY_FOLDERS } from '@/data/mock-studies'
import {
  DEFAULT_LEGACY_PROJECT,
  MOCK_PROJECTS,
  saveCreatedProject,
  setActiveProjectId,
  type Project,
  type ProjectStatus,
} from '@/data/mock-projects'
import {
  getSelectedFolderId,
  setSelectedFolderId,
  subscribeSelectedFolder,
} from '@/lib/folderContext'
import { useRosterStore } from '@/lib/rosterStore'
import { formatStudyDate } from '@/data/mock-utils'
import { cn } from '@/lib/utils'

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
  onShare,
}: {
  project: Project
  onOpen: (project: Project) => void
  onShare: () => void
}) {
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
        <WuMenuItem onSelect={() => onOpen(project)}>Settings</WuMenuItem>
        <WuMenuItem onSelect={onShare}>Share</WuMenuItem>
      </WuMenu>
    </div>
  )
}

export function StudiesListPage() {
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const { employees, setup } = useRosterStore()

  const selectedFolderId = useSyncExternalStore(
    subscribeSelectedFolder,
    getSelectedFolderId,
    () => 'new-folks',
  )

  const folders = useMemo(
    () =>
      STUDY_FOLDERS.map((item) =>
        item.value === 'new-folks' ? { ...item, label: setup.folderName } : item,
      ),
    [setup.folderName],
  )

  const folder = useMemo<FolderOption>(
    () => folders.find((item) => item.value === selectedFolderId) ?? folders[0],
    [folders, selectedFolderId],
  )

  const [projects, setProjects] = useState<Project[]>(MOCK_PROJECTS)
  const [createOpen, setCreateOpen] = useState(false)
  const [manageAccessOpen, setManageAccessOpen] = useState(false)
  const [hasLegacySurveys] = useState(true)
  const [legacyBannerDismissed, setLegacyBannerDismissed] = useState(false)
  const [migrationBannerDismissed, setMigrationBannerDismissed] = useState(false)

  const realFolderCount = useMemo(
    () => folders.filter((f) => f.value !== 'all-folders').length,
    [folders],
  )

  useEffect(() => {
    // Hydrate any session-created projects so returning to /lifecycle keeps them visible.
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('folder') === 'acme') {
      setSelectedFolderId('new-folks')
    }
    try {
      const raw = window.sessionStorage.getItem('ex_created_projects')
      if (!raw) return
      const created = JSON.parse(raw) as Project[]
      if (!Array.isArray(created) || created.length === 0) return
      const createdIds = new Set(created.map((p) => p.id))
      setProjects([...created, ...MOCK_PROJECTS.filter((p) => !createdIds.has(p.id))])
    } catch {
      // ignore malformed storage
    }
  }, [])

  const isAllFolders = folder.value === 'all-folders'
  const showDefaultLegacyRow = (folder.value === 'new-folks' || isAllFolders) && hasLegacySurveys

  const visibleProjects = useMemo(() => {
    if (isAllFolders) {
      return showDefaultLegacyRow ? [DEFAULT_LEGACY_PROJECT, ...projects] : projects
    }
    const filtered = projects.filter((project) => project.folderId === folder.value)
    if (showDefaultLegacyRow) {
      return [DEFAULT_LEGACY_PROJECT, ...filtered]
    }
    return filtered
  }, [isAllFolders, projects, folder.value, showDefaultLegacyRow])

  function folderIdForNewProject() {
    return isAllFolders ? 'new-folks' : folder.value
  }

  function folderLabelForId(folderId: string) {
    return folders.find((f) => f.value === folderId)?.label ?? folderId
  }

  function openProject(project: Project) {
    setActiveProjectId(project.id)
    router.push(`/lifecycle/projects/${project.id}`)
  }

  function handleProjectCreated(created: Project) {
    saveCreatedProject(created)
    setProjects((current) => [created, ...current])
    setCreateOpen(false)
    showToast({ variant: 'success', message: 'Project created' })
    setActiveProjectId(created.id)
    router.push(`/lifecycle/projects/${created.id}`)
  }

  const columns = useMemo<IWuTableColumnDef<Project>[]>(() => {
    const folderCol: IWuTableColumnDef<Project>[] = isAllFolders
      ? [
          {
            accessorKey: 'folderId',
            header: 'Folder',
            size: 140,
            minSize: 120,
            cell: ({ row }) => (
              <span className="inline-flex items-center rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                {folderLabelForId(row.original.folderId)}
              </span>
            ),
          },
        ]
      : []

    return [
      {
        accessorKey: 'name',
        header: 'Project',
        size: isAllFolders ? 340 : 420,
        minSize: 220,
        cell: ({ row }) => (
          <button
            type="button"
            className={cn(
              'block min-w-0 truncate text-left hover:underline',
              row.original.isDefaultLegacy
                ? 'font-medium text-gray-800'
                : 'font-normal text-blue-700',
            )}
            title={row.original.name}
            onClick={() => openProject(row.original)}
          >
            {row.original.name}
          </button>
        ),
      },
      ...folderCol,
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
        size: 130,
        minSize: 115,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-gray-700">
            {row.original.createdLabel ?? formatStudyDate(row.original.createdAt)}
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
          <span className="tabular-nums text-gray-700">{row.original.surveyCount ?? 0}</span>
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
          <ProjectRowActions
            project={row.original}
            onOpen={openProject}
            onShare={() => setManageAccessOpen(true)}
          />
        ),
      },
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAllFolders, folders])

  return (
    <div className="flex min-h-full flex-col bg-white pt-5">
      {realFolderCount >= 3 && !migrationBannerDismissed && (
        <div className="mx-6 mb-3 flex items-center justify-between gap-4 rounded-md border border-[#1B87E6]/30 bg-[#1B87E6] px-4 py-2.5 text-sm text-white shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="wm-auto-awesome text-base text-white" aria-hidden />
            <span>
              You have {realFolderCount} folders today. Consolidate to the new architecture to
              eliminate duplicate directories and simplify access management.
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-xs font-semibold">
            <Link href="/migration" className="underline underline-offset-2 hover:text-blue-100">
              Start migration →
            </Link>
            <button
              type="button"
              onClick={() => setMigrationBannerDismissed(true)}
              className="text-white/80 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {hasLegacySurveys && !legacyBannerDismissed && (
        <div className="mx-6 mb-4 flex items-center justify-between gap-4 rounded-md border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-[#041f49]">
          <div className="flex items-center gap-2.5">
            <span className="wm-info text-base text-[#1B87E6]" aria-hidden />
            <span>
              Legacy surveys from before the architecture refactor are grouped in a &apos;Default&apos;
              Project in each folder. You can leave them there or move them into new Projects.
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => setLegacyBannerDismissed(true)}
              className="text-gray-600 hover:text-gray-900 hover:underline"
            >
              Dismiss
            </button>
            <Link href="/migration" className="text-[#1B87E6] hover:underline">
              Learn how →
            </Link>
          </div>
        </div>
      )}

      <div className="border-b border-gray-200 bg-white px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <WuSelect
              data={folders}
              accessorKey={{ value: 'value', label: 'label' }}
              value={folder}
              onSelect={(v) => {
                const picked = (Array.isArray(v) ? v[0] : v) as FolderOption | undefined
                if (picked) setSelectedFolderId(picked.value)
              }}
              variant="outlined"
              className="min-w-[140px]"
            />
            <Link
              href="/lifecycle/roster"
              className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"
            >
              <span className="wm-person text-base" aria-hidden />
              {isAllFolders
                ? 'All employees (265 total)'
                : `Employee list (${employees.length} Employees)`}
            </Link>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="flex flex-wrap items-center gap-2">
              {!isAllFolders && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
                  onClick={() => setManageAccessOpen(true)}
                >
                  <span className="wm-share text-base" aria-hidden />
                  Share folder
                </button>
              )}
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
          <div
            className={cn(
              'w-full min-w-0 [&_table]:w-full [&_th]:px-3 [&_td]:px-3',
              showDefaultLegacyRow && '[&_tbody_tr:first-child]:!bg-gray-100/90',
            )}
          >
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

      <NewProjectDrawer
        open={createOpen}
        folderId={folderIdForNewProject()}
        folderLabel={folderLabelForId(folderIdForNewProject())}
        totalEmployees={employees.length || 120}
        onClose={() => setCreateOpen(false)}
        onCreated={handleProjectCreated}
      />

      <ManageAccessModal
        open={manageAccessOpen}
        folderName={folder.label}
        onOpenChange={setManageAccessOpen}
      />
    </div>
  )
}
