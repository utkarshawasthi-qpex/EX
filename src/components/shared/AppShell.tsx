'use client'

import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ExAppHeader } from '@/components/studies/ExAppHeader'
import { AppFooter } from '@/components/shared/AppFooter'
import { ExAgent } from '@/components/ex-agent/ExAgent'
import { AnalyticsPortalShell } from '@/components/shared/AnalyticsPortalShell'
import { LifecycleSidebar } from '@/components/shared/LifecycleSidebar'
import { isEmployeeListPath, isExLandingPath } from '@/lib/app-header'
import { getCurrentUser, isEmployeeContext, isProjectAdmin } from '@/lib/userContext'

const WuToast = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuToast })),
  { ssr: false },
)

function CurrentSidebar() {
  return <LifecycleSidebar collapsed={false} />
}

function ChromeShell({
  children,
  showSidebar,
}: {
  children: React.ReactNode
  showSidebar: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <ExAppHeader />
      <div className="flex min-h-0 flex-1">
        {showSidebar ? <CurrentSidebar /> : null}
        <main className="min-h-0 min-w-0 flex-1 overflow-auto bg-white">{children}</main>
      </div>
      <AppFooter />
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [employeeMode, setEmployeeMode] = useState(false)
  const isLifecycleSurveyEditor = /^\/lifecycle\/surveys\/[^/]+\/edit$/.test(pathname)
  const is360SurveyEditor = /^\/360\/surveys\/[^/]+\/edit/.test(pathname)
  const isAnalyticsPortal = pathname.startsWith('/lifecycle/analytics')
  const isPublicShare = pathname.startsWith('/share/')
  const isLanding = isExLandingPath(pathname)
  const isEmployeeList = isEmployeeListPath(pathname)
  const isProjectWorkspace = /^\/lifecycle\/projects\/[^/]+/.test(pathname)
  const isMigrationWizard = pathname.startsWith('/migration')
  const isApprovalsInbox = pathname.startsWith('/approvals')

  useEffect(() => {
    setEmployeeMode(isEmployeeContext())
  }, [pathname])

  useEffect(() => {
    if (employeeMode && !pathname.startsWith('/lifecycle/analytics') && !isPublicShare) {
      router.replace('/lifecycle/analytics')
    }
  }, [employeeMode, isPublicShare, pathname, router])

  useEffect(() => {
    // Project Admins stay inside their assigned project workspace.
    if (pathname === '/login' || isPublicShare) return
    const user = getCurrentUser()
    if (!isProjectAdmin(user) || !user.projectId) return
    const allowed =
      pathname.startsWith(`/lifecycle/projects/${user.projectId}`) ||
      pathname.startsWith('/lifecycle/surveys/') ||
      pathname.startsWith('/360/surveys/')
    if (!allowed) {
      router.replace(`/lifecycle/projects/${user.projectId}`)
    }
  }, [pathname, router, isPublicShare])

  // Public share links are chrome-free so recipients see only the dashboard.
  if (pathname === '/login' || isPublicShare) {
    return (
      <>
        <WuToast />
        {children}
      </>
    )
  }

  // EX Agent is portal-only (analytics). Not on survey editors, 360, roster, etc.
  const showExAgent = isAnalyticsPortal || employeeMode

  if (isLifecycleSurveyEditor || is360SurveyEditor) {
    return (
      <>
        <WuToast />
        <div className="flex h-screen flex-col overflow-hidden bg-white">
          <ExAppHeader />
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </div>
      </>
    )
  }

  if (employeeMode) {
    return (
      <>
        <WuToast />
        <AnalyticsPortalShell>{children}</AnalyticsPortalShell>
        {showExAgent ? <ExAgent /> : null}
      </>
    )
  }

  return (
    <>
      <WuToast />
      {isAnalyticsPortal ? (
        <AnalyticsPortalShell>{children}</AnalyticsPortalShell>
      ) : (
        <ChromeShell
          showSidebar={
            !isLanding &&
            !isEmployeeList &&
            !isProjectWorkspace &&
            !isMigrationWizard &&
            !isApprovalsInbox &&
            !pathname.startsWith('/360')
          }
        >
          {children}
        </ChromeShell>
      )}
      {showExAgent ? <ExAgent /> : null}
    </>
  )
}
