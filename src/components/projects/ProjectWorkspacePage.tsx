'use client'

import dynamic from 'next/dynamic'
import { format } from 'date-fns'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import type { IWuTabItem, IWuTableColumnDef } from '@npm-questionpro/wick-ui-lib'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { CreateSurveyModal } from '@/components/modules/lifecycle/CreateSurveyModal'
import { PageCard } from '@/components/shared/PageCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { TablePagination } from '@/components/ui/TablePagination'
import { ProjectPolicyForm } from '@/components/projects/ProjectPolicyForm'
import {
  canProjectOwnerCreateSurvey,
  getProjectById,
  saveCreatedProject,
  setActiveProjectId,
  type Project,
  type ProjectPolicy,
  type ProjectStatus,
} from '@/data/mock-projects'
import { getSurveys } from '@/lib/mockDb'
import type { LifecycleSurvey, SurveyStatus, SurveyType } from '@/types'
import {
  canManageFolder,
  getCurrentUser,
  isProjectAdmin,
} from '@/lib/userContext'
import { ApprovalStatusBadge } from '@/components/shared/ApprovalStatusBadge'
import Link from 'next/link'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuInput })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuSelect })),
  { ssr: false },
)
const WuDataTable = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuDataTable })),
  { ssr: false },
)
const WuChip = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuChip })),
  { ssr: false },
)
const WuMenu = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuMenu })),
  { ssr: false },
)
const WuMenuItem = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuMenuItem })),
  { ssr: false },
)
const WuLoader = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuLoader })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)
const WuTab = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTab })),
  { ssr: false },
)
const WuTextarea = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTextarea })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuFormGroup })),
  { ssr: false },
)

const PAGE_SIZE = 10

type StatusFilterOption = {
  value: SurveyStatus | 'all'
  label: string
}

type ChipStyle = Partial<{
  variant: 'primary' | 'secondary'
  color: 'success' | 'warning' | 'danger'
}>

const STATUS_OPTIONS: StatusFilterOption[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending approval' },
  { value: 'changes_requested', label: 'Changes requested' },
  { value: 'approved', label: 'Approved' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived' },
]

const PROJECT_STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]

const SURVEY_TYPE_LABELS: Record<SurveyType, string> = {
  onboarding: 'Onboarding',
  exit: 'Exit',
  pulse: 'Pulse',
  engagement: 'Engagement',
  lifecycle: 'Lifecycle',
  '360': '360',
}

function TypeChip({ type }: { type: SurveyType }) {
  const chipStyles = {
    onboarding: { variant: 'primary' },
    exit: { variant: 'primary', color: 'danger' },
    pulse: { variant: 'secondary' },
    engagement: { variant: 'primary', color: 'success' },
    lifecycle: { variant: 'primary' },
    '360': { variant: 'secondary' },
  } satisfies Record<SurveyType, ChipStyle>

  return (
    <WuChip size="sm" shape="rounded" {...chipStyles[type]}>
      {SURVEY_TYPE_LABELS[type]}
    </WuChip>
  )
}

function StatusChip({ status }: { status: SurveyStatus }) {
  return <ApprovalStatusBadge status={status} />
}

function ResponseRate({ rate, status }: { rate?: number; status?: SurveyStatus }) {
  if (status === 'draft' || status === 'pending_approval') {
    return (
      <WuText size="sm" as="span" className="text-gray-400">
        —
      </WuText>
    )
  }
  const value = rate ?? 0
  return (
    <div className="flex min-w-32 items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-blue-600" style={{ width: `${value}%` }} />
      </div>
      <WuText size="sm" as="span" className="min-w-10 text-right text-gray-700">
        {value}%
      </WuText>
    </div>
  )
}

function SurveysTab({ project }: { project: Project }) {
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>(STATUS_OPTIONS[0])
  const [page, setPage] = useState(1)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [surveys, setSurveys] = useState<LifecycleSurvey[]>(() =>
    getSurveys({ projectId: project.id }).length > 0
      ? getSurveys({ projectId: project.id })
      : getSurveys(),
  )
  const canCreate = canProjectOwnerCreateSurvey(project)
  const atLimit =
    project.policy.limitSurveys &&
    project.policy.maxSurveys != null &&
    surveys.length >= project.policy.maxSurveys

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 250)
    return () => window.clearTimeout(timer)
  }, [project.id])

  function openCreate() {
    if (!canCreate) {
      showToast({
        variant: 'error',
        message: 'This project only allows using assigned templates — create is disabled.',
      })
      return
    }
    if (atLimit) {
      showToast({
        variant: 'error',
        message: `This project is limited to ${project.policy.maxSurveys} surveys.`,
      })
      return
    }
    setIsCreateModalOpen(true)
  }

  const filteredSurveys = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return surveys.filter((survey) => {
      const matchesSearch =
        normalizedSearch.length === 0 || survey.title.toLowerCase().includes(normalizedSearch)
      const matchesStatus =
        statusFilter.value === 'all' || survey.status === statusFilter.value
      return matchesSearch && matchesStatus
    })
  }, [search, statusFilter.value, surveys])

  const pagedSurveys = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredSurveys.slice(start, start + PAGE_SIZE)
  }, [filteredSurveys, page])

  const columns: IWuTableColumnDef<LifecycleSurvey>[] = [
    {
      accessorKey: 'title',
      header: 'Name',
      cell: ({ row }) => (
        <button
          type="button"
          className="font-medium text-blue-700 hover:underline"
          onClick={() => router.push(`/lifecycle/surveys/${row.original.id}/edit`)}
        >
          {row.original.title}
        </button>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => <TypeChip type={row.original.type} />,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
    {
      accessorKey: 'responseCount',
      header: 'Responses',
      cellAlign: 'right',
      headerAlign: 'right',
      cell: ({ row }) => row.original.responseCount.toLocaleString(),
    },
    {
      accessorKey: 'responseRate',
      header: 'Response Rate',
      cell: ({ row }) => (
        <ResponseRate rate={row.original.responseRate} status={row.original.status} />
      ),
    },
    {
      accessorKey: 'updatedAt',
      header: 'Last Updated',
      cell: ({ row }) => format(new Date(row.original.updatedAt), 'MMM d, yyyy'),
    },
    {
      accessorKey: 'id',
      id: 'actions',
      header: 'Actions',
      cellAlign: 'right',
      headerAlign: 'right',
      cell: ({ row }) => (
        <WuMenu
          Trigger={
            <button
              type="button"
              className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100"
              aria-label={`Actions for ${row.original.title}`}
            >
              ...
            </button>
          }
          align="end"
        >
          <WuMenuItem
            onSelect={() => router.push(`/lifecycle/surveys/${row.original.id}/edit`)}
          >
            Edit
          </WuMenuItem>
          <WuMenuItem onSelect={() => undefined}>Duplicate</WuMenuItem>
          <WuMenuItem onSelect={() => undefined}>Archive</WuMenuItem>
        </WuMenu>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <WuInput
            type="search"
            variant="outlined"
            placeholder="Search surveys..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="min-w-80"
          />
          <WuSelect
            data={STATUS_OPTIONS}
            accessorKey={{ value: 'value', label: 'label' }}
            value={statusFilter}
            onSelect={(value) => {
              const selected = value as StatusFilterOption | StatusFilterOption[]
              const next = Array.isArray(selected) ? selected[0] : selected
              setStatusFilter(next ?? STATUS_OPTIONS[0])
              setPage(1)
            }}
            variant="outlined"
            className="min-w-40"
          />
        </div>
        <WuButton variant="primary" onClick={openCreate}>
          Create Survey
        </WuButton>
      </div>

      {!canCreate && (
        <WuText size="sm" as="p" className="text-amber-700">
          Authoring mode: use allowed templates only. Project owners cannot create new surveys here.
        </WuText>
      )}
      {project.policy.requireApproval && (
        <WuText size="sm" as="p" className="text-gray-500">
          Survey approval is required. Approver: {project.policy.approverName ?? 'Not set'} (set by
          Folder Admin).{' '}
          <Link href="/approvals" className="font-medium text-[#1B87E6] hover:underline">
            View approval queue →
          </Link>
        </WuText>
      )}

      <CreateSurveyModal
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onCreateSurvey={(survey) => {
          setSurveys((current) => [survey, ...current])
          setPage(1)
          setStatusFilter(STATUS_OPTIONS[0])
          setSearch('')
        }}
      />

      <PageCard>
        {isLoading ? (
          <div className="flex min-h-72 items-center justify-center">
            <WuLoader size="lg" message="Loading surveys..." />
          </div>
        ) : filteredSurveys.length === 0 ? (
          <EmptyState
            icon="wm-format-list-bulleted"
            title="No surveys yet"
            description={
              canCreate
                ? 'Create a survey for this project.'
                : 'Ask your Folder Admin to allow create, or use an assigned template when available.'
            }
            action={
              canCreate ? (
                <WuButton variant="primary" onClick={openCreate}>
                  Create Survey
                </WuButton>
              ) : undefined
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            <WuDataTable
              data={pagedSurveys as unknown[]}
              columns={columns as unknown as IWuTableColumnDef<unknown>[]}
              variant="striped"
              size="default"
              tableLayout="auto"
            />
            <TablePagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filteredSurveys.length}
              onPageChange={setPage}
            />
          </div>
        )}
      </PageCard>
    </div>
  )
}

function ProjectSettingsTab({
  project,
  onChange,
}: {
  project: Project
  onChange: (project: Project) => void
}) {
  const { showToast } = useWuShowToast()
  const folderManager = canManageFolder()
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const [status, setStatus] = useState(
    PROJECT_STATUS_OPTIONS.find((option) => option.value === project.status) ??
      PROJECT_STATUS_OPTIONS[0],
  )
  const [policy, setPolicy] = useState<ProjectPolicy>(project.policy)

  useEffect(() => {
    setName(project.name)
    setDescription(project.description)
    setStatus(
      PROJECT_STATUS_OPTIONS.find((option) => option.value === project.status) ??
        PROJECT_STATUS_OPTIONS[0],
    )
    setPolicy(project.policy)
  }, [project])

  return (
    <div className="flex flex-col gap-4 pt-4">
      <PageCard className="max-w-3xl">
        <div className="flex flex-col gap-4">
          {!folderManager && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              You are a Project Admin. Folder Admin policy below is read-only. You can update project
              name, description, and status.
            </div>
          )}
          <WuText size="sm" as="p" className="font-medium text-gray-800">
            Basics
          </WuText>
          <WuFormGroup
            Label="Project name"
            Input={
              <WuInput
                variant="outlined"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            }
          />
          <WuFormGroup
            Label="Description"
            Input={
              <WuTextarea
                variant="outlined"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
              />
            }
          />
          <WuFormGroup
            Label="Status"
            Input={
              <WuSelect
                data={PROJECT_STATUS_OPTIONS}
                accessorKey={{ value: 'value', label: 'label' }}
                value={status}
                onSelect={(value) => {
                  const selected = value as
                    | (typeof PROJECT_STATUS_OPTIONS)[number]
                    | (typeof PROJECT_STATUS_OPTIONS)[number][]
                  const next = Array.isArray(selected) ? selected[0] : selected
                  setStatus(next ?? PROJECT_STATUS_OPTIONS[0])
                }}
                variant="outlined"
                className="min-w-40"
              />
            }
          />

          <div className="border-t border-gray-100 pt-4">
            {folderManager ? (
              <ProjectPolicyForm
                folderId={project.folderId}
                projectId={project.id}
                policy={policy}
                onChange={setPolicy}
              />
            ) : (
              <div className="rounded-md border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                <p className="font-medium text-gray-900">Folder Admin policy (read-only)</p>
                <dl className="mt-3 grid grid-cols-[140px_1fr] gap-y-1.5 text-xs">
                  <dt className="text-gray-500">Owner</dt>
                  <dd>{policy.ownerName || '—'}</dd>
                  <dt className="text-gray-500">Authoring</dt>
                  <dd>{policy.authoringMode}</dd>
                  <dt className="text-gray-500">Approval</dt>
                  <dd>
                    {policy.requireApproval
                      ? `Required — ${policy.approverName ?? 'Approver TBD'}`
                      : 'Not required'}
                  </dd>
                  <dt className="text-gray-500">Raw responses</dt>
                  <dd>{policy.canSeeRawResponses ? 'Allowed' : 'Hidden'}</dd>
                  <dt className="text-gray-500">Send audience</dt>
                  <dd>{policy.sendAudience}</dd>
                  <dt className="text-gray-500">Distribution</dt>
                  <dd>
                    {policy.distributionMode === 'assigned_only'
                      ? 'Assigned templates only'
                      : 'Browse and create templates'}
                  </dd>
                  <dt className="text-gray-500">Survey limit</dt>
                  <dd>
                    {policy.limitSurveys
                      ? `Max ${policy.maxSurveys ?? '—'}`
                      : 'No limit'}
                  </dd>
                </dl>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <WuButton
              variant="primary"
              onClick={() => {
                const nextName = name.trim()
                if (!nextName) {
                  showToast({ variant: 'error', message: 'Project name is required.' })
                  return
                }
                if (folderManager) {
                  if (!policy.ownerEmployeeId) {
                    showToast({
                      variant: 'error',
                      message: 'Select a project owner from the employee list.',
                    })
                    return
                  }
                  if (policy.requireApproval && !policy.approverEmployeeId) {
                    showToast({
                      variant: 'error',
                      message: 'Select an approver from the employee list.',
                    })
                    return
                  }
                }
                const next: Project = {
                  ...project,
                  name: nextName,
                  description: description.trim(),
                  owner: folderManager ? policy.ownerName : project.owner,
                  status: status.value,
                  updatedAt: format(new Date(), 'yyyy-MM-dd'),
                  policy: folderManager ? policy : project.policy,
                }
                saveCreatedProject(next)
                onChange(next)
                showToast({ variant: 'success', message: 'Project settings saved' })
              }}
            >
              Save settings
            </WuButton>
          </div>
        </div>
      </PageCard>
    </div>
  )
}

export function ProjectWorkspacePage({ projectId }: { projectId: string }) {
  const router = useRouter()
  const seed = getProjectById(projectId)
  const [project, setProject] = useState<Project | null>(seed ?? null)
  const [tab, setTab] = useState('surveys')
  const [user] = useState(() => getCurrentUser())
  const projectAdmin = isProjectAdmin(user)
  const folderManager = canManageFolder(user)

  useEffect(() => {
    const next = getProjectById(projectId) ?? null
    setProject(next)
    if (next) setActiveProjectId(next.id)
  }, [projectId])

  useEffect(() => {
    // Project Admins may only open their assigned project.
    if (projectAdmin && user.projectId && user.projectId !== projectId) {
      router.replace(`/lifecycle/projects/${user.projectId}`)
    }
  }, [projectAdmin, user.projectId, projectId, router])

  const tabs: IWuTabItem[] = useMemo(() => {
    if (!project) return []
    return [
      {
        value: 'surveys',
        Trigger: 'Surveys',
        Content: <SurveysTab project={project} />,
      },
      {
        value: 'settings',
        Trigger: 'Project settings',
        Content: <ProjectSettingsTab project={project} onChange={setProject} />,
      },
    ]
  }, [project])

  if (!project) {
    return (
      <div className="flex min-h-full items-center justify-center p-8">
        <EmptyState
          icon="wm-folder"
          title="Project not found"
          description="This project may have been removed or the link is invalid."
          action={
            <WuButton variant="primary" onClick={() => router.push('/lifecycle')}>
              Back to projects
            </WuButton>
          }
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col bg-white">
      <div className="border-b border-gray-200 px-6 pt-5 pb-0">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <WuText size="sm" as="p" className="text-gray-500">
              Project
            </WuText>
            <h1 className="mt-1 truncate text-xl font-semibold text-gray-900">{project.name}</h1>
            {project.description ? (
              <WuText size="sm" as="p" className="mt-1 max-w-3xl text-gray-500">
                {project.description}
              </WuText>
            ) : null}
          </div>
          {folderManager ? (
            <WuButton variant="secondary" onClick={() => router.push('/lifecycle')}>
              All projects
            </WuButton>
          ) : (
            <WuButton
              variant="secondary"
              onClick={() => router.push('/login')}
            >
              Switch role
            </WuButton>
          )}
        </div>
        <WuTab
          items={tabs}
          value={tab}
          onValueChange={(value) => setTab(String(value))}
        />
      </div>
    </div>
  )
}
