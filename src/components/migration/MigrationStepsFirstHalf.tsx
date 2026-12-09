'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  BRANDING_VARIANTS,
  CAPABILITY_DIFF_ROWS,
  EMAIL_TEMPLATE_CONFLICTS,
  EMPLOYEE_CONFLICT_ROWS,
  MIGRATION_FOLDERS,
  type BrandingVariant,
  type EmployeeConflictWinner,
  type MigrationPathChoice,
} from '@/data/mock-migration'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuInput })),
  { ssr: false },
)

/* -------------------------------------------------------------------------- */
/* Screen 0 — Welcome / Overview                                               */
/* -------------------------------------------------------------------------- */

export function MigrationWelcomeScreen() {
  const paths = [
    {
      icon: 'wm-merge-type',
      title: 'Consolidate',
      description:
        'Merge folders into one, with Projects for access control. Best for: companies using folders only for team-level isolation.',
    },
    {
      icon: 'wm-folder-copy',
      title: 'Keep separate',
      description:
        'Leave each folder as-is, just add the Project layer under each. Best for: isolated business units with different HR systems.',
    },
    {
      icon: 'wm-tune',
      title: 'Hybrid',
      description: 'Mix of both. Choose per folder.',
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1B87E6]">
          <span className="wm-auto-awesome text-sm" aria-hidden />
          CSM-guided architecture upgrade
        </span>
        <h1 className="mt-3 text-2xl font-bold text-[#041f49]">
          Migrate to the new architecture
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          A guided walkthrough to move your folders into the new Projects model. Zero data loss.
          30-day rollback. Takes about 15 minutes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {paths.map((item) => (
          <div
            key={item.title}
            className="flex flex-col rounded-lg border border-gray-200 bg-white p-5 shadow-xs"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 text-[#1B87E6]">
              <span className={`${item.icon} text-xl`} aria-hidden />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[#041f49]">{item.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">{item.description}</p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
        <span className="wm-verified-user mt-0.5 text-lg text-[#041f49]" aria-hidden />
        <p className="leading-relaxed">
          This migration is reversible for 30 days. All surveys, responses, dashboards, action
          plans, email history, user authentication, API tokens, and integrations are preserved.
        </p>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Screen 1 — Analysis                                                         */
/* -------------------------------------------------------------------------- */

export function MigrationAnalysisScreen() {
  const stats = [
    { label: 'Total folders', value: '5', sub: '3 legacy + 2 active' },
    { label: 'Unique employees (across all folders)', value: '2,620', sub: 'Canonical deduplicated headcount' },
    {
      label: 'Duplicate employee records',
      value: '600',
      sub: '420 Eng + 180 Sales duplicated in HR Admin',
      highlight: true,
    },
    { label: 'Admin accounts to reconcile', value: '3', sub: 'Priya, Rajesh, Vikram' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Your current state</h1>
        <p className="mt-1 text-sm text-gray-600">
          Before you choose a path, here&apos;s what your account looks like today.
        </p>
      </div>

      {/* 4 metric tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((tile) => (
          <div
            key={tile.label}
            className={cn(
              'rounded-lg border p-4 shadow-xs',
              tile.highlight
                ? 'border-amber-200 bg-amber-50/50'
                : 'border-gray-200 bg-white',
            )}
          >
            <div className="text-xs font-medium text-gray-500">{tile.label}</div>
            <div
              className={cn(
                'mt-2 text-2xl font-bold tabular-nums',
                tile.highlight ? 'text-amber-800' : 'text-[#041f49]',
              )}
            >
              {tile.value}
            </div>
            <div className="mt-1 text-xs text-gray-500">{tile.sub}</div>
          </div>
        ))}
      </div>

      {/* Your folders table */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#041f49]">Your folders</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-5 py-2.5">Folder</th>
                <th className="px-5 py-2.5 text-right">Employees</th>
                <th className="px-5 py-2.5">Folder Admin</th>
                <th className="px-5 py-2.5">Surveys</th>
                <th className="px-5 py-2.5">Duplication status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {MIGRATION_FOLDERS.map((folder) => (
                <tr key={folder.id} className="hover:bg-gray-50/60">
                  <td className="px-5 py-3 font-medium text-gray-900">{folder.name}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-gray-700">
                    {folder.employees.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-gray-700">{folder.folderAdmin}</td>
                  <td className="px-5 py-3 text-gray-700">
                    <span className="font-medium tabular-nums">{folder.surveyCount}</span>
                    <span className="ml-1.5 text-xs text-gray-500">
                      ({folder.surveys.join(', ')})
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {folder.isCanonical ? (
                      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#1B87E6]">
                        {folder.duplicationStatus}
                      </span>
                    ) : folder.isLegacyDuplicate ? (
                      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        {folder.duplicationStatus}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendation callout */}
      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-[#041f49]">
        <span className="wm-lightbulb mt-0.5 text-lg text-[#1B87E6]" aria-hidden />
        <p className="leading-relaxed">
          <strong>Our recommendation:</strong> Consolidate the three legacy folders (Engineering,
          Sales, HR Admin) into one. This will eliminate 600 duplicate records and let each team
          keep isolated survey access via Projects. Keep New folks and CA-500 separate.
        </p>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Screen 2 — Path selection                                                   */
/* -------------------------------------------------------------------------- */

export type PathSelectionProps = {
  folderPaths: Record<string, MigrationPathChoice>
  onChangePath: (folderId: string, path: MigrationPathChoice) => void
  mergedFolderName: string
  onChangeMergedFolderName: (name: string) => void
}

export function MigrationPathSelectionScreen({
  folderPaths,
  onChangePath,
  mergedFolderName,
  onChangeMergedFolderName,
}: PathSelectionProps) {
  const consolidatedCount = MIGRATION_FOLDERS.filter(
    (f) => folderPaths[f.id] === 'consolidate',
  ).length
  const keptSeparateNames = MIGRATION_FOLDERS.filter(
    (f) => folderPaths[f.id] === 'keep_separate',
  ).map((f) => f.name)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Choose a path for each folder</h1>
        <p className="mt-1 text-sm text-gray-600">
          You can pick Consolidate, Keep separate, or Hybrid per folder.
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <th className="px-5 py-3">Folder</th>
                <th className="px-5 py-3 text-right">Employees</th>
                <th className="px-5 py-3">Path choice</th>
                <th className="px-5 py-3">Target folder</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {MIGRATION_FOLDERS.map((folder) => {
                const choice = folderPaths[folder.id] ?? folder.defaultPath
                return (
                  <tr key={folder.id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-gray-900">{folder.name}</div>
                      {folder.isCanonical && choice === 'consolidate' && (
                        <span className="mt-0.5 inline-block text-xs text-[#1B87E6]">
                          Canonical employee directory
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-gray-700">
                      {folder.employees.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={choice}
                        onChange={(e) =>
                          onChangePath(folder.id, e.target.value as MigrationPathChoice)
                        }
                        aria-label={`Path choice for ${folder.name}`}
                        className="h-9 w-56 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                      >
                        <option value="consolidate">Consolidate into...</option>
                        <option value="keep_separate">Keep separate</option>
                        <option value="exclude">Exclude from migration</option>
                      </select>
                    </td>
                    <td className="px-5 py-3.5">
                      {choice === 'consolidate' ? (
                        <select
                          value="new-merged"
                          onChange={() => undefined}
                          aria-label={`Target folder for ${folder.name}`}
                          className="h-9 w-56 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                        >
                          <option value="new-merged">
                            New merged folder ({mergedFolderName || 'Acme Inc.'})
                          </option>
                        </select>
                      ) : (
                        <span className="text-xs text-gray-400">
                          {choice === 'keep_separate' ? 'Stays as standalone folder' : 'Excluded'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {consolidatedCount > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-xs">
          <label className="block text-sm font-medium text-gray-800">Merged folder name</label>
          <p className="mt-0.5 text-xs text-gray-500">
            This will be the name of the consolidated folder containing the merged directory and
            Projects.
          </p>
          <div className="mt-2.5 max-w-md">
            <WuInput
              variant="outlined"
              value={mergedFolderName}
              onChange={(e) => onChangeMergedFolderName(e.target.value)}
              placeholder="Acme Inc."
            />
          </div>
        </div>
      )}

      {/* Summary tile */}
      <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-5 py-3.5 text-sm font-medium text-[#041f49]">
        <span className="wm-check-circle text-lg text-[#1B87E6]" aria-hidden />
        <span>
          After migration: {consolidatedCount} folders → 1 merged Folder (
          {mergedFolderName.trim() || 'Acme Inc.'})
          {keptSeparateNames.length > 0 ? ` + ${keptSeparateNames.join(' + ')}` : ''}
        </span>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Screen 3 — Resolve conflicts                                                */
/* -------------------------------------------------------------------------- */

export type ConflictsProps = {
  employeeWinners: Record<string, EmployeeConflictWinner>
  onChangeEmployeeWinner: (id: string, winner: EmployeeConflictWinner) => void
  onUseCanonicalForAll: () => void
  emailWinners: Record<string, string>
  onChangeEmailWinner: (id: string, winner: string) => void
  brandingWinner: BrandingVariant['id']
  onChangeBrandingWinner: (id: BrandingVariant['id']) => void
  capabilityOverrides: Record<string, boolean>
  onToggleCapabilityOverride: (id: string) => void
}

export function MigrationConflictsScreen({
  employeeWinners,
  onChangeEmployeeWinner,
  onUseCanonicalForAll,
  emailWinners,
  onChangeEmailWinner,
  brandingWinner,
  onChangeBrandingWinner,
  capabilityOverrides,
  onToggleCapabilityOverride,
}: ConflictsProps) {
  const { showToast } = useWuShowToast()
  const [openSections, setOpenSections] = useState({
    employees: true,
    emails: true,
    branding: true,
    capabilities: true,
  })

  function toggle(key: keyof typeof openSections) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-[#041f49]">Resolve conflicts</h1>
        <p className="mt-1 text-sm text-gray-600">
          These items differ across the folders you&apos;re merging. Pick which version wins.
        </p>
      </div>

      {/* 1. Duplicate employee records */}
      <section className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => toggle('employees')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#041f49]">
              Duplicate employee records (600 conflicts)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Employees appearing in Engineering or Sales also exist in HR Admin. Choose which
              folder&apos;s attribute values take precedence.
            </p>
          </div>
          <span className="text-sm text-gray-500">{openSections.employees ? '▾' : '▸'}</span>
        </button>

        {openSections.employees && (
          <div className="border-t border-gray-100 px-5 pb-5 pt-3">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Showing 5 sample conflicts out of 600 duplicate records
              </span>
              <WuButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  onUseCanonicalForAll()
                  showToast({
                    variant: 'success',
                    message: 'Applied HR Admin (canonical) to all 600 duplicate records',
                  })
                }}
              >
                Use HR Admin (canonical) for all
              </WuButton>
            </div>

            <div className="overflow-x-auto rounded border border-gray-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                    <th className="px-3.5 py-2">Employee name</th>
                    <th className="px-3.5 py-2">Field with conflict</th>
                    <th className="px-3.5 py-2">Engineering value</th>
                    <th className="px-3.5 py-2">Sales value</th>
                    <th className="px-3.5 py-2">HR Admin value</th>
                    <th className="px-3.5 py-2">Winner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {EMPLOYEE_CONFLICT_ROWS.map((row) => (
                    <tr key={row.id} className={row.isMismatch ? 'bg-amber-50/30' : undefined}>
                      <td className="px-3.5 py-2.5 font-medium text-gray-900">
                        {row.employeeName}
                      </td>
                      <td className="px-3.5 py-2.5 text-gray-700">
                        {row.field}
                        {row.isMismatch && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Mismatch
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-gray-600">{row.engineeringValue}</td>
                      <td className="px-3.5 py-2.5 text-gray-400">{row.salesValue}</td>
                      <td className="px-3.5 py-2.5 font-medium text-gray-900">
                        {row.hrAdminValue}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <select
                          value={employeeWinners[row.id] ?? row.defaultWinner}
                          onChange={(e) =>
                            onChangeEmployeeWinner(
                              row.id,
                              e.target.value as EmployeeConflictWinner,
                            )
                          }
                          aria-label={`Winner for ${row.employeeName}`}
                          className="h-8 rounded border border-gray-300 bg-white px-2 text-xs text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                        >
                          <option value="HR Admin">HR Admin</option>
                          <option value="Engineering">Engineering</option>
                          <option value="Sales">Sales</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-2.5">
              <button
                type="button"
                onClick={() =>
                  showToast({
                    variant: 'info',
                    message: 'All 595 remaining records default to HR Admin (canonical)',
                  })
                }
                className="text-xs font-medium text-[#1B87E6] hover:underline"
              >
                +595 more
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Email templates */}
      <section className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => toggle('emails')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#041f49]">
              Email templates (8 variants across folders)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Decide whether to keep all variants in the merged library or pick one source.
            </p>
          </div>
          <span className="text-sm text-gray-500">{openSections.emails ? '▾' : '▸'}</span>
        </button>

        {openSections.emails && (
          <div className="border-t border-gray-100 px-5 pb-5 pt-3">
            <div className="overflow-x-auto rounded border border-gray-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                    <th className="px-3.5 py-2">Template name</th>
                    <th className="px-3.5 py-2">Variant source</th>
                    <th className="px-3.5 py-2">Winner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {EMAIL_TEMPLATE_CONFLICTS.map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="px-3.5 py-2.5 font-medium text-gray-900">
                        {tpl.templateName}
                      </td>
                      <td className="px-3.5 py-2.5 text-gray-600">{tpl.variantSource}</td>
                      <td className="px-3.5 py-2.5">
                        <select
                          value={emailWinners[tpl.id] ?? tpl.defaultWinner}
                          onChange={(e) => onChangeEmailWinner(tpl.id, e.target.value)}
                          aria-label={`Winner for ${tpl.templateName}`}
                          className="h-8 rounded border border-gray-300 bg-white px-2 text-xs text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                        >
                          {tpl.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 3. Branding */}
      <section className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => toggle('branding')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#041f49]">Branding (3 variants)</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              The winning branding will apply to the merged folder.
            </p>
          </div>
          <span className="text-sm text-gray-500">{openSections.branding ? '▾' : '▸'}</span>
        </button>

        {openSections.branding && (
          <div className="border-t border-gray-100 px-5 pb-5 pt-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {BRANDING_VARIANTS.map((variant) => {
                const selected = brandingWinner === variant.id
                return (
                  <label
                    key={variant.id}
                    className={cn(
                      'flex cursor-pointer flex-col overflow-hidden rounded-lg border transition-colors',
                      selected
                        ? 'border-[#1B87E6] ring-2 ring-[#1B87E6]/20'
                        : 'border-gray-200 hover:border-gray-300',
                    )}
                  >
                    <div
                      className="flex items-center justify-between px-4 py-3 text-white"
                      style={{ backgroundColor: variant.primaryColor }}
                    >
                      <span className="text-sm font-bold tracking-wider">{variant.logoText}</span>
                      <span
                        className="size-3.5 rounded-full border border-white/60"
                        style={{ backgroundColor: variant.accentColor }}
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between bg-white p-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900">
                            {variant.folderLabel}
                          </span>
                          {variant.badge && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#1B87E6]">
                              {variant.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{variant.tagline}</p>
                      </div>
                      <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-2.5 text-xs font-medium text-gray-700">
                        <input
                          type="radio"
                          name="brandingWinner"
                          checked={selected}
                          onChange={() => onChangeBrandingWinner(variant.id)}
                          className="accent-[#1B87E6]"
                        />
                        <span>Use {variant.folderLabel} branding</span>
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* 4. Capability toggles */}
      <section className="rounded-lg border border-gray-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => toggle('capabilities')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#041f49]">
              Capability toggles (differences)
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Rule default: Union (if any legacy folder had it enabled, it stays enabled in the
              merged folder).
            </p>
          </div>
          <span className="text-sm text-gray-500">{openSections.capabilities ? '▾' : '▸'}</span>
        </button>

        {openSections.capabilities && (
          <div className="border-t border-gray-100 px-5 pb-5 pt-3">
            <div className="overflow-x-auto rounded border border-gray-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                    <th className="px-3.5 py-2">Capability</th>
                    <th className="px-3.5 py-2 text-center">Engineering</th>
                    <th className="px-3.5 py-2 text-center">Sales</th>
                    <th className="px-3.5 py-2 text-center">HR Admin</th>
                    <th className="px-3.5 py-2 text-center">Merged result</th>
                    <th className="px-3.5 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {CAPABILITY_DIFF_ROWS.map((row) => {
                    const effective =
                      capabilityOverrides[row.id] !== undefined
                        ? capabilityOverrides[row.id]
                        : row.mergedDefault
                    return (
                      <tr key={row.id}>
                        <td className="px-3.5 py-2.5 font-medium text-gray-900">
                          {row.capability}
                        </td>
                        <td className="px-3.5 py-2.5 text-center text-xs">
                          <span className={row.engineering ? 'text-green-700' : 'text-gray-400'}>
                            {row.engineering ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center text-xs">
                          <span className={row.sales ? 'text-green-700' : 'text-gray-400'}>
                            {row.sales ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center text-xs">
                          <span className={row.hrAdmin ? 'text-green-700' : 'text-gray-400'}>
                            {row.hrAdmin ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2 py-0.5 text-xs font-semibold',
                              effective
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-600',
                            )}
                          >
                            {effective ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onToggleCapabilityOverride(row.id)}
                            className="text-xs font-medium text-[#1B87E6] hover:underline"
                          >
                            Override
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
