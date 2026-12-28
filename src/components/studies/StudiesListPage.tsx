'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ManageAccessModal } from '@/components/projects/ManageAccessModal'
import { NewProjectDrawer } from '@/components/projects/NewProjectDrawer'
import { CreateFolderModal } from '@/components/folders/CreateFolderModal'
import { EditFolderDrawer } from '@/components/folders/EditFolderDrawer'
import { FoldersOverview } from '@/components/folders/FoldersOverview'
import {
  DEFAULT_LEGACY_PROJECT,
  MOCK_PROJECTS,
  formatProjectCohortLabel,
  formatProjectCohortTooltip,
  formatProjectLatestActivity,
  formatProjectOwnerDisplay,
  saveCreatedProject,
  setActiveProjectId,
  type Project,
  type ProjectStatus,
} from '@/data/mock-projects'
import {
  appendFolder,
  deleteFolder,
  getFolderListVersion,
  loadFolders,
  subscribeFolders,
  toFolderSelectOptions,
  updateFolder,
  type ExFolder,
  type FolderSelectOption,
} from '@/data/mock-folders'
import {
  getSelectedFolderId,
  hasSelectedFolderPreference,
  setSelectedFolderId,
  subscribeSelectedFolder,
} from '@/lib/folderContext'
import {
  getDefaultLandingFolderId,
  getLandingStoreVersion,
  setDefaultLandingFolderId,
  subscribeDefaultLanding,
} from '@/lib/folderLanding'
import { useRosterStore } from '@/lib/rosterStore'
import { formatStudyDate, truncate } from '@/data/mock-utils'
import { cn } from '@/lib/utils'
import {
  canManageFolder,
  getCurrentUser,
  getExRole,
  isAccountAdmin,
  isProjectAdmin,
} from '@/lib/userContext'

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

type FolderOption = FolderSelectOption

function SurveyCountCell({ project }: { project: Project }) {
  const total = project.surveyCount ?? 0
  if (project.isDefaultLegacy) {
    return <span className="text-sm text-gray-700">{total} legacy</span>
  }
  const breakdown = project.surveyBreakdown
  const hasNonActive =
    !!breakdown &&
    (breakdown.draft > 0 || breakdown.pending > 0 || (breakdown.closed ?? 0) > 0)
  if (!hasNonActive || !breakdown) {
    return (
      <span className="text-sm text-gray-700">
        {total} {total === 1 ? 'survey' : 'surveys'}
      </span>
    )
  }
  const items: { key: string; label: string; className: string }[] = []
  if (breakdown.active > 0) {
    items.push({
      key: 'active',
      label: `${breakdown.active} active`,
      className: 'bg-emerald-50 text-emerald-800',
    })
  }
  if (breakdown.draft > 0) {
    items.push({
      key: 'draft',
      label: `${breakdown.draft} draft`,
      className: 'bg-gray-100 text-gray-700',
    })
  }
  if (breakdown.pending > 0) {
    items.push({
      key: 'pending',
      label: `${breakdown.pending} pending`,
      className: 'bg-amber-50 text-amber-900',
    })
  }
  if (breakdown.closed && breakdown.closed > 0) {
    items.push({
      key: 'closed',
      label: `${breakdown.closed} closed`,
      className: 'bg-slate-100 text-slate-700',
    })
  }
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((chip) => (
        <span
          key={chip.key}
          className={cn(
            'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight',
            chip.className,
          )}
        >
          {chip.label}
        </span>
      ))}
    </span>
  )
}

const ACTIVITY_TONE: Record<
  ReturnType<typeof formatProjectLatestActivity>['tone'],
  string
> = {
  amber: 'text-amber-800',
  blue: 'text-blue-800',
  green: 'text-emerald-800',
  gray: 'text-gray-700',
}

function LatestActivityCell({ project }: { project: Project }) {
  const activity = formatProjectLatestActivity(project)
  return (
    <div className="min-w-0 leading-tight">
      <div className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
        {activity.dimension}
      </div>
      <div className={cn('truncate text-sm', ACTIVITY_TONE[activity.tone])}>{activity.value}</div>
    </div>
  )
}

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
      className="min-w-[96px] max-w-[112px]"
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
  const [user, setUser] = useState(() => getCurrentUser())
  const exRole = getExRole(user)
  const accountAdmin = isAccountAdmin(user)
  const folderManager = canManageFolder(user)
  const projectAdmin = isProjectAdmin(user)

  const selectedFolderId = useSyncExternalStore(
    subscribeSelectedFolder,
    getSelectedFolderId,
    () => 'new-folks',
  )

  const folderRevision = useSyncExternalStore(
    subscribeFolders,
    getFolderListVersion,
    () => 0,
  )

  const landingRevision = useSyncExternalStore(
    subscribeDefaultLanding,
    getLandingStoreVersion,
    () => 0,
  )

  const landingFolderId = useMemo(() => {
    const stored = getDefaultLandingFolderId()
    if (!stored) return null
    return loadFolders().some((folder) => folder.id === stored) ? stored : null
  }, [folderRevision, landingRevision])

  const folders = useMemo(() => {
    const stored = loadFolders()
    const folderOptions = toFolderSelectOptions(stored, {
      renameNewFolksLabel: setup.folderName,
    })
    // Folder Admins see their assigned folder plus folders they administer.
    if (exRole === 'Folder Admin') {
      const allowedIds = new Set(
        stored
          .filter(
            (item) =>
              item.id === user.folderId || item.folderAdminName === user.name,
          )
          .map((item) => item.id),
      )
      return folderOptions.filter((item) => allowedIds.has(item.value))
    }
    // Account Admins use All folders as a dedicated page, not a dropdown option.
    if (exRole === 'Account Admin') {
      return folderOptions
    }
    return [...folderOptions, { value: 'all-folders', label: 'All folders' }]
  }, [setup.folderName, exRole, user.folderId, user.name, folderRevision])

  const folder = useMemo<FolderOption>(() => {
    if (selectedFolderId === 'all-folders') {
      return { value: 'all-folders', label: 'All folders' }
    }
    return folders.find((item) => item.value === selectedFolderId) ?? folders[0]
  }, [folders, selectedFolderId])

  const [projects, setProjects] = useState<Project[]>(MOCK_PROJECTS)
  const [createOpen, setCreateOpen] = useState(false)
  const [createFolderOpen, setCreateFolderOpen] = useState(false)
  const [editFolderOpen, setEditFolderOpen] = useState(false)
  const [manageAccessOpen, setManageAccessOpen] = useState(false)
  const [shareFolderName, setShareFolderName] = useState('New folks')
  const [editFolderId, setEditFolderId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ExFolder | null>(null)
  const [hasLegacySurveys] = useState(true)
  const [legacyBannerDismissed, setLegacyBannerDismissed] = useState(false)
  const [migrationBannerDismissed, setMigrationBannerDismissed] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    setLegacyBannerDismissed(window.localStorage.getItem('ex_legacy_banner_dismissed') === '1')
    setMigrationBannerDismissed(
      window.localStorage.getItem('ex_migration_banner_dismissed') === '1',
    )
  }, [])

  const realFolderCount = useMemo(
    () => folders.filter((f) => f.value !== 'all-folders').length,
    [folders],
  )

  useEffect(() => {
    setUser(getCurrentUser())
  }, [])

  useEffect(() => {
    // Project Admins land in their project workspace, not the folder projects list.
    if (projectAdmin && user.projectId) {
      router.replace(`/lifecycle/projects/${user.projectId}`)
    }
  }, [projectAdmin, user.projectId, router])

  useEffect(() => {
    // Hydrate any session-created projects so returning to /lifecycle keeps them visible.
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const folderParam = params.get('folder')
    if (folderParam === 'acme') {
      setSelectedFolderId('new-folks')
    } else if (folderParam === 'all-folders' && accountAdmin) {
      setSelectedFolderId('all-folders')
    } else if (accountAdmin && folderParam && loadFolders().some((item) => item.id === folderParam)) {
      setSelectedFolderId(folderParam)
    } else if (accountAdmin && !folderParam) {
      const current = getSelectedFolderId()
      const currentIsValid =
        current === 'all-folders' || loadFolders().some((item) => item.id === current)
      if (!hasSelectedFolderPreference() || !currentIsValid) {
        const landing = getDefaultLandingFolderId()
        if (landing && loadFolders().some((item) => item.id === landing)) {
          setSelectedFolderId(landing)
        } else {
          setSelectedFolderId('all-folders')
        }
      }
    } else if (exRole === 'Folder Admin' && user.folderId) {
      const current = getSelectedFolderId()
      const canSeeCurrent = loadFolders().some(
        (item) =>
          item.id === current &&
          (item.id === user.folderId || item.folderAdminName === user.name),
      )
      if (!canSeeCurrent) {
        setSelectedFolderId(user.folderId)
      }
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
  }, [accountAdmin, exRole, user.folderId, user.name])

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

  function handleFolderCreated(folder: ExFolder, shareAfterCreate = false) {
    appendFolder(folder)
    setCreateFolderOpen(false)
    showToast({ variant: 'success', message: 'Folder created' })
    if (!(accountAdmin && getSelectedFolderId() === 'all-folders')) {
      setSelectedFolderId(folder.id)
    }
    if (shareAfterCreate) {
      setShareFolderName(folder.name)
      setManageAccessOpen(true)
    }
  }

  function handleFolderSaved(folder: ExFolder) {
    updateFolder(folder.id, folder)
  }

  function handleFolderDeleted(folderId: string) {
    deleteFolder(folderId)
    if (getDefaultLandingFolderId() === folderId) {
      setDefaultLandingFolderId(null)
    }
    if (getSelectedFolderId() === folderId) {
      setSelectedFolderId(accountAdmin ? 'all-folders' : 'new-folks')
    }
    setDeleteTarget(null)
    setEditFolderId(null)
    setEditFolderOpen(false)
  }

  function handleLandingChange(folderId: string | null) {
    setDefaultLandingFolderId(folderId)
    if (!folderId) {
      showToast({
        variant: 'success',
        message: 'You will land on All folders after login.',
      })
      return
    }
    const label =
      folders.find((item) => item.value === folderId)?.label ??
      loadFolders().find((item) => item.id === folderId)?.name ??
      'folder'
    showToast({
      variant: 'success',
      message: `Landing page set to ${label}.`,
    })
  }

  function openFolder(folderId: string) {
    setSelectedFolderId(folderId)
    router.replace('/lifecycle')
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
        size: isAllFolders ? 280 : 320,
        minSize: 220,
        cell: ({ row }) => {
          const created =
            row.original.createdLabel ?? formatStudyDate(row.original.createdAt)
          const tooltip = [row.original.name, row.original.description, `Created ${created}`]
            .filter(Boolean)
            .join('\n')
          return (
            <button
              type="button"
              className="block min-w-0 max-w-full text-left"
              title={tooltip}
              onClick={() => openProject(row.original)}
            >
              <span
                className={cn(
                  'flex min-w-0 items-center gap-1.5 truncate hover:underline',
                  row.original.isDefaultLegacy
                    ? 'font-medium text-gray-700'
                    : 'font-normal text-blue-700',
                )}
              >
                <span className="truncate">{row.original.name}</span>
                {row.original.isDefaultLegacy ? (
                  <span className="shrink-0 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600">
                    Legacy
                  </span>
                ) : null}
              </span>
              {row.original.description ? (
                <span className="mt-0.5 block text-xs text-gray-500" title={row.original.description}>
                  {truncate(row.original.description, 80)}
                </span>
              ) : null}
            </button>
          )
        },
      },
      ...folderCol,
      {
        accessorKey: 'owner',
        header: 'Owner',
        size: 140,
        minSize: 120,
        cell: ({ row }) => (
          <span className="text-sm text-gray-700">{formatProjectOwnerDisplay(row.original)}</span>
        ),
      },
      {
        accessorKey: 'cohortLabel',
        header: 'Cohort',
        size: 120,
        minSize: 100,
        cell: ({ row }) => (
          <span
            className="text-sm text-gray-700"
            title={formatProjectCohortTooltip(row.original)}
          >
            {formatProjectCohortLabel(row.original)}
          </span>
        ),
      },
      {
        accessorKey: 'surveyCount',
        header: 'Surveys',
        size: 130,
        minSize: 110,
        cell: ({ row }) => <SurveyCountCell project={row.original} />,
      },
      {
        accessorKey: 'latestActivity',
        header: 'Latest activity',
        size: 130,
        minSize: 110,
        cell: ({ row }) => <LatestActivityCell project={row.original} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 112,
        minSize: 100,
        maxSize: 120,
        cell: ({ row }) => (
          <div className="min-w-0 pr-1">
            <ProjectStatusSelect status={row.original.status} />
          </div>
        ),
      },
      {
        accessorKey: 'id',
        id: 'actions',
        header: 'Actions',
        size: 160,
        minSize: 140,
        maxSize: 180,
        cellAlign: 'right',
        headerAlign: 'right',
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
    <div
      className={
        accountAdmin && isAllFolders
          ? 'flex min-h-full flex-col bg-[#f6f8fb] pt-4'
          : 'flex min-h-full flex-col bg-white pt-5'
      }
    >
      {accountAdmin && realFolderCount >= 3 && !migrationBannerDismissed && (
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
              onClick={() => {
                setMigrationBannerDismissed(true)
                window.localStorage.setItem('ex_migration_banner_dismissed', '1')
              }}
              className="text-white/80 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {hasLegacySurveys && !legacyBannerDismissed && !(accountAdmin && isAllFolders) && (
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
              onClick={() => {
                setLegacyBannerDismissed(true)
                window.localStorage.setItem('ex_legacy_banner_dismissed', '1')
              }}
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

      {accountAdmin && isAllFolders ? (
        <FoldersOverview
          folders={loadFolders()}
          renameNewFolksLabel={setup.folderName}
          landingFolderId={landingFolderId}
          onLandingChange={handleLandingChange}
          onOpenFolder={openFolder}
          onCreateFolder={() => setCreateFolderOpen(true)}
          onShareFolder={(picked) => {
            setShareFolderName(picked.label)
            setManageAccessOpen(true)
          }}
          onEditFolder={(folderId) => {
            setEditFolderId(folderId)
            setEditFolderOpen(true)
          }}
          onDeleteFolder={setDeleteTarget}
        />
      ) : (
        <>
          <div className="border-b border-gray-200 bg-white px-6 py-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex flex-col gap-1">
                  {folders.length > 1 ? (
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
                  ) : (
                    <span className="rounded border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm font-medium text-gray-800">
                      {folder.label}
                    </span>
                  )}
                  {folderManager && !accountAdmin && (
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <button
                        type="button"
                        className="text-blue-700 hover:underline"
                        onClick={() => setCreateFolderOpen(true)}
                      >
                        + Create folder
                      </button>
                      <button
                        type="button"
                        className="text-blue-700 hover:underline"
                        onClick={() => {
                          setEditFolderId(folder.value)
                          setEditFolderOpen(true)
                        }}
                      >
                        Edit current folder
                      </button>
                    </div>
                  )}
                </div>
                {folderManager && (
                  <Link
                    href="/lifecycle/roster"
                    className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"
                  >
                    <span className="wm-person text-base" aria-hidden />
                    {`Employee list (${employees.length} Employees)`}
                  </Link>
                )}
              </div>

              <div className="flex flex-col items-end gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  {folderManager && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
                      onClick={() => {
                        setShareFolderName(folder.label)
                        setManageAccessOpen(true)
                      }}
                    >
                      <span className="wm-share text-base" aria-hidden />
                      Share folder
                    </button>
                  )}
                  {folderManager && (
                    <WuButton variant="primary" onClick={() => setCreateOpen(true)}>
                      + New project
                    </WuButton>
                  )}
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
                  'w-full min-w-0 overflow-x-hidden [&_table]:w-full [&_th]:px-2 [&_td]:px-2',
                  showDefaultLegacyRow &&
                    '[&_tbody_tr:first-child]:!bg-gray-100/90 [&_tbody_tr:first-child]:text-gray-600 [&_tbody_tr:first-child+tr]:border-t-2 [&_tbody_tr:first-child+tr]:border-gray-200',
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
        </>
      )}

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
        folderName={shareFolderName}
        onOpenChange={setManageAccessOpen}
      />

      <CreateFolderModal
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        onCreated={handleFolderCreated}
      />

      <EditFolderDrawer
        open={editFolderOpen}
        folderId={editFolderId ?? (isAllFolders ? null : folder.value)}
        onClose={() => {
          setEditFolderOpen(false)
          setEditFolderId(null)
        }}
        onSave={handleFolderSaved}
        onDeleted={handleFolderDeleted}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete folder"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}? Projects stay in this prototype, but the folder is removed from the list.`
            : 'Delete this folder?'
        }
        confirmLabel="Delete folder"
        variant="critical"
        onConfirm={() => {
          if (!deleteTarget) return
          handleFolderDeleted(deleteTarget.id)
          showToast({ variant: 'success', message: 'Folder deleted' })
        }}
      />
    </div>
  )
}
