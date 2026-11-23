'use client'

import { format, parseISO } from 'date-fns'
import { useState, type ReactNode } from 'react'
import { AGENT_DEPLOYMENTS, WIDGET_LABELS } from '@/data/mock/exAgent'
import type { InitiativePreview, PreviewPayload } from '@/lib/agent/types'
import { cn } from '@/lib/utils'
import type { WidgetType } from '@/types'
import { WuButton, WuInput } from './wu'

const PICKABLE_WIDGETS: WidgetType[] = ['response_rate', 'scorecard', 'enps', 'heatmap', 'text_analysis', 'driver_analysis', 'time_trend', 'summary']

const TITLES: Record<PreviewPayload['kind'], string> = {
  create_dashboard: 'New dashboard',
  add_widget: 'Add widget',
  duplicate_dashboard: 'Duplicate dashboard',
  duplicate_widget: 'Duplicate widget',
  add_tab: 'New tab',
  save_filter: 'Save filter view',
  create_initiative: 'New initiative',
}

type Status = 'pending' | 'committed' | 'cancelled' | 'superseded'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_minmax(0,1fr)] items-start gap-2 py-1">
      <span className="pt-0.5 text-xs text-gray-500">{label}</span>
      <div className="min-w-0 text-sm text-gray-900">{children}</div>
    </div>
  )
}

function Chip({ active, children, onClick, disabled }: { active: boolean; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'rounded-full border px-2 py-0.5 text-xs transition-colors',
        active ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A56B8]' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300',
        disabled && 'cursor-default opacity-70',
      )}
    >
      {children}
    </button>
  )
}

function shortDate(value: string) {
  try {
    return format(parseISO(value), 'MMM d, yyyy')
  } catch {
    return value
  }
}

function InitiativeFields({ draft, editing, onChange }: { draft: InitiativePreview; editing: boolean; onChange: (next: InitiativePreview) => void }) {
  if (!editing) {
    return (
      <>
        <Row label="Name">{draft.name}</Row>
        <Row label="Description">
          <span className="text-gray-700">{draft.description}</span>
        </Row>
        <Row label="Driver">{draft.driverLabel}</Row>
        <Row label="Target">{draft.targetMetric}</Row>
        <Row label="Target date">{shortDate(draft.targetDate)}</Row>
        <Row label={`Tasks (${draft.tasks.length})`}>
          <ol className="flex flex-col gap-1">
            {draft.tasks.map((task, index) => (
              <li key={task.id} className="text-sm">
                <span className="text-gray-400">{index + 1}.</span> {task.name}
                <span className="block text-xs text-gray-500">
                  {task.assignee} · due {shortDate(task.dueDate)}
                </span>
              </li>
            ))}
          </ol>
        </Row>
      </>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Name
        <WuInput value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Description
        <textarea
          value={draft.description}
          rows={3}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
          className="resize-none rounded border border-gray-300 px-2 py-1.5 text-sm text-gray-900 outline-none focus:border-[#1A73E8]"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Target metric
        <WuInput value={draft.targetMetric} onChange={(event) => onChange({ ...draft, targetMetric: event.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-gray-500">
        Target date
        <WuInput type="date" value={draft.targetDate} onChange={(event) => onChange({ ...draft, targetDate: event.target.value })} />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-gray-500">Tasks</span>
        {draft.tasks.map((task, index) => (
          <div key={task.id} className="flex flex-col gap-1.5 rounded border border-gray-200 bg-gray-50 p-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-400">{index + 1}.</span>
              <div className="min-w-0 flex-1">
                <WuInput
                  value={task.name}
                  onChange={(event) =>
                    onChange({ ...draft, tasks: draft.tasks.map((item) => (item.id === task.id ? { ...item, name: event.target.value } : item)) })
                  }
                />
              </div>
              <button
                type="button"
                className="rounded p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                aria-label={`Remove task ${index + 1}`}
                onClick={() => onChange({ ...draft, tasks: draft.tasks.filter((item) => item.id !== task.id) })}
              >
                <span className="wm-delete text-base leading-none" aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <WuInput
                value={task.assignee}
                placeholder="Assignee"
                onChange={(event) =>
                  onChange({ ...draft, tasks: draft.tasks.map((item) => (item.id === task.id ? { ...item, assignee: event.target.value } : item)) })
                }
              />
              <WuInput
                type="date"
                value={task.dueDate}
                onChange={(event) =>
                  onChange({ ...draft, tasks: draft.tasks.map((item) => (item.id === task.id ? { ...item, dueDate: event.target.value } : item)) })
                }
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          className="self-start text-xs font-medium text-[#1A73E8] hover:underline"
          onClick={() =>
            onChange({
              ...draft,
              tasks: [...draft.tasks, { id: `draft_${Date.now()}`, name: 'New task', description: 'Added from the initiative preview.', assignee: 'You', dueDate: draft.targetDate }],
            })
          }
        >
          + Add task
        </button>
      </div>
    </div>
  )
}

export function PreviewCard({
  preview,
  status,
  disabled,
  onCreate,
  onCancel,
}: {
  preview: PreviewPayload
  status: Status
  disabled: boolean
  onCreate: (preview: PreviewPayload) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<PreviewPayload>(preview)
  const [editing, setEditing] = useState(false)
  const pending = status === 'pending'

  function nameField(label: string, value: string, apply: (value: string) => PreviewPayload) {
    return (
      <Row label={label}>
        {editing ? <WuInput value={value} onChange={(event) => setDraft(apply(event.target.value))} /> : value}
      </Row>
    )
  }

  let body: ReactNode = null
  switch (draft.kind) {
    case 'create_dashboard': {
      const current = draft
      body = (
        <>
          {nameField('Name', current.name, (value) => ({ ...current, name: value }))}
          <Row label="Survey">
            {editing ? (
              <div className="flex flex-wrap gap-1">
                {AGENT_DEPLOYMENTS.map((deployment) => (
                  <Chip key={deployment.id} active={current.deploymentId === deployment.id} onClick={() => setDraft({ ...current, deploymentId: deployment.id })}>
                    {deployment.name}
                  </Chip>
                ))}
              </div>
            ) : (
              AGENT_DEPLOYMENTS.find((deployment) => deployment.id === current.deploymentId)?.name ?? current.deploymentId
            )}
          </Row>
          <Row label="Widgets">
            <div className="flex flex-wrap gap-1">
              {(editing ? PICKABLE_WIDGETS : current.widgets).map((type) => (
                <Chip
                  key={type}
                  active={current.widgets.includes(type)}
                  disabled={!editing}
                  onClick={() =>
                    setDraft({ ...current, widgets: current.widgets.includes(type) ? current.widgets.filter((item) => item !== type) : [...current.widgets, type] })
                  }
                >
                  {WIDGET_LABELS[type]}
                </Chip>
              ))}
              {!editing && current.widgets.length === 0 ? <span className="text-gray-500">Blank canvas</span> : null}
            </div>
          </Row>
          {current.shareWith ? <Row label="Then share">{current.shareWith}</Row> : null}
          {current.exportAs ? <Row label="Then export">{current.exportAs.toUpperCase()}</Row> : null}
        </>
      )
      break
    }
    case 'add_widget': {
      const current = draft
      body = (
        <>
          <Row label="Dashboard">{current.dashboardName}</Row>
          <Row label="Survey">{AGENT_DEPLOYMENTS.find((deployment) => deployment.id === current.deploymentId)?.name ?? current.deploymentId}</Row>
          <Row label="Widgets">
            <div className="flex flex-wrap gap-1">
              {(editing ? PICKABLE_WIDGETS : current.widgets).map((type) => (
                <Chip
                  key={type}
                  active={current.widgets.includes(type)}
                  disabled={!editing}
                  onClick={() =>
                    setDraft({ ...current, widgets: current.widgets.includes(type) ? current.widgets.filter((item) => item !== type) : [...current.widgets, type] })
                  }
                >
                  {WIDGET_LABELS[type]}
                </Chip>
              ))}
            </div>
          </Row>
          {current.widgets.includes('text_analysis') ? (
            <Row label="Sentiment">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={current.showSentiment}
                  disabled={!editing}
                  onChange={(event) => setDraft({ ...current, showSentiment: event.target.checked })}
                />
                Show sentiment analysis
              </label>
            </Row>
          ) : null}
        </>
      )
      break
    }
    case 'duplicate_dashboard': {
      const current = draft
      body = (
        <>
          <Row label="Copy of">{current.sourceName}</Row>
          {nameField('New name', current.name, (value) => ({ ...current, name: value }))}
        </>
      )
      break
    }
    case 'duplicate_widget': {
      const current = draft
      body = (
        <>
          <Row label="Copy of">{current.widgetTitle}</Row>
          {nameField('New title', current.title, (value) => ({ ...current, title: value }))}
        </>
      )
      break
    }
    case 'add_tab': {
      const current = draft
      body = (
        <>
          <Row label="Dashboard">{current.dashboardName}</Row>
          {nameField('Tab name', current.name, (value) => ({ ...current, name: value }))}
        </>
      )
      break
    }
    case 'save_filter': {
      const current = draft
      body = (
        <>
          {nameField('View name', current.name, (value) => ({ ...current, name: value }))}
          <Row label="Filters">{current.filters.map((item) => `${item.fieldLabel}: ${item.value}`).join(', ')}</Row>
        </>
      )
      break
    }
    case 'create_initiative': {
      const current = draft
      body = <InitiativeFields draft={current} editing={editing} onChange={setDraft} />
      break
    }
  }

  const invalid =
    (draft.kind === 'create_dashboard' && !draft.name.trim()) ||
    (draft.kind === 'add_widget' && draft.widgets.length === 0) ||
    (draft.kind === 'create_initiative' && (!draft.name.trim() || draft.tasks.length === 0))

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-white', pending ? 'border-blue-200 shadow-sm shadow-blue-50' : 'border-gray-200 opacity-85')}>
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/80 px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
          <span className="wm-visibility text-sm text-[#1A73E8]" aria-hidden />
          Preview · {TITLES[draft.kind]}
        </span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-medium',
            status === 'pending' && 'bg-amber-50 text-amber-800',
            status === 'committed' && 'bg-green-50 text-green-700',
            (status === 'cancelled' || status === 'superseded') && 'bg-gray-100 text-gray-500',
          )}
        >
          {status === 'pending' ? 'Review before creating' : status === 'committed' ? 'Created' : status === 'cancelled' ? 'Cancelled' : 'Replaced'}
        </span>
      </div>
      <div className="px-3 py-2">{body}</div>
      {pending ? (
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-3 py-2">
          <WuButton variant="secondary" size="sm" disabled={disabled} onClick={onCancel}>
            Cancel
          </WuButton>
          <WuButton variant="secondary" size="sm" disabled={disabled} onClick={() => setEditing((current) => !current)}>
            {editing ? 'Done editing' : 'Edit'}
          </WuButton>
          <WuButton
            size="sm"
            disabled={disabled || invalid}
            onClick={() => {
              setEditing(false)
              onCreate(draft)
            }}
          >
            Create
          </WuButton>
        </div>
      ) : null}
    </div>
  )
}
