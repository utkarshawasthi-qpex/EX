'use client'

import dynamic from 'next/dynamic'
import { useParams, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  ApprovalStatusPanel,
  ApprovalStatusPanelShell,
} from '@/components/approvals/ApprovalStatusPanel'
import {
  LifecycleSurveyBuilderChrome,
  type SurveyBuilderMainTab,
  type SurveyBuilderWorkspaceTab,
} from '@/components/modules/lifecycle/LifecycleSurveyBuilderChrome'
import { LifecycleSurveyWorkspaceCanvas } from '@/components/modules/lifecycle/LifecycleSurveyWorkspaceCanvas'
import { StudyDistributionPage } from '@/components/studies/StudyDistributionPage'
import { getProjectById } from '@/data/mock-projects'
import { getSurveyById, upsertSurveyOverride } from '@/lib/mockDb'
import { setSurveyBuilderCrumb } from '@/lib/surveyBuilderCrumb'
import type { ApprovalMeta, LifecycleSurvey, SurveyStatus } from '@/types'

const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuText })),
  { ssr: false },
)
const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)

function emptySurvey(id: string, title: string): LifecycleSurvey {
  const now = new Date().toISOString().slice(0, 10)
  return {
    id,
    title,
    type: 'engagement',
    status: 'draft',
    markers: [{ id: 'mark_default', name: 'Block 1', order: 1, questionIds: [] }],
    questions: [],
    anonymityThreshold: 5,
    languages: ['en'],
    responseCount: 0,
    createdAt: now,
    updatedAt: now,
    createdBy: 'emp_017',
    projectId: 'proj_engineering_pulse',
    approval: {
      requireApproval: true,
      approverName: 'Hannah Lee',
      projectId: 'proj_engineering_pulse',
      projectName: 'Engineering Pulse',
      folderId: 'new-folks',
      folderName: 'New folks',
      itemKind: 'survey',
    },
  }
}

export default function LifecycleSurveyEditPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const { showToast } = useWuShowToast()
  const surveyId = params.id

  const [survey, setSurvey] = useState<LifecycleSurvey | null>(null)
  const requestedTab = searchParams.get('tab')
  const [mainTab, setMainTab] = useState<SurveyBuilderMainTab>(
    requestedTab === 'distribute' || requestedTab === 'analytics' || requestedTab === 'manageData'
      ? requestedTab
      : 'edit',
  )
  const [workspaceTab, setWorkspaceTab] = useState<SurveyBuilderWorkspaceTab>('workspace')

  useEffect(() => {
    if (typeof window === 'undefined' || !surveyId) return
    const loaded = getSurveyById(surveyId)
    if (loaded) {
      setSurvey(loaded)
      return
    }
    const title = searchParams.get('title') ?? 'Untitled survey'
    setSurvey(emptySurvey(surveyId, title))
  }, [surveyId, searchParams])

  useEffect(() => {
    setSurveyBuilderCrumb(survey?.title ?? '')
    return () => setSurveyBuilderCrumb('')
  }, [survey?.title])

  function handleAddSection() {
    if (!survey) return
    const marker = {
      id: `mark_${Date.now()}`,
      name: `Block ${survey.markers.length + 1}`,
      order: survey.markers.length + 1,
      questionIds: [] as string[],
    }
    setSurvey({ ...survey, markers: [...survey.markers, marker] })
    setMainTab('edit')
    setWorkspaceTab('workspace')
    showToast({ variant: 'success', message: 'Section added' })
  }

  function handleApprovalChange(next: SurveyStatus, approval?: ApprovalMeta) {
    if (!survey) return
    const updated = { ...survey, status: next, approval: approval ?? survey.approval }
    setSurvey(updated)
    upsertSurveyOverride(survey.id, { status: next, approval: updated.approval })
  }

  if (!survey) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <WuText size="sm" as="p" className="text-gray-400">
          Loading survey…
        </WuText>
      </div>
    )
  }

  function handleMainTab(tab: SurveyBuilderMainTab) {
    if (tab !== 'edit' && tab !== 'distribute') {
      showToast({ variant: 'info', message: `${tab} (placeholder)` })
    }
    setMainTab(tab)
  }

  const project = survey.projectId ? getProjectById(survey.projectId) : undefined
  const requireApproval =
    survey.approval?.requireApproval ?? project?.policy.requireApproval ?? true

  const showApprovalRail = mainTab === 'edit' && workspaceTab === 'workspace'
  const distributeLocked =
    requireApproval &&
    (survey.status === 'draft' ||
      survey.status === 'pending_approval' ||
      survey.status === 'changes_requested')
  const approverName = survey.approval?.approverName ?? project?.policy.approverName ?? 'Hannah Lee'

  const needsApprovalBanner =
    survey.status === 'draft' && requireApproval && mainTab === 'edit'

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gray-100">
      <LifecycleSurveyBuilderChrome
        mainTab={mainTab}
        onMainTabChange={handleMainTab}
        distributeLocked={distributeLocked}
        workspaceTab={workspaceTab}
        onWorkspaceTabChange={(tab) => {
          if (tab !== 'workspace') {
            showToast({ variant: 'info', message: 'Coming soon' })
          }
          setWorkspaceTab(tab)
        }}
        onPreview={() => showToast({ variant: 'info', message: 'Preview opened' })}
        onAddSection={handleAddSection}
      />

      {needsApprovalBanner ? (
        <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-sm text-amber-950">
          <span className="flex items-center gap-2">
            <span className="wm-warning text-base text-amber-600" aria-hidden />
            This survey needs approval before send.
          </span>
          <button
            type="button"
            className="font-semibold text-amber-900 underline-offset-2 hover:underline"
            onClick={() => {
              setWorkspaceTab('workspace')
              window.dispatchEvent(new CustomEvent('ex-open-submit-approval'))
            }}
          >
            Submit for approval →
          </button>
        </div>
      ) : null}

      <div
        className={
          mainTab === 'distribute'
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-white'
            : 'min-h-0 flex-1 overflow-auto bg-white'
        }
      >
        {mainTab === 'distribute' && distributeLocked ? (
          <div className="flex flex-col items-center justify-center px-6 py-24">
            <div className="w-full max-w-md rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-amber-950">
                {survey.status === 'pending_approval'
                  ? `Awaiting approval from ${approverName}`
                  : 'This survey must be approved before it can be distributed.'}
              </p>
              {survey.status !== 'pending_approval' ? (
                <button
                  type="button"
                  className="mt-3 text-sm font-semibold text-[#1B87E6] hover:underline"
                  onClick={() => {
                    setMainTab('edit')
                    setWorkspaceTab('workspace')
                    window.dispatchEvent(new CustomEvent('ex-open-submit-approval'))
                  }}
                >
                  Submit for approval →
                </button>
              ) : null}
            </div>
          </div>
        ) : mainTab === 'distribute' ? (
          <StudyDistributionPage
            studyName={survey.title}
            surveyId={survey.id}
            embedded
            initialSubTab={searchParams.get('section') === 'headcount' ? 'collectorForms' : 'send'}
          />
        ) : mainTab === 'edit' && workspaceTab === 'workspace' ? (
          showApprovalRail ? (
            <ApprovalStatusPanelShell
              panel={
                <ApprovalStatusPanel
                  itemId={survey.id}
                  itemName={survey.title}
                  itemKind="survey"
                  status={survey.status}
                  approval={survey.approval}
                  requireApproval={requireApproval}
                  onStatusChange={handleApprovalChange}
                />
              }
            >
              <LifecycleSurveyWorkspaceCanvas survey={survey} onChange={setSurvey} />
            </ApprovalStatusPanelShell>
          ) : (
            <LifecycleSurveyWorkspaceCanvas survey={survey} onChange={setSurvey} />
          )
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
            <WuText size="sm" as="p" className="max-w-md text-gray-500">
              {mainTab !== 'edit'
                ? 'This tab is a placeholder in the prototype.'
                : workspaceTab === 'workspace'
                  ? 'Switch to Workspace to edit questions.'
                  : 'Coming soon'}
            </WuText>
            {mainTab !== 'edit' ? (
              <WuButton variant="secondary" className="mt-4" onClick={() => setMainTab('edit')}>
                Back to Edit
              </WuButton>
            ) : workspaceTab !== 'workspace' ? (
              <WuButton
                variant="secondary"
                className="mt-4"
                onClick={() => setWorkspaceTab('workspace')}
              >
                Back to Workspace
              </WuButton>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
