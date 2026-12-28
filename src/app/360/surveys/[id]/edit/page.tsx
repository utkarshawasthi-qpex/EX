'use client'

import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { DesignPanel } from '@/components/modules/feedback360/DesignPanel'
import { DistributePanel } from '@/components/modules/feedback360/DistributePanel'
import { LanguagesPanel } from '@/components/modules/feedback360/LanguagesPanel'
import { ManageDataPanel } from '@/components/modules/feedback360/ManageDataPanel'
import { MediaLibraryPanel } from '@/components/modules/feedback360/MediaLibraryPanel'
import { ReportBuilder } from '@/components/modules/feedback360/ReportBuilder'
import { SurveyDataPanel } from '@/components/modules/feedback360/SurveyDataPanel'
import { SettingsPanel } from '@/components/modules/feedback360/SettingsPanel'
import { WorkspacePanel } from '@/components/modules/feedback360/WorkspacePanel'
import {
  LifecycleSurveyBuilderChrome,
  type SurveyBuilderMainTab,
  type SurveyBuilderSubTab,
  type SurveyBuilderWorkspaceTab,
} from '@/components/modules/lifecycle/LifecycleSurveyBuilderChrome'
import type { DistributeSection } from '@/components/modules/feedback360/DistributePanel'

type AnalyticsSection = 'data' | 'individualReports'
import {
  ApprovalStatusPanel,
  ApprovalStatusPanelShell,
} from '@/components/approvals/ApprovalStatusPanel'
import type { Survey360, Survey360Section, Survey360Status } from '@/data/mock/surveys360'
import { getSurvey360ById, saveSurvey360 } from '@/lib/surveys360Storage'
import { setSurveyBuilderCrumb } from '@/lib/surveyBuilderCrumb'
import type { SurveyStatus } from '@/types'

const DISTRIBUTE_TABS: SurveyBuilderSubTab[] = [
  { id: 'deployments', label: 'Deployments', icon: 'wm-grid-view' },
  { id: 'send', label: 'Send', icon: 'wm-mail' },
  { id: 'reportOptions', label: 'Report options', icon: 'wm-build' },
  { id: 'portal', label: 'Portal', icon: 'wm-description' },
]

const ANALYTICS_TABS: SurveyBuilderSubTab[] = [
  { id: 'data', label: 'Data', icon: 'wc-analytics' },
  { id: 'individualReports', label: 'Individual reports', icon: 'wm-person' },
]

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuText = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)

export default function Survey360EditPage() {
  const params = useParams()
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const surveyId = typeof params.id === 'string' ? params.id : ''

  const [survey, setSurvey] = useState<Survey360 | null>(null)
  const [loading, setLoading] = useState(true)
  const [mainTab, setMainTab] = useState<SurveyBuilderMainTab>('edit')
  const [editSubTab, setEditSubTab] = useState<SurveyBuilderWorkspaceTab>('workspace')
  const [distributeSection, setDistributeSection] = useState<DistributeSection>('deployments')
  const [analyticsSection, setAnalyticsSection] = useState<AnalyticsSection>('data')
  useEffect(() => {
    if (typeof window === 'undefined') return
    const search = new URLSearchParams(window.location.search)
    const tab = search.get('tab')
    if (tab === 'distribute' || tab === 'manageData' || tab === 'analytics' || tab === 'edit') {
      setMainTab(tab)
    }
    if (search.get('section') === 'individualReports') {
      setMainTab('analytics')
      setAnalyticsSection('individualReports')
    }
    const loaded = getSurvey360ById(surveyId)
    setSurvey(loaded ?? null)
    setLoading(false)
  }, [surveyId])

  function handleChange(next: Survey360) {
    setSurvey(next)
    saveSurvey360(next)
  }

  useEffect(() => {
    setSurveyBuilderCrumb(survey?.title ?? '')
    return () => setSurveyBuilderCrumb('')
  }, [survey?.title])

  function handleAddSection() {
    if (!survey) return
    const newSection: Survey360Section = {
      id: `sec_${Date.now()}`,
      title: `Section ${survey.sections.length + 1}`,
      questions: [],
    }
    handleChange({ ...survey, sections: [...survey.sections, newSection] })
    setMainTab('edit')
    setEditSubTab('workspace')
    showToast({ variant: 'success', message: 'Section added' })
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <WuText size="sm" as="p" className="text-gray-400">
          Loading survey…
        </WuText>
      </div>
    )
  }

  if (!survey) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
        <WuText size="sm" as="p" className="mb-3 text-gray-600">
          Survey not found.
        </WuText>
        <WuButton variant="primary" onClick={() => router.push('/lifecycle')}>
          Back to studies
        </WuButton>
      </div>
    )
  }

  const distributeLocked =
    survey.status === 'draft' ||
    survey.status === 'pending_approval' ||
    survey.status === 'changes_requested'

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gray-100">
      <LifecycleSurveyBuilderChrome
        mainTab={mainTab}
        onMainTabChange={setMainTab}
        distributeLocked={distributeLocked}
        workspaceTab={editSubTab}
        onWorkspaceTabChange={setEditSubTab}
        onPreview={() => showToast({ variant: 'info', message: 'Preview opened' })}
        onAddSection={handleAddSection}
        subTabs={
          mainTab === 'distribute' && !distributeLocked
            ? DISTRIBUTE_TABS
            : mainTab === 'analytics'
              ? ANALYTICS_TABS
              : undefined
        }
        subTab={mainTab === 'distribute' ? distributeSection : analyticsSection}
        onSubTabChange={(id) => {
          if (mainTab === 'distribute') setDistributeSection(id as DistributeSection)
          else setAnalyticsSection(id as AnalyticsSection)
        }}
      />

      <main
        className={`min-h-0 flex-1 ${
          (mainTab === 'analytics' && analyticsSection === 'individualReports') || mainTab === 'distribute'
            ? 'overflow-hidden'
            : 'overflow-auto'
        }`}
      >
        {mainTab === 'edit' && editSubTab === 'workspace' && (
          <ApprovalStatusPanelShell
            panel={
              <ApprovalStatusPanel
                itemId={survey.id}
                itemName={survey.title}
                itemKind="360"
                status={survey.status as SurveyStatus}
                approval={{
                  requireApproval: true,
                  approverName: 'Hannah Lee',
                  projectId: 'proj_allhands_engagement',
                  projectName: 'All-hands Engagement',
                  folderId: 'new-folks',
                  folderName: 'New folks',
                  itemKind: '360',
                  changeRequestNote:
                    survey.status === 'changes_requested'
                      ? 'Add peer relationship coverage before launch.'
                      : undefined,
                  submittedAt:
                    survey.status === 'pending_approval' || survey.status === 'changes_requested'
                      ? 'Dec 8, 2026'
                      : undefined,
                  submitterName: 'Hannah Lee',
                }}
                requireApproval
                onStatusChange={(next, approval) => {
                  const mapped = next as Survey360Status
                  handleChange({ ...survey, status: mapped })
                  void approval
                }}
              />
            }
          >
            <WorkspacePanel survey={survey} onChange={handleChange} />
          </ApprovalStatusPanelShell>
        )}
        {mainTab === 'edit' && editSubTab === 'design' && (
          <DesignPanel survey={survey} onChange={handleChange} />
        )}
        {mainTab === 'edit' && editSubTab === 'settings' && (
          <SettingsPanel survey={survey} onChange={handleChange} />
        )}
        {mainTab === 'edit' && editSubTab === 'languages' && (
          <LanguagesPanel survey={survey} onChange={handleChange} />
        )}
        {mainTab === 'edit' && editSubTab === 'media' && (
          <MediaLibraryPanel survey={survey} onChange={handleChange} />
        )}
        {mainTab === 'distribute' && distributeLocked ? (
          <div className="flex flex-col items-center justify-center px-6 py-24">
            <div className="w-full max-w-md rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-amber-950">
                {survey.status === 'pending_approval'
                  ? 'Awaiting approval from Hannah Lee'
                  : 'This survey must be approved before it can be distributed.'}
              </p>
              {survey.status !== 'pending_approval' ? (
                <button
                  type="button"
                  className="mt-3 text-sm font-semibold text-[#1B87E6] hover:underline"
                  onClick={() => {
                    setMainTab('edit')
                    setEditSubTab('workspace')
                    window.dispatchEvent(new CustomEvent('ex-open-submit-approval'))
                  }}
                >
                  Submit for approval →
                </button>
              ) : null}
            </div>
          </div>
        ) : mainTab === 'distribute' ? (
          <div className="h-full min-h-0">
            <DistributePanel
              survey={survey}
              section={distributeSection}
              onSectionChange={setDistributeSection}
            />
          </div>
        ) : null}
        {mainTab === 'analytics' && analyticsSection === 'data' && survey ? (
          <SurveyDataPanel survey={survey} />
        ) : null}
        <div
          className={
            mainTab === 'analytics' && analyticsSection === 'individualReports' ? 'h-full min-h-0' : 'hidden'
          }
        >
          <ReportBuilder
            key={survey.id}
            survey={survey}
            onGoToDistribute={() => {
              setMainTab('distribute')
              setDistributeSection('deployments')
            }}
          />
        </div>
        {mainTab === 'manageData' && <ManageDataPanel survey={survey} />}
      </main>
    </div>
  )
}
