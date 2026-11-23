'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { IWuTabItem } from '@npm-questionpro/wick-ui-lib'
import { AgentAuditTab } from '@/components/modules/analytics/admin/AgentAuditTab'
import { DownloadCenterTab } from '@/components/modules/analytics/admin/DownloadCenterTab'
import { TextAnalysisTaxonomyTab } from '@/components/modules/analytics/admin/TextAnalysisTaxonomyTab'
import { PageContent } from '@/components/shared/PageContent'
import { PageHeader } from '@/components/shared/PageHeader'
import { PageShell } from '@/components/shared/PageShell'
import { mockDownloadJobs, type DownloadJob } from '@/data/mock/adminDownloads'
import { mockTextAnalysisTaxonomy, type TaxonomyIndustry } from '@/data/mock/textAnalysisTaxonomy'
import { isAdminContext } from '@/lib/userContext'
import { useExAgentCommand } from '@/lib/useExAgentCommand'
import type { ExAgentCommand } from '@/lib/exAgent'

const WuTab = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuTab })),
  { ssr: false },
)

export default function PortalAdminPage() {
  const router = useRouter()
  const [jobs, setJobs] = useState<DownloadJob[]>(mockDownloadJobs)
  const [industries, setIndustries] = useState<TaxonomyIndustry[]>(mockTextAnalysisTaxonomy)
  const [tab, setTab] = useState('download-center')
  const [requestUpload, setRequestUpload] = useState(false)

  const onAgentCommand = useCallback((command: ExAgentCommand) => {
    if (command.type === 'open-admin-tab') {
      setTab(command.tab)
      return
    }
    if (command.type === 'open-upload-taxonomy') {
      setTab('text-analysis')
      setRequestUpload(true)
    }
  }, [])

  useExAgentCommand(['open-admin-tab', 'open-upload-taxonomy'], onAgentCommand)

  useEffect(() => {
    if (!isAdminContext()) {
      router.replace('/lifecycle/analytics/list')
    }
  }, [router])

  const tabs = useMemo<IWuTabItem[]>(
    () => [
      {
        value: 'download-center',
        Trigger: 'Download Center',
        Content: (
          <div className="pt-4">
            <DownloadCenterTab jobs={jobs} onChange={setJobs} />
          </div>
        ),
      },
      {
        value: 'text-analysis',
        Trigger: 'Text analysis',
        Content: (
          <div className="pt-4">
            <TextAnalysisTaxonomyTab
              industries={industries}
              onChange={setIndustries}
              requestUpload={requestUpload}
              onRequestUploadHandled={() => setRequestUpload(false)}
            />
          </div>
        ),
      },
      {
        value: 'agent-audit',
        Trigger: 'Agent audit log',
        Content: (
          <div className="pt-4">
            <AgentAuditTab />
          </div>
        ),
      },
    ],
    [industries, jobs, requestUpload],
  )

  if (!isAdminContext()) {
    return null
  }

  return (
    <PageShell>
      <PageHeader title="Admin" className="bg-white" />
      <PageContent>
        <WuTab items={tabs} value={tab} onValueChange={setTab} />
      </PageContent>
    </PageShell>
  )
}
