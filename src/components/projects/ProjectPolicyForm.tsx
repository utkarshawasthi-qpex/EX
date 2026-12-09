'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'
import {
  AUTHORING_MODE_OPTIONS,
  SEND_AUDIENCE_OPTIONS,
  type ProjectAuthoringMode,
  type ProjectPolicy,
  type ProjectSendAudience,
} from '@/data/mock-projects'
import { getFolderTemplates } from '@/data/mock-folder-templates'
import { getEmployees } from '@/lib/mockDb'

const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuInput })),
  { ssr: false },
)
const WuSelect = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuSelect })),
  { ssr: false },
)
const WuToggle = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuToggle })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuFormGroup })),
  { ssr: false },
)
const WuCheckbox = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuCheckbox })),
  { ssr: false },
)

type EmployeeOption = { value: string; label: string }

function toEmployeeOptions() {
  return getEmployees({ status: 'active' }).map((employee) => ({
    value: employee.id,
    label: `${employee.firstName} ${employee.lastName} · ${employee.department}`,
  }))
}

function pickOption<T extends string>(
  options: { value: T; label: string }[],
  value: T,
): { value: T; label: string } {
  return options.find((option) => option.value === value) ?? options[0]
}

export type ProjectPolicyFormProps = {
  folderId: string
  policy: ProjectPolicy
  onChange: (policy: ProjectPolicy) => void
  /** Compact layout for create modal */
  compact?: boolean
}

export function ProjectPolicyForm({
  folderId,
  policy,
  onChange,
}: ProjectPolicyFormProps) {
  const employeeOptions = useMemo(() => toEmployeeOptions(), [])
  const templates = useMemo(() => getFolderTemplates(folderId), [folderId])

  const ownerOption =
    employeeOptions.find((option) => option.value === policy.ownerEmployeeId) ?? null
  const approverOption =
    employeeOptions.find((option) => option.value === policy.approverEmployeeId) ?? null
  const authoringOption = pickOption(AUTHORING_MODE_OPTIONS, policy.authoringMode)
  const audienceOption = pickOption(SEND_AUDIENCE_OPTIONS, policy.sendAudience)

  function patch(partial: Partial<ProjectPolicy>) {
    onChange({ ...policy, ...partial })
  }

  function selectEmployee(
    value: unknown,
    field: 'owner' | 'approver',
  ) {
    const selected = value as EmployeeOption | EmployeeOption[]
    const next = Array.isArray(selected) ? selected[0] : selected
    if (!next) return
    const employee = getEmployees().find((item) => item.id === next.value)
    const name = employee ? `${employee.firstName} ${employee.lastName}` : next.label
    if (field === 'owner') {
      patch({ ownerEmployeeId: next.value, ownerName: name })
    } else {
      patch({ approverEmployeeId: next.value, approverName: name })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <WuText size="sm" as="p" className="font-medium text-gray-800">
        Folder Admin policy
      </WuText>
      <WuText size="sm" as="p" className="-mt-2 text-gray-500">
        These controls decide what the project owner can do. Approvers are always set by the Folder
        Admin.
      </WuText>

      <WuFormGroup
        Label="Project owner"
        Hint="Must be an employee in this folder’s roster"
        Input={
          <WuSelect
            data={employeeOptions}
            accessorKey={{ value: 'value', label: 'label' }}
            value={ownerOption}
            onSelect={(value) => selectEmployee(value, 'owner')}
            variant="outlined"
            className="min-w-full"
            placeholder="Select employee"
          />
        }
      />

      <WuFormGroup
        Label="Survey authoring"
        Input={
          <WuSelect
            data={AUTHORING_MODE_OPTIONS}
            accessorKey={{ value: 'value', label: 'label' }}
            value={authoringOption}
            onSelect={(value) => {
              const selected = value as
                | (typeof AUTHORING_MODE_OPTIONS)[number]
                | (typeof AUTHORING_MODE_OPTIONS)[number][]
              const next = Array.isArray(selected) ? selected[0] : selected
              if (next) patch({ authoringMode: next.value as ProjectAuthoringMode })
            }}
            variant="outlined"
            className="min-w-full"
          />
        }
      />

      <div>
        <WuText size="sm" as="p" className="mb-2 font-medium text-gray-800">
          Allowed folder templates
        </WuText>
        {templates.length === 0 ? (
          <WuText size="sm" as="p" className="text-gray-500">
            No folder templates yet. Create templates at the folder level, then assign them here.
          </WuText>
        ) : (
          <div className="flex flex-col gap-2 rounded-md border border-gray-100 p-3">
            {templates.map((template) => {
              const checked = policy.allowedTemplateIds.includes(template.id)
              return (
                <label key={template.id} className="flex items-start gap-2 text-sm text-gray-800">
                  <WuCheckbox
                    checked={checked}
                    onChange={(on) => {
                      patch({
                        allowedTemplateIds: on
                          ? [...policy.allowedTemplateIds, template.id]
                          : policy.allowedTemplateIds.filter((id) => id !== template.id),
                      })
                    }}
                  />
                  <span>
                    <span className="font-medium">{template.name}</span>
                    <span className="block text-gray-500">{template.description}</span>
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-md border border-gray-100 px-3 py-2">
        <div>
          <WuText size="sm" as="p" className="font-medium text-gray-800">
            Require survey approval
          </WuText>
          <WuText size="sm" as="p" className="text-gray-500">
            Folder Admin assigns the approver
          </WuText>
        </div>
        <WuToggle
          checked={policy.requireApproval}
          onChange={(checked) =>
            patch({
              requireApproval: checked,
              ...(checked
                ? {}
                : { approverEmployeeId: null, approverName: null }),
            })
          }
        />
      </div>

      {policy.requireApproval && (
        <WuFormGroup
          Label="Approver"
          Hint="Selected by Folder Admin from the roster"
          Input={
            <WuSelect
              data={employeeOptions}
              accessorKey={{ value: 'value', label: 'label' }}
              value={approverOption}
              onSelect={(value) => selectEmployee(value, 'approver')}
              variant="outlined"
              className="min-w-full"
              placeholder="Select approver"
            />
          }
        />
      )}

      <div className="flex items-center justify-between gap-3 rounded-md border border-gray-100 px-3 py-2">
        <div>
          <WuText size="sm" as="p" className="font-medium text-gray-800">
            Project owner can see raw responses
          </WuText>
          <WuText size="sm" as="p" className="text-gray-500">
            Off hides individual response data from the owner
          </WuText>
        </div>
        <WuToggle
          checked={policy.canSeeRawResponses}
          onChange={(checked) => patch({ canSeeRawResponses: checked })}
        />
      </div>

      <WuFormGroup
        Label="Send audience"
        Hint="Who the project owner may invite when sending surveys"
        Input={
          <WuSelect
            data={SEND_AUDIENCE_OPTIONS}
            accessorKey={{ value: 'value', label: 'label' }}
            value={audienceOption}
            onSelect={(value) => {
              const selected = value as
                | (typeof SEND_AUDIENCE_OPTIONS)[number]
                | (typeof SEND_AUDIENCE_OPTIONS)[number][]
              const next = Array.isArray(selected) ? selected[0] : selected
              if (next) patch({ sendAudience: next.value as ProjectSendAudience })
            }}
            variant="outlined"
            className="min-w-full"
          />
        }
      />

      <div className="flex items-center justify-between gap-3 rounded-md border border-gray-100 px-3 py-2">
        <div>
          <WuText size="sm" as="p" className="font-medium text-gray-800">
            Limit number of surveys
          </WuText>
          <WuText size="sm" as="p" className="text-gray-500">
            Cap how many surveys this project may contain
          </WuText>
        </div>
        <WuToggle
          checked={policy.limitSurveys}
          onChange={(checked) =>
            patch({
              limitSurveys: checked,
              maxSurveys: checked ? policy.maxSurveys ?? 10 : null,
            })
          }
        />
      </div>

      {policy.limitSurveys && (
        <WuFormGroup
          Label="Maximum surveys"
          Input={
            <WuInput
              variant="outlined"
              type="number"
              value={String(policy.maxSurveys ?? 10)}
              onChange={(event) => {
                const next = Number.parseInt(event.target.value, 10)
                patch({
                  maxSurveys: Number.isFinite(next) && next > 0 ? next : 10,
                })
              }}
            />
          }
        />
      )}
    </div>
  )
}
