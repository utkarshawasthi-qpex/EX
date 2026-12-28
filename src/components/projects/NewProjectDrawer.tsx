'use client'

import dynamic from 'next/dynamic'
import { format } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { getFolderTemplates } from '@/data/mock-folder-templates'
import {
  defaultProjectPolicy,
  type Project,
  type ProjectAuthoringMode,
} from '@/data/mock-projects'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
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
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuToggle })),
  { ssr: false },
)
const WuCheckbox = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuCheckbox })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuFormGroup })),
  { ssr: false },
)

const WIZARD_STEPS = [
  { num: 1, label: 'Basics' },
  { num: 2, label: 'Cohort' },
  { num: 3, label: 'Owner & Policy' },
  { num: 4, label: 'Review & Create' },
] as const

const SEEDED_ROSTER_OWNERS = [
  { value: 'emp_003', label: 'Priya Nair', department: 'Engineering' },
  { value: 'emp_013', label: 'Ethan Wilson', department: 'Sales' },
  { value: 'emp_017', label: 'Hannah Lee', department: 'People & HR' },
  { value: 'emp_021', label: 'Marcus Chen', department: 'Product' },
  { value: 'emp_024', label: 'Elena Morris', department: 'Operations' },
]

const DEPARTMENTS = ['Engineering', 'Sales', 'Product', 'People & HR', 'Operations', 'Customer Success']
const LOCATIONS = ['San Francisco', 'Austin', 'New York', 'London', 'Pune', 'Remote']
const MANAGERS = [
  { value: '', label: 'Any manager' },
  { value: 'Priya Nair', label: 'Priya Nair' },
  { value: 'Ethan Wilson', label: 'Ethan Wilson' },
  { value: 'Hannah Lee', label: 'Hannah Lee' },
  { value: 'Marcus Chen', label: 'Marcus Chen' },
  { value: 'Elena Morris', label: 'Elena Morris' },
]

const WIZARD_AUTHORING_OPTIONS: { value: ProjectAuthoringMode; label: string }[] = [
  { value: 'templates_only', label: 'Create from templates only' },
  { value: 'create_edit_freely', label: 'Create from templates or scratch' },
  { value: 'allowed_templates_only', label: 'Templates only — no scratch, no edit' },
]

export type NewProjectDrawerProps = {
  open: boolean
  folderId: string
  folderLabel: string
  totalEmployees: number
  onClose: () => void
  onCreated: (project: Project) => void
}

export function NewProjectDrawer({
  open,
  folderId,
  folderLabel,
  totalEmployees,
  onClose,
  onCreated,
}: NewProjectDrawerProps) {
  const { showToast } = useWuShowToast()
  const templates = useMemo(() => {
    const list = getFolderTemplates(folderId)
    return list.length > 0 ? list : getFolderTemplates('new-folks')
  }, [folderId])

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [submitting, setSubmitting] = useState(false)

  // Step 1 — Basics
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Step 2 — Cohort
  const [cohortMode, setCohortMode] = useState<'all' | 'segment'>('all')
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([])
  const [selectedLocations, setSelectedLocations] = useState<string[]>([])
  const [selectedManager, setSelectedManager] = useState(MANAGERS[0])
  const [customFilter, setCustomFilter] = useState('')

  // Step 3 — Owner & Policy
  const [owner, setOwner] = useState(SEEDED_ROSTER_OWNERS[0])
  const [authoring, setAuthoring] = useState(WIZARD_AUTHORING_OPTIONS[0])
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>(() =>
    templates.slice(0, 2).map((t) => t.id),
  )
  const [requireApproval, setRequireApproval] = useState(false)
  const [approver, setApprover] = useState(SEEDED_ROSTER_OWNERS[2])

  useEffect(() => {
    if (!open) return
    setStep(1)
    setSubmitting(false)
    setName('')
    setDescription('')
    setStartDate('')
    setEndDate('')
    setCohortMode('all')
    setSelectedDepartments([])
    setSelectedLocations([])
    setSelectedManager(MANAGERS[0])
    setCustomFilter('')
    setOwner(SEEDED_ROSTER_OWNERS[0])
    setAuthoring(WIZARD_AUTHORING_OPTIONS[0])
    setSelectedTemplateIds(templates.slice(0, 2).map((t) => t.id))
    setRequireApproval(false)
    setApprover(SEEDED_ROSTER_OWNERS[2])
  }, [open, templates])

  const cohortCount = useMemo(() => {
    const base = totalEmployees || 120
    if (cohortMode === 'all') return base
    let count = base
    if (selectedDepartments.length > 0) {
      count = Math.round(base * (selectedDepartments.length / DEPARTMENTS.length))
    }
    if (selectedLocations.length > 0) {
      count = Math.round(count * (0.35 + 0.65 * (selectedLocations.length / LOCATIONS.length)))
    }
    if (selectedManager.value) {
      count = Math.min(count, 22)
    }
    if (customFilter.trim().length > 0) {
      count = Math.max(8, Math.round(count * 0.65))
    }
    return Math.max(5, Math.min(base, count))
  }, [
    totalEmployees,
    cohortMode,
    selectedDepartments,
    selectedLocations,
    selectedManager,
    customFilter,
  ])

  if (!open) return null

  function toggleValue(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value))
    } else {
      setter([...list, value])
    }
  }

  function handleNext() {
    if (step === 1) {
      if (!name.trim()) {
        showToast({ variant: 'error', message: 'Project name is required.' })
        return
      }
      setStep(2)
      return
    }
    if (step === 2) {
      setStep(3)
      return
    }
    if (step === 3) {
      if (!owner?.value) {
        showToast({ variant: 'error', message: 'Select a Project Owner from the roster.' })
        return
      }
      if (authoring.value !== 'create_edit_freely' && selectedTemplateIds.length === 0) {
        showToast({ variant: 'error', message: 'Select at least one template from the library.' })
        return
      }
      if (requireApproval && !approver?.value) {
        showToast({ variant: 'error', message: 'Select an Approver from the roster.' })
        return
      }
      setStep(4)
    }
  }

  function handleBack() {
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3 | 4)
    }
  }

  function handleCreate() {
    setSubmitting(true)
    window.setTimeout(() => {
      const now = format(new Date(), 'yyyy-MM-dd')
      const created: Project = {
        id: `proj_${Date.now()}`,
        folderId,
        name: name.trim(),
        description: description.trim(),
        type: 'Engagement',
        status: 'active',
        owner: owner.label,
        createdAt: now,
        updatedAt: now,
        responses: 0,
        deployments: 0,
        tags: selectedDepartments.map((d) => d.toLowerCase()),
        surveyCount: 0,
        policy: defaultProjectPolicy({
          ownerEmployeeId: owner.value,
          ownerName: owner.label,
          authoringMode: authoring.value,
          allowedTemplateIds: selectedTemplateIds,
          requireApproval,
          approverEmployeeId: requireApproval ? approver.value : null,
          approverName: requireApproval ? approver.label : null,
          canSeeRawResponses: false,
          sendAudience: cohortMode === 'all' ? 'all_folder' : 'selected_segments',
          distributionMode:
            authoring.value === 'allowed_templates_only' ? 'assigned_only' : 'browse_and_create',
          limitSurveys: false,
          maxSurveys: null,
        }),
      }
      setSubmitting(false)
      onCreated(created)
    }, 200)
  }

  const selectedTemplateNames = templates
    .filter((t) => selectedTemplateIds.includes(t.id))
    .map((t) => t.name)

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label="New project wizard"
      onClick={onClose}
    >
      <div
        className="flex h-full w-[520px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">New project</h2>
            <p className="mt-0.5 text-xs text-gray-500">Folder: {folderLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="absolute right-4 top-4 flex size-8 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <span className="wm-close text-lg" aria-hidden />
          </button>
        </div>

        {/* Step progress indicator */}
        <div className="border-b border-gray-200 bg-gray-50/70 px-6 py-3">
          <ol className="flex items-center justify-between gap-2">
            {WIZARD_STEPS.map((item, idx) => {
              const isCurrent = item.num === step
              const isCompleted = item.num < step
              return (
                <li key={item.num} className="flex flex-1 items-center gap-1.5">
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                      isCurrent
                        ? 'bg-[#1B87E6] text-white'
                        : isCompleted
                          ? 'bg-[#041f49] text-white'
                          : 'border border-gray-300 bg-white text-gray-500',
                    )}
                  >
                    {isCompleted ? '✓' : item.num}
                  </span>
                  <span
                    className={cn(
                      'truncate text-xs',
                      isCurrent
                        ? 'font-semibold text-[#041f49]'
                        : isCompleted
                          ? 'font-medium text-gray-700'
                          : 'text-gray-500',
                    )}
                  >
                    {item.label}
                  </span>
                  {idx < WIZARD_STEPS.length - 1 && (
                    <span className="mx-1 h-px flex-1 bg-gray-200" aria-hidden />
                  )}
                </li>
              )
            })}
          </ol>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Project name *"
                Input={
                  <WuInput
                    variant="outlined"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Q3 Engineering Engagement"
                  />
                }
              />
              <WuFormGroup
                Label="Description"
                Hint="Optional summary of this project's goals."
                Input={
                  <WuTextarea
                    variant="outlined"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the listening program or target audience..."
                  />
                }
              />
              <div>
                <p className="mb-1.5 text-sm font-medium text-gray-800">Timeframe (optional)</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs text-gray-600">
                    Start
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-9 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-gray-600">
                    End
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-9 rounded border border-gray-300 bg-white px-2.5 text-sm text-gray-800 focus:border-[#1B87E6] focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#041f49]">Who is this Project for?</h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  Choose whether surveys in this Project target everyone in the folder or a defined
                  segment.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <label
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors',
                    cohortMode === 'all'
                      ? 'border-[#1B87E6] bg-blue-50/40'
                      : 'border-gray-200 hover:bg-gray-50',
                  )}
                >
                  <input
                    type="radio"
                    name="cohortMode"
                    checked={cohortMode === 'all'}
                    onChange={() => setCohortMode('all')}
                    className="mt-0.5 accent-[#1B87E6]"
                  />
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      Everyone in this folder ({totalEmployees || 120} employees)
                    </div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      Automatically stays in sync with the folder employee list.
                    </div>
                  </div>
                </label>

                <label
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors',
                    cohortMode === 'segment'
                      ? 'border-[#1B87E6] bg-blue-50/40'
                      : 'border-gray-200 hover:bg-gray-50',
                  )}
                >
                  <input
                    type="radio"
                    name="cohortMode"
                    checked={cohortMode === 'segment'}
                    onChange={() => setCohortMode('segment')}
                    className="mt-0.5 accent-[#1B87E6]"
                  />
                  <div>
                    <div className="text-sm font-medium text-gray-900">A segment of the folder</div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      Filter by department, location, manager, or custom attribute.
                    </div>
                  </div>
                </label>
              </div>

              {cohortMode === 'segment' && (
                <div className="flex flex-col gap-4 rounded-md border border-gray-200 bg-gray-50/50 p-4">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-gray-700">Department</p>
                    <div className="flex flex-wrap gap-2">
                      {DEPARTMENTS.map((dept) => {
                        const active = selectedDepartments.includes(dept)
                        return (
                          <button
                            key={dept}
                            type="button"
                            onClick={() =>
                              toggleValue(selectedDepartments, dept, setSelectedDepartments)
                            }
                            className={cn(
                              'rounded-full border px-2.5 py-1 text-xs transition-colors',
                              active
                                ? 'border-[#1B87E6] bg-[#1B87E6] text-white'
                                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100',
                            )}
                          >
                            {dept}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-gray-700">Location</p>
                    <div className="flex flex-wrap gap-2">
                      {LOCATIONS.map((loc) => {
                        const active = selectedLocations.includes(loc)
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() =>
                              toggleValue(selectedLocations, loc, setSelectedLocations)
                            }
                            className={cn(
                              'rounded-full border px-2.5 py-1 text-xs transition-colors',
                              active
                                ? 'border-[#1B87E6] bg-[#1B87E6] text-white'
                                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100',
                            )}
                          >
                            {loc}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <WuFormGroup
                    Label="Manager"
                    Input={
                      <WuSelect
                        data={MANAGERS}
                        accessorKey={{ value: 'value', label: 'label' }}
                        value={selectedManager}
                        onSelect={(val) => {
                          const picked = Array.isArray(val) ? val[0] : val
                          setSelectedManager(
                            (picked as (typeof MANAGERS)[number]) ?? MANAGERS[0],
                          )
                        }}
                        variant="outlined"
                        className="min-w-full"
                      />
                    }
                  />

                  <WuFormGroup
                    Label="Custom filter"
                    Input={
                      <WuInput
                        variant="outlined"
                        value={customFilter}
                        onChange={(e) => setCustomFilter(e.target.value)}
                        placeholder="e.g. tenure > 90 days AND level = IC4"
                      />
                    }
                  />
                </div>
              )}

              <div className="flex items-center gap-2 rounded-md border border-blue-100 bg-blue-50 px-3.5 py-2.5 text-sm text-[#041f49]">
                <span className="wm-group text-base text-[#1B87E6]" aria-hidden />
                <span>
                  This Project will include <strong>{cohortCount} employees</strong>
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Project Owner"
                Hint="Project Owner must be an employee in this folder's roster."
                Input={
                  <WuSelect
                    data={SEEDED_ROSTER_OWNERS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={owner}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) setOwner(picked as (typeof SEEDED_ROSTER_OWNERS)[number])
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />

              <WuFormGroup
                Label="Survey authoring"
                Input={
                  <WuSelect
                    data={WIZARD_AUTHORING_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={authoring}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) {
                        setAuthoring(picked as (typeof WIZARD_AUTHORING_OPTIONS)[number])
                      }
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />

              <div>
                <p className="mb-1.5 text-sm font-medium text-gray-800">Template library</p>
                <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-3">
                  {templates.map((tpl) => {
                    const checked = selectedTemplateIds.includes(tpl.id)
                    return (
                      <label key={tpl.id} className="flex items-start gap-2 text-sm text-gray-800">
                        <WuCheckbox
                          checked={checked}
                          onChange={(on) => {
                            setSelectedTemplateIds((current) =>
                              on
                                ? [...current, tpl.id]
                                : current.filter((id) => id !== tpl.id),
                            )
                          }}
                        />
                        <span>
                          <span className="font-medium">{tpl.name}</span>
                          <span className="block text-xs text-gray-500">{tpl.description}</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-medium text-gray-900">Require survey approval</p>
                  <p className="text-xs text-gray-500">
                    Surveys must be approved before being distributed.
                  </p>
                </div>
                <WuToggle checked={requireApproval} onChange={setRequireApproval} />
              </div>

              {requireApproval && (
                <WuFormGroup
                  Label="Approver"
                  Hint="Selected by Folder Admin from roster"
                  Input={
                    <WuSelect
                      data={SEEDED_ROSTER_OWNERS}
                      accessorKey={{ value: 'value', label: 'label' }}
                      value={approver}
                      onSelect={(val) => {
                        const picked = Array.isArray(val) ? val[0] : val
                        if (picked) setApprover(picked as (typeof SEEDED_ROSTER_OWNERS)[number])
                      }}
                      variant="outlined"
                      className="min-w-full"
                    />
                  }
                />
              )}
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#041f49]">Review &amp; Create</h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  Confirm the Project configuration below before creating.
                </p>
              </div>

              <div className="divide-y divide-gray-100 rounded-md border border-gray-200 bg-gray-50/50 text-sm">
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    1. Basics
                  </p>
                  <dl className="mt-2 grid grid-cols-[120px_1fr] gap-y-1.5">
                    <dt className="text-gray-500">Project name</dt>
                    <dd className="font-medium text-gray-900">{name.trim()}</dd>
                    <dt className="text-gray-500">Description</dt>
                    <dd className="text-gray-700">{description.trim() || '—'}</dd>
                    <dt className="text-gray-500">Timeframe</dt>
                    <dd className="text-gray-700">
                      {startDate || endDate
                        ? `${startDate || 'Open'} → ${endDate || 'Open'}`
                        : 'Ongoing'}
                    </dd>
                  </dl>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    2. Cohort
                  </p>
                  <dl className="mt-2 grid grid-cols-[120px_1fr] gap-y-1.5">
                    <dt className="text-gray-500">Audience</dt>
                    <dd className="font-medium text-gray-900">
                      {cohortMode === 'all' ? 'Everyone in this folder' : 'Segmented cohort'} (
                      {cohortCount} employees)
                    </dd>
                    {cohortMode === 'segment' && selectedDepartments.length > 0 && (
                      <>
                        <dt className="text-gray-500">Departments</dt>
                        <dd className="text-gray-700">{selectedDepartments.join(', ')}</dd>
                      </>
                    )}
                    {cohortMode === 'segment' && selectedLocations.length > 0 && (
                      <>
                        <dt className="text-gray-500">Locations</dt>
                        <dd className="text-gray-700">{selectedLocations.join(', ')}</dd>
                      </>
                    )}
                    {cohortMode === 'segment' && selectedManager.value && (
                      <>
                        <dt className="text-gray-500">Manager</dt>
                        <dd className="text-gray-700">{selectedManager.label}</dd>
                      </>
                    )}
                  </dl>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    3. Owner &amp; Policy
                  </p>
                  <dl className="mt-2 grid grid-cols-[120px_1fr] gap-y-1.5">
                    <dt className="text-gray-500">Project Owner</dt>
                    <dd className="font-medium text-gray-900">{owner.label}</dd>
                    <dt className="text-gray-500">Authoring</dt>
                    <dd className="text-gray-700">{authoring.label}</dd>
                    <dt className="text-gray-500">Templates</dt>
                    <dd className="text-gray-700">
                      {selectedTemplateNames.length > 0 ? selectedTemplateNames.join(', ') : 'None'}
                    </dd>
                    <dt className="text-gray-500">Approval</dt>
                    <dd className="text-gray-700">
                      {requireApproval ? `Required — Approver: ${approver.label}` : 'Not required'}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50/70 px-6 py-3.5">
          <WuButton variant="secondary" onClick={onClose}>
            Cancel
          </WuButton>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <WuButton variant="secondary" onClick={handleBack} disabled={submitting}>
                Back
              </WuButton>
            )}
            {step < 4 ? (
              <WuButton variant="primary" onClick={handleNext}>
                Next
              </WuButton>
            ) : (
              <WuButton variant="primary" onClick={handleCreate} disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Project'}
              </WuButton>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
