'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  defaultFolderTemplateDraft,
  type FolderTemplateCategory,
  type FolderTemplateDraft,
  type TemplateQuestionCategory,
} from '@/data/mock-folder-admin'
import { MOCK_PROJECTS } from '@/data/mock-projects'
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
  { num: 2, label: 'Structure' },
  { num: 3, label: 'Availability' },
  { num: 4, label: 'Review & Create' },
] as const

const CATEGORY_OPTIONS: { value: FolderTemplateCategory; label: string }[] = [
  { value: 'Engagement', label: 'Engagement' },
  { value: 'Lifecycle', label: 'Lifecycle' },
  { value: 'Pulse', label: 'Pulse' },
  { value: 'Exit', label: 'Exit' },
  { value: 'Onboarding', label: 'Onboarding' },
  { value: 'Custom', label: 'Custom' },
]

const ICON_PRESETS = [
  { icon: 'wm-assignment', label: 'Survey' },
  { icon: 'wm-donut-large', label: 'Pulse' },
  { icon: 'wm-playlist-add-check', label: 'Checklist' },
  { icon: 'wm-supervisor-account', label: 'People' },
  { icon: 'wm-auto-awesome', label: 'Insights' },
  { icon: 'wm-description', label: 'Document' },
] as const

const COMPLETION_OPTIONS: { value: FolderTemplateDraft['estCompletionMinutes']; label: string }[] = [
  { value: 5, label: '5 min' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
  { value: 20, label: '20 min' },
  { value: 30, label: '30 min' },
]

const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Hindi',
  'Mandarin',
]

export type FolderTemplateDrawerProps = {
  open: boolean
  mode: 'create' | 'edit'
  folderId: string
  folderLabel?: string
  initialDraft?: FolderTemplateDraft
  onClose: () => void
  onSave: (draft: FolderTemplateDraft) => void
}

export function FolderTemplateDrawer({
  open,
  mode,
  folderId,
  folderLabel = 'New folks',
  initialDraft,
  onClose,
  onSave,
}: FolderTemplateDrawerProps) {
  const { showToast } = useWuShowToast()
  const folderProjects = useMemo(
    () => MOCK_PROJECTS.filter((p) => p.folderId === folderId),
    [folderId],
  )

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [submitting, setSubmitting] = useState(false)
  const [draft, setDraft] = useState<FolderTemplateDraft>(() => defaultFolderTemplateDraft())

  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategoryDesc, setNewCategoryDesc] = useState('')

  useEffect(() => {
    if (!open) return
    setStep(1)
    setSubmitting(false)
    setDraft(defaultFolderTemplateDraft(initialDraft))
    setNewCategoryName('')
    setNewCategoryDesc('')
  }, [open, initialDraft])

  if (!open) return null

  function patch(partial: Partial<FolderTemplateDraft>) {
    setDraft((current) => ({ ...current, ...partial }))
  }

  function toggleLanguage(lang: string) {
    setDraft((current) => {
      const has = current.languages.includes(lang)
      return {
        ...current,
        languages: has
          ? current.languages.filter((item) => item !== lang)
          : [...current.languages, lang],
      }
    })
  }

  function addQuestionCategory() {
    const name = newCategoryName.trim()
    if (!name) {
      showToast({ variant: 'error', message: 'Category name is required.' })
      return
    }
    const entry: TemplateQuestionCategory = {
      id: `qcat_${Date.now()}`,
      name,
      description: newCategoryDesc.trim(),
    }
    patch({ questionCategories: [...draft.questionCategories, entry] })
    setNewCategoryName('')
    setNewCategoryDesc('')
  }

  function removeQuestionCategory(id: string) {
    patch({ questionCategories: draft.questionCategories.filter((item) => item.id !== id) })
  }

  function toggleProject(projectId: string) {
    if (draft.allProjects) return
    const ids = draft.projectIds.includes(projectId)
      ? draft.projectIds.filter((id) => id !== projectId)
      : [...draft.projectIds, projectId]
    patch({ projectIds: ids })
  }

  function handleAllProjects(checked: boolean) {
    patch({ allProjects: checked, projectIds: checked ? [] : draft.projectIds })
  }

  function handleNext() {
    if (step === 1) {
      if (!draft.name.trim()) {
        showToast({ variant: 'error', message: 'Template name is required.' })
        return
      }
      setStep(2)
      return
    }
    if (step === 2) {
      if (draft.languages.length === 0) {
        showToast({ variant: 'error', message: 'Select at least one language.' })
        return
      }
      setStep(3)
      return
    }
    if (step === 3) {
      if (!draft.allProjects && draft.projectIds.length === 0) {
        showToast({ variant: 'error', message: 'Select All Projects or at least one project.' })
        return
      }
      setStep(4)
    }
  }

  function handleBack() {
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4)
  }

  function handleSave() {
    setSubmitting(true)
    window.setTimeout(() => {
      setSubmitting(false)
      onSave({
        ...draft,
        name: draft.name.trim(),
        description: draft.description.trim(),
      })
    }, 200)
  }

  const categorySelect =
    CATEGORY_OPTIONS.find((c) => c.value === draft.category) ?? CATEGORY_OPTIONS[0]
  const completionSelect =
    COMPLETION_OPTIONS.find((c) => c.value === draft.estCompletionMinutes) ?? COMPLETION_OPTIONS[1]

  const availabilityLabel = draft.allProjects
    ? 'All projects in this folder'
    : folderProjects
        .filter((p) => draft.projectIds.includes(p.id))
        .map((p) => (p.name.length > 36 ? `${p.name.slice(0, 36)}…` : p.name))
        .join(', ') || 'None selected'

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? 'Edit folder template' : 'New folder template'}
      onClick={onClose}
    >
      <div
        className="flex h-full w-[520px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">
              {mode === 'edit' ? 'Edit folder template' : 'New folder template'}
            </h2>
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

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Template name *"
                Input={
                  <WuInput
                    variant="outlined"
                    value={draft.name}
                    onChange={(e) => patch({ name: e.target.value })}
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
                    value={draft.description}
                    onChange={(e) => patch({ description: e.target.value })}
                    placeholder="When Project Owners should use this template"
                  />
                }
              />
              <WuFormGroup
                Label="Category"
                Input={
                  <WuSelect
                    data={CATEGORY_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={categorySelect}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) patch({ category: (picked as { value: FolderTemplateCategory }).value })
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />
              <div>
                <p className="mb-2 text-sm font-medium text-gray-900">Icon</p>
                <div className="grid grid-cols-3 gap-2">
                  {ICON_PRESETS.map((preset) => {
                    const selected = draft.icon === preset.icon
                    return (
                      <button
                        key={preset.icon}
                        type="button"
                        onClick={() => patch({ icon: preset.icon })}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-md border px-2 py-2.5 text-xs transition-colors',
                          selected
                            ? 'border-[#1B87E6] bg-blue-50 text-[#041f49]'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300',
                        )}
                      >
                        <span className={cn(preset.icon, 'text-xl text-[#1B87E6]')} aria-hidden />
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-gray-600">
                Define the high-level structure Project Owners will see when they instantiate this
                template. Questions are configured later in the survey builder.
              </p>
              <div className="rounded-md border border-gray-200 bg-gray-50/60 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Question categories
                </p>
                {draft.questionCategories.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-2">
                    {draft.questionCategories.map((cat) => (
                      <li
                        key={cat.id}
                        className="flex items-start justify-between gap-2 rounded border border-gray-200 bg-white px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900">{cat.name}</p>
                          {cat.description ? (
                            <p className="mt-0.5 text-xs text-gray-500">{cat.description}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="shrink-0 text-xs text-red-600 hover:underline"
                          onClick={() => removeQuestionCategory(cat.id)}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-gray-500">No categories yet.</p>
                )}
                <div className="mt-3 flex flex-col gap-2 border-t border-gray-200 pt-3">
                  <WuInput
                    variant="outlined"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Category name"
                  />
                  <WuInput
                    variant="outlined"
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                    placeholder="Short description (optional)"
                  />
                  <WuButton variant="secondary" size="sm" onClick={addQuestionCategory}>
                    + Add category
                  </WuButton>
                </div>
              </div>
              <WuFormGroup
                Label="Estimated completion time"
                Input={
                  <WuSelect
                    data={COMPLETION_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={completionSelect}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) {
                        patch({
                          estCompletionMinutes: (picked as { value: FolderTemplateDraft['estCompletionMinutes'] })
                            .value,
                        })
                      }
                    }}
                    variant="outlined"
                    className="min-w-full"
                  />
                }
              />
              <div>
                <p className="mb-2 text-sm font-medium text-gray-900">Languages</p>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const active = draft.languages.includes(lang)
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-xs transition-colors',
                          active
                            ? 'border-[#1B87E6] bg-blue-50 font-medium text-[#041f49]'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300',
                        )}
                      >
                        {lang}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-gray-600">
                Choose which Projects can discover and use this template from their settings.
              </p>
              <label className="flex items-center gap-2 rounded-md border border-[#1B87E6]/30 bg-blue-50/50 px-3 py-2.5">
                <WuCheckbox checked={draft.allProjects} onChange={handleAllProjects} />
                <span className="text-sm font-medium text-[#041f49]">All Projects</span>
              </label>
              <div
                className={cn(
                  'flex flex-col gap-2 rounded-md border border-gray-200 p-3',
                  draft.allProjects && 'pointer-events-none opacity-50',
                )}
              >
                {folderProjects.map((project) => (
                  <label
                    key={project.id}
                    className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 hover:bg-gray-50"
                  >
                    <WuCheckbox
                      checked={draft.projectIds.includes(project.id)}
                      onChange={() => toggleProject(project.id)}
                    />
                    <span className="text-sm text-gray-800">
                      {project.name.length > 52 ? `${project.name.slice(0, 52)}…` : project.name}
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between gap-4 rounded-md border border-gray-200 bg-gray-50/50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Allow Project Admins to request access
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Projects not in the list can ask Folder Admins to grant template access.
                  </p>
                </div>
                <WuToggle
                  checked={draft.allowProjectAdminRequestAccess}
                  onChange={(checked) => patch({ allowProjectAdminRequestAccess: checked })}
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border border-gray-200 bg-white shadow-xs">
                <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
                  <span
                    className={cn(
                      draft.icon,
                      'flex size-10 items-center justify-center rounded-lg bg-[#041f49]/5 text-xl text-[#1B87E6]',
                    )}
                    aria-hidden
                  />
                  <div>
                    <p className="font-semibold text-[#041f49]">{draft.name.trim() || 'Untitled'}</p>
                    <p className="text-xs text-gray-500">{draft.category}</p>
                  </div>
                </div>
                <MotionReviewSections
                  description={draft.description}
                  questionCategories={draft.questionCategories}
                  estCompletionMinutes={draft.estCompletionMinutes}
                  languages={draft.languages}
                  availabilityLabel={availabilityLabel}
                  allowRequest={draft.allowProjectAdminRequestAccess}
                />
              </div>
            </div>
          )}
        </div>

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
              <WuButton variant="primary" onClick={handleSave} disabled={submitting}>
                {submitting
                  ? 'Saving...'
                  : mode === 'edit'
                    ? 'Save template'
                    : 'Create template'}
              </WuButton>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function MotionReviewSections({
  description,
  questionCategories,
  estCompletionMinutes,
  languages,
  availabilityLabel,
  allowRequest,
}: {
  description: string
  questionCategories: TemplateQuestionCategory[]
  estCompletionMinutes: number
  languages: string[]
  availabilityLabel: string
  allowRequest: boolean
}) {
  return (
    <div className="divide-y divide-gray-100 text-sm">
      <MotionReviewBlock title="Basics">
        <p className="text-gray-700">{description || 'No description'}</p>
      </MotionReviewBlock>
      <MotionReviewBlock title="Structure">
        <dl className="grid grid-cols-[130px_1fr] gap-y-1.5 text-xs">
          <dt className="text-gray-500">Categories</dt>
          <dd className="text-gray-800">
            {questionCategories.length > 0
              ? questionCategories.map((c) => c.name).join(', ')
              : 'None'}
          </dd>
          <dt className="text-gray-500">Est. time</dt>
          <dd className="text-gray-800">{estCompletionMinutes} min</dd>
          <dt className="text-gray-500">Languages</dt>
          <dd className="text-gray-800">{languages.join(', ')}</dd>
        </dl>
      </MotionReviewBlock>
      <MotionReviewBlock title="Availability">
        <dl className="grid grid-cols-[130px_1fr] gap-y-1.5 text-xs">
          <dt className="text-gray-500">Projects</dt>
          <dd className="text-gray-800">{availabilityLabel}</dd>
          <dt className="text-gray-500">Requests</dt>
          <dd className="text-gray-800">{allowRequest ? 'Allowed' : 'Not allowed'}</dd>
        </dl>
      </MotionReviewBlock>
    </div>
  )
}

function MotionReviewBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
      <div className="mt-2">{children}</div>
    </div>
  )
}