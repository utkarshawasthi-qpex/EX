'use client'

import dynamic from 'next/dynamic'
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ExFolder, FolderSelectOption } from '@/data/mock-folders'
import { listProjectsForFolder } from '@/data/mock-projects'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuSelect })),
  { ssr: false },
)
const WuTooltip = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuTooltip })),
  { ssr: false },
)

export type FolderOverviewRow = ExFolder & {
  label: string
  projectCount: number
}

export type FoldersOverviewProps = {
  folders: ExFolder[]
  renameNewFolksLabel?: string
  landingFolderId: string | null
  onLandingChange: (folderId: string | null) => void
  onOpenFolder: (folderId: string) => void
  onCreateFolder: () => void
  onShareFolder: (folder: FolderOverviewRow) => void
  onEditFolder: (folderId: string) => void
  onDeleteFolder: (folder: ExFolder) => void
}

function CardIconButton({
  label,
  icon,
  onClick,
  active,
  danger,
}: {
  label: string
  icon: string
  onClick: () => void
  active?: boolean
  danger?: boolean
}) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    onClick()
  }

  return (
    <WuTooltip content={label} position="top" showArrow>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={handleClick}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-lg transition-colors',
          danger
            ? 'text-gray-400 hover:bg-red-50 hover:text-red-600'
            : active
              ? 'bg-[#eef5fc] text-[#1B87E6]'
              : 'text-gray-500 hover:bg-gray-100 hover:text-[#1B87E6]',
        )}
      >
        <span className={cn(icon, 'text-base leading-none')} aria-hidden />
      </button>
    </WuTooltip>
  )
}

function CardBody({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" className="flex min-w-0 flex-1 flex-col text-left" onClick={onClick}>
      {children}
    </button>
  )
}

export function FoldersOverview({
  folders,
  renameNewFolksLabel,
  landingFolderId,
  onLandingChange,
  onOpenFolder,
  onCreateFolder,
  onShareFolder,
  onEditFolder,
  onDeleteFolder,
}: FoldersOverviewProps) {
  const rows = useMemo<FolderOverviewRow[]>(
    () =>
      folders.map((folder) => ({
        ...folder,
        label:
          folder.id === 'new-folks' && renameNewFolksLabel
            ? renameNewFolksLabel
            : folder.name,
        projectCount: listProjectsForFolder(folder.id).length,
      })),
    [folders, renameNewFolksLabel],
  )

  const landingOptions = useMemo<FolderSelectOption[]>(
    () => [
      { value: 'all-folders', label: 'All folders' },
      ...rows.map((row) => ({ value: row.id, label: row.label })),
    ],
    [rows],
  )

  const landingValue =
    landingOptions.find((option) => option.value === (landingFolderId ?? 'all-folders')) ??
    landingOptions[0]

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f6f8fb]">
      <div className="border-b border-gray-200/80 bg-white px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[#041f49]">All folders</h1>
            <p className="mt-1 max-w-xl text-sm text-gray-500">
              Open a folder to work inside it. If you do not set a landing page, login brings you
              here.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm text-gray-600">Default landing page</span>
              <WuSelect
                key={landingValue?.value ?? 'all-folders'}
                data={landingOptions}
                accessorKey={{ value: 'value', label: 'label' }}
                value={landingValue}
                onSelect={(v) => {
                  const picked = (Array.isArray(v) ? v[0] : v) as FolderSelectOption | undefined
                  if (!picked) return
                  onLandingChange(picked.value === 'all-folders' ? null : picked.value)
                }}
                variant="outlined"
                className="min-w-[180px]"
              />
            </div>
          </div>

          <WuButton variant="primary" onClick={onCreateFolder}>
            + Create folder
          </WuButton>
        </div>
      </div>

      <div className="flex-1 px-6 py-5">
        <p className="mb-4 text-sm text-gray-500">
          {rows.length} {rows.length === 1 ? 'folder' : 'folders'}
        </p>

        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white">
            <EmptyState
              icon="wm-folder"
              title="No folders yet"
              description="Create a folder to organize projects and employee lists."
              action={<WuButton onClick={onCreateFolder}>+ Create folder</WuButton>}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((folder) => {
              const isLanding = landingFolderId === folder.id
              return (
                <article
                  key={folder.id}
                  className={cn(
                    'flex flex-col rounded-2xl border bg-white p-4 shadow-xs transition-shadow hover:shadow-md',
                    isLanding
                      ? 'border-[#1B87E6]/40 ring-1 ring-[#1B87E6]/15'
                      : 'border-gray-200',
                  )}
                >
                  <CardBody onClick={() => onOpenFolder(folder.id)}>
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#041f49] text-white">
                        <span className="wm-folder text-xl" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <h2
                            className="truncate text-[15px] font-semibold text-[#041f49]"
                            title={folder.label}
                          >
                            {folder.label}
                          </h2>
                          {isLanding ? (
                            <span className="shrink-0 rounded-full bg-[#eef5fc] px-2 py-0.5 text-[10px] font-semibold text-[#1B87E6]">
                              Landing
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 truncate text-sm text-gray-500">
                          {folder.folderAdminName || '—'}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-gray-400">
                          {folder.employeeCount} employees · {folder.projectCount}{' '}
                          {folder.projectCount === 1 ? 'project' : 'projects'}
                        </p>
                      </div>
                    </div>
                  </CardBody>

                  <div className="mt-3 flex items-center gap-0.5 border-t border-gray-100 pt-2.5">
                    <CardIconButton
                      label="Share folder"
                      icon="wm-share"
                      onClick={() => onShareFolder(folder)}
                    />
                    <CardIconButton
                      label={isLanding ? 'Clear landing page' : 'Set as landing page'}
                      icon="wm-home"
                      active={isLanding}
                      onClick={() => onLandingChange(isLanding ? null : folder.id)}
                    />
                    <CardIconButton
                      label="Edit folder"
                      icon="wm-edit"
                      onClick={() => onEditFolder(folder.id)}
                    />
                    <div className="ml-auto">
                      <CardIconButton
                        label="Delete folder"
                        icon="wm-delete"
                        danger
                        onClick={() => onDeleteFolder(folder)}
                      />
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
