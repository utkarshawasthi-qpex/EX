'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  EMAIL_PLACEHOLDERS,
  type EmailTemplateType,
  type FolderEmailTemplateRow,
} from '@/data/mock-email-templates'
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
  { num: 2, label: 'Content' },
  { num: 3, label: 'Availability' },
  { num: 4, label: 'Review' },
] as const

const TYPE_OPTIONS: { value: EmailTemplateType; label: string }[] = [
  { value: 'Invite', label: 'Invite' },
  { value: 'Reminder', label: 'Reminder' },
  { value: 'Thank you', label: 'Thank you' },
  { value: 'Approval', label: 'Approval' },
  { value: 'Custom', label: 'Custom' },
]

export type EmailTemplateDraft = Omit<
  FolderEmailTemplateRow,
  'id' | 'folderId' | 'projectsUsing' | 'lastUpdated'
>

export function defaultEmailTemplateDraft(partial?: Partial<EmailTemplateDraft>): EmailTemplateDraft {
  return {
    name: partial?.name ?? '',
    type: partial?.type ?? 'Invite',
    description: partial?.description ?? '',
    senderName: partial?.senderName ?? 'People & Culture',
    senderEmail: partial?.senderEmail ?? 'people@questionpro.example',
    subject: partial?.subject ?? '',
    body: partial?.body ?? '',
    allProjects: partial?.allProjects ?? true,
    projectIds: partial?.projectIds ? [...partial.projectIds] : [],
  }
}

export type EmailTemplateDrawerProps = {
  open: boolean
  mode: 'create' | 'edit'
  folderId: string
  folderLabel?: string
  initialDraft?: EmailTemplateDraft
  onClose: () => void
  onSave: (draft: EmailTemplateDraft) => void
}

export function EmailTemplateDrawer({
  open,
  mode,
  folderId,
  folderLabel = 'New folks',
  initialDraft,
  onClose,
  onSave,
}: EmailTemplateDrawerProps) {
  const { showToast } = useWuShowToast()
  const folderProjects = useMemo(
    () => MOCK_PROJECTS.filter((p) => p.folderId === folderId),
    [folderId],
  )

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [submitting, setSubmitting] = useState(false)
  const [draft, setDraft] = useState<EmailTemplateDraft>(() => defaultEmailTemplateDraft())
  const bodyRef = useRef<HTMLTextAreaElement | null>(null)
  const subjectRef = useRef<HTMLInputElement | null>(null)
  const selectionRef = useRef<{ target: 'subject' | 'body'; start: number; end: number }>({
    target: 'body',
    start: 0,
    end: 0,
  })

  useEffect(() => {
    if (!open) return
    setStep(1)
    setSubmitting(false)
    setDraft(defaultEmailTemplateDraft(initialDraft))
  }, [open, initialDraft])

  if (!open) return null

  function patch(partial: Partial<EmailTemplateDraft>) {
    setDraft((current) => ({ ...current, ...partial }))
  }

  function rememberSelection(target: 'subject' | 'body', el: HTMLInputElement | HTMLTextAreaElement) {
    selectionRef.current = {
      target,
      start: el.selectionStart ?? el.value.length,
      end: el.selectionEnd ?? el.selectionStart ?? el.value.length,
    }
  }

  function insertPlaceholder(token: string) {
    const { target, start, end } = selectionRef.current
    if (target === 'subject') {
      const next = `${draft.subject.slice(0, start)}${token}${draft.subject.slice(end)}`
      patch({ subject: next })
      const cursor = start + token.length
      selectionRef.current = { target: 'subject', start: cursor, end: cursor }
      window.requestAnimationFrame(() => {
        const input = subjectRef.current
        if (!input) return
        input.focus()
        input.setSelectionRange(cursor, cursor)
      })
      return
    }
    const next = `${draft.body.slice(0, start)}${token}${draft.body.slice(end)}`
    patch({ body: next })
    const cursor = start + token.length
    selectionRef.current = { target: 'body', start: cursor, end: cursor }
    window.requestAnimationFrame(() => {
      const textarea = bodyRef.current
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(cursor, cursor)
    })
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
      if (!draft.subject.trim()) {
        showToast({ variant: 'error', message: 'Subject line is required.' })
        return
      }
      if (!draft.body.trim()) {
        showToast({ variant: 'error', message: 'Email body is required.' })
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
        subject: draft.subject.trim(),
        body: draft.body.trim(),
        senderName: draft.senderName.trim(),
        senderEmail: draft.senderEmail.trim(),
      })
    }, 200)
  }

  const typeSelect = TYPE_OPTIONS.find((t) => t.value === draft.type) ?? TYPE_OPTIONS[0]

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
      aria-label={mode === 'edit' ? 'Edit email template' : 'New email template'}
      onClick={onClose}
    >
      <div
        className="flex h-full w-[520px] max-w-full flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-gray-200 px-6 py-4 pr-12">
          <div>
            <h2 className="text-base font-semibold text-[#041f49]">
              {mode === 'edit' ? 'Edit email template' : 'New email template'}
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
                    placeholder="e.g. Default invitation"
                  />
                }
              />
              <WuFormGroup
                Label="Type"
                Input={
                  <WuSelect
                    data={TYPE_OPTIONS}
                    accessorKey={{ value: 'value', label: 'label' }}
                    value={typeSelect}
                    onSelect={(val) => {
                      const picked = Array.isArray(val) ? val[0] : val
                      if (picked) patch({ type: (picked as { value: EmailTemplateType }).value })
                    }}
                    variant="outlined"
                    className="min-w-full"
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
                    placeholder="When this email is sent"
                  />
                }
              />
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <WuFormGroup
                Label="Sender name"
                Input={
                  <WuInput
                    variant="outlined"
                    value={draft.senderName}
                    onChange={(e) => patch({ senderName: e.target.value })}
                  />
                }
              />
              <WuFormGroup
                Label="Sender email"
                Input={
                  <WuInput
                    variant="outlined"
                    type="email"
                    value={draft.senderEmail}
                    onChange={(e) => patch({ senderEmail: e.target.value })}
                  />
                }
              />
              <WuFormGroup
                Label="Subject *"
                Hint="Tip: Keep under 60 characters so the full subject shows on mobile."
                Input={
                  <input
                    ref={subjectRef}
                    type="text"
                    value={draft.subject}
                    onChange={(e) => {
                      patch({ subject: e.target.value })
                      rememberSelection('subject', e.target)
                    }}
                    onSelect={(e) => rememberSelection('subject', e.currentTarget)}
                    onFocus={(e) => rememberSelection('subject', e.currentTarget)}
                    placeholder="e.g. We want your feedback — {{survey_name}}"
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#1B87E6] focus:ring-1 focus:ring-[#1B87E6]"
                  />
                }
              />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_140px]">
                <WuFormGroup
                  Label="Body *"
                  Input={
                    <textarea
                      ref={bodyRef}
                      rows={12}
                      value={draft.body}
                      onChange={(e) => {
                        patch({ body: e.target.value })
                        rememberSelection('body', e.target)
                      }}
                      onSelect={(e) => rememberSelection('body', e.currentTarget)}
                      onFocus={(e) => rememberSelection('body', e.currentTarget)}
                      placeholder="Write your message. Click placeholders to insert merge fields."
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#1B87E6] focus:ring-1 focus:ring-[#1B87E6]"
                    />
                  }
                />
                <aside className="rounded-md border border-gray-200 bg-gray-50/80 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Placeholders
                  </p>
                  <p className="mt-1 text-[11px] text-gray-500">Click to insert at cursor</p>
                  <ul className="mt-2 flex max-h-[280px] flex-col gap-1 overflow-y-auto">
                    {EMAIL_PLACEHOLDERS.map((item) => (
                      <li key={item.token}>
                        <button
                          type="button"
                          className="w-full rounded px-2 py-1.5 text-left text-xs text-[#1B87E6] hover:bg-blue-50"
                          onClick={() => insertPlaceholder(item.token)}
                        >
                          {item.label}
                          <span className="mt-0.5 block font-mono text-[10px] text-gray-500">
                            {item.token}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </aside>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-gray-600">
                Limit which Projects can select this email template in distribution settings.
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
            </div>
          )}

          {step === 4 && (
            <div className="rounded-lg border border-gray-200 bg-white shadow-xs">
              <div className="border-b border-gray-100 bg-[#041f49] px-4 py-3 text-white">
                <p className="text-xs uppercase tracking-wide text-white/70">Preview</p>
                <p className="mt-1 font-semibold">{draft.subject || 'No subject'}</p>
                <p className="mt-1 text-xs text-white/80">
                  From {draft.senderName} &lt;{draft.senderEmail}&gt;
                </p>
              </div>
              <div className="space-y-3 p-4 text-sm">
                <p className="font-medium text-[#041f49]">{draft.name}</p>
                <p className="text-xs text-gray-500">{draft.type} · {availabilityLabel}</p>
                <pre className="whitespace-pre-wrap rounded-md border border-gray-100 bg-gray-50/80 p-3 font-sans text-sm text-gray-800">
                  {draft.body}
                </pre>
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