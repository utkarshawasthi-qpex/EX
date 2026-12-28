'use client'

import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import { ExHeaderSearch } from '@/components/studies/ExHeaderSearch'
import {
  SEEDED_HEADER_NOTIFICATIONS,
  type HeaderNotificationItem,
} from '@/data/mock-header-notifications'
import { countPendingApprovals } from '@/data/mock-approvals'
import {
  getFolderListVersion,
  loadFolders,
  subscribeFolders,
} from '@/data/mock-folders'
import { getProjectById } from '@/data/mock-projects'
import { getHeaderBreadcrumbs, isExLandingPath } from '@/lib/app-header'
import {
  clearApprovalPersonaPreview,
  getApprovalPersona,
  getApprovalPersonaSnapshot,
  isPreviewingAsApprover,
  subscribeApprovalPersona,
} from '@/lib/approvalPersona'
import { getSelectedFolderId, setSelectedFolderId, subscribeSelectedFolder } from '@/lib/folderContext'
import { getSurveyById } from '@/lib/mockDb'
import { cn } from '@/lib/utils'
import { useRosterStore } from '@/lib/rosterStore'
import {
  clearSessionUser,
  getCurrentUser,
  getExRole,
  isAccountAdmin,
  type AppUser,
} from '@/lib/userContext'
import type { IWuAppHeaderAccount } from '@npm-questionpro/wick-ui-lib'
import {
  getSurveyBuilderCrumb,
  subscribeSurveyBuilderCrumb,
} from '@/lib/surveyBuilderCrumb'

const WuAppHeaderBar = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuAppHeaderBar })),
  { ssr: false },
)
const WuAppHeaderHelp = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuAppHeaderHelp })),
  { ssr: false },
)
const WuAppHeaderAccount = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuAppHeaderAccount })),
  { ssr: false },
)

type ExSubModule = {
  id: string
  label: string
  icon: string
  href?: string
  badge?: string
  badgeTone?: 'blue' | 'grey'
  disabled?: boolean
}

const EX_SUB_MODULES: ExSubModule[] = [
  {
    id: 'surveys',
    label: 'Surveys',
    icon: 'wm-assignment',
    href: '/lifecycle',
  },
  {
    id: '360',
    label: '360 Feedback',
    icon: 'wm-donut-large',
    href: '/360',
  },
  {
    id: 'action-planning',
    label: 'Action Planning',
    icon: 'wm-playlist-add-check',
    href: '/lifecycle/analytics/action-plans',
    badge: 'NEW',
    badgeTone: 'blue',
  },
  {
    id: 'manager-portal',
    label: 'Manager Portal',
    icon: 'wm-supervisor-account',
    badge: 'PHASE 2',
    badgeTone: 'grey',
    disabled: true,
  },
]

export function ExAppHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { showToast } = useWuShowToast()
  const [user, setUser] = useState<AppUser | null>(null)
  const { setup } = useRosterStore()

  const [productMenuOpen, setProductMenuOpen] = useState(false)
  const [exExpanded, setExExpanded] = useState(true)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<HeaderNotificationItem[]>(
    SEEDED_HEADER_NOTIFICATIONS,
  )
  const [pendingApprovals, setPendingApprovals] = useState(0)
  const [dismissedNoticeCount, setDismissedNoticeCount] = useState(0)

  useEffect(() => {
    setPendingApprovals(countPendingApprovals())
  }, [pathname])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const migration = window.localStorage.getItem('ex_migration_banner_dismissed') === '1'
    const legacy = window.localStorage.getItem('ex_legacy_banner_dismissed') === '1'
    setDismissedNoticeCount((migration ? 1 : 0) + (legacy ? 1 : 0))
  }, [pathname])

  const productMenuRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const selectedFolderId = useSyncExternalStore(
    subscribeSelectedFolder,
    getSelectedFolderId,
    () => 'new-folks',
  )

  const folderRevision = useSyncExternalStore(
    subscribeFolders,
    getFolderListVersion,
    () => 0,
  )

  const surveyCrumb = useSyncExternalStore(
    subscribeSurveyBuilderCrumb,
    getSurveyBuilderCrumb,
    () => '',
  )

  const previewPersonaId = useSyncExternalStore(
    subscribeApprovalPersona,
    getApprovalPersonaSnapshot,
    () => 'utkarsh',
  )
  const previewPersona = getApprovalPersona()
  const previewingAs = previewPersonaId !== 'utkarsh' && isPreviewingAsApprover(previewPersona)

  const activeFolderLabel = useMemo(() => {
    if (selectedFolderId === 'all-folders') return 'All folders'
    if (selectedFolderId === 'new-folks') return setup.folderName || 'New folks'
    const match = loadFolders().find((folder) => folder.id === selectedFolderId)
    return match?.name ?? 'New folks'
  }, [folderRevision, selectedFolderId, setup.folderName])

  const isMigrationWizard = pathname.startsWith('/migration')

  const isSurveyEditor =
    /^\/lifecycle\/surveys\/[^/]+\/edit/.test(pathname) ||
    /^\/360\/surveys\/[^/]+\/edit/.test(pathname)

  const surveyEditorCrumbs = (() => {
    if (!isSurveyEditor) return null
    const parts = pathname.split('/').filter(Boolean)
    // /lifecycle/surveys/:id/edit or /360/surveys/:id/edit
    const surveyId = parts[2] ?? ''
    let projectLabel = 'Project'
    let projectHref = '/lifecycle'
    if (pathname.startsWith('/lifecycle/surveys/')) {
      const survey = getSurveyById(surveyId)
      const project = survey?.projectId ? getProjectById(survey.projectId) : undefined
      if (project) {
        projectLabel = project.name
        projectHref = `/lifecycle/projects/${project.id}`
      } else {
        projectLabel = 'Engineering Pulse'
        projectHref = '/lifecycle/projects/proj_engineering_pulse'
      }
    } else if (pathname.startsWith('/360/surveys/')) {
      projectLabel =
        surveyId === 'surv360_review_7' ? 'All-hands Engagement' : 'Engineering Pulse'
      projectHref =
        surveyId === 'surv360_review_7'
          ? '/lifecycle/projects/proj_allhands_engagement'
          : '/lifecycle/projects/proj_engineering_pulse'
    }
    return [
      { label: activeFolderLabel, href: '/lifecycle' },
      { label: projectLabel, href: projectHref },
      { label: surveyCrumb || 'Survey', href: pathname },
    ]
  })()

  const accountAdmin = Boolean(user && isAccountAdmin(user))

  const baseBreadcrumbs = pathname.startsWith('/approvals')
    ? [{ label: 'Approvals', href: '/approvals' }]
    : isMigrationWizard
      ? [{ label: 'Architecture Migration', href: '/migration' }]
      : isExLandingPath(pathname) && selectedFolderId === 'all-folders'
        ? [{ label: 'All folders', href: '/lifecycle?folder=all-folders' }]
        : surveyEditorCrumbs
          ? surveyEditorCrumbs
          : getHeaderBreadcrumbs(pathname, activeFolderLabel)

  const breadcrumbs =
    accountAdmin &&
    selectedFolderId !== 'all-folders' &&
    !pathname.startsWith('/approvals') &&
    !isMigrationWizard &&
    baseBreadcrumbs[0]?.label !== 'All folders'
      ? [
          { label: 'All folders', href: '/lifecycle?folder=all-folders' },
          ...baseBreadcrumbs,
        ]
      : baseBreadcrumbs

  const unreadCount = notifications.filter((item) => item.unread).length

  useEffect(() => {
    setUser(getCurrentUser())
  }, [pathname])

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node
      if (productMenuRef.current && !productMenuRef.current.contains(target)) {
        setProductMenuOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProductMenuOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  function isSubModuleActive(mod: ExSubModule): boolean {
    if (mod.id === 'surveys') {
      return (
        pathname === '/lifecycle' ||
        pathname === '/studies' ||
        pathname.startsWith('/lifecycle/projects') ||
        pathname.startsWith('/lifecycle/surveys') ||
        pathname.startsWith('/lifecycle/roster')
      )
    }
    if (mod.id === '360') {
      return pathname.startsWith('/360')
    }
    if (mod.id === 'action-planning') {
      return pathname.startsWith('/lifecycle/analytics/action-plans')
    }
    return false
  }

  const headerUser: IWuAppHeaderAccount = {
    profile: {
      title: user?.name ?? 'QuestionPro Admin',
      subtitle: getExRole(user ?? undefined) ?? user?.role ?? 'QuestionPro',
      initials: (user?.name ?? 'UA')
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      companyName: 'QuestionPro',
    },
    settings: [
      {
        canDisplay: true,
        title: 'Account settings',
        url: '/lifecycle/settings',
      },
    ],
  }

  function handleLogout() {
    clearSessionUser()
    showToast({ variant: 'success', message: 'Signed out' })
    router.push('/login')
  }

  function handleExitImpersonation() {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('pp_impersonating')
    }
    setUser(getCurrentUser())
    showToast({ variant: 'success', message: 'Returned to admin view' })
    router.push('/lifecycle')
  }

  function handleNotificationClick(item: HeaderNotificationItem) {
    setNotifications((current) =>
      current.map((n) => (n.id === item.id ? { ...n, unread: false } : n)),
    )
    setNotifOpen(false)
    if (item.href) {
      router.push(item.href)
    }
  }

  function handleMarkAllRead() {
    setNotifications((current) => current.map((n) => ({ ...n, unread: false })))
    showToast({ variant: 'success', message: 'All notifications marked as read' })
  }

  return (
    <div className="sticky top-0 z-50 w-full">
      <header
        className={cn(
          'relative flex h-12 items-center justify-between bg-[#041f49] text-white wu-bg-blue-switcher',
          isMigrationWizard && 'pointer-events-none select-none opacity-85',
        )}
        aria-disabled={isMigrationWizard || undefined}
      >
        {/* Product switcher dropdown */}
        <div ref={productMenuRef} className="relative flex h-full shrink-0 items-center">
          <button
            type="button"
            onClick={() => {
              setProductMenuOpen((open) => !open)
              setNotifOpen(false)
            }}
            aria-expanded={productMenuOpen}
            aria-haspopup="menu"
            className="flex h-full items-center gap-2.5 border-r border-white/15 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            <span className="flex size-6 items-center justify-center rounded bg-[#1B87E6] text-xs font-bold text-white">
              EX
            </span>
            <span className="whitespace-nowrap">Employee Experience</span>
            <span
              className={cn(
                'wm-expand-more text-base text-white/80 transition-transform',
                productMenuOpen && 'rotate-180',
              )}
              aria-hidden
            />
          </button>

          {productMenuOpen && (
            <div
              role="menu"
              className="absolute left-2 top-full z-50 mt-1.5 w-[280px] rounded-lg border border-gray-200 bg-white py-2 text-gray-900 shadow-xl"
            >
              <button
                type="button"
                onClick={() => setExExpanded((open) => !open)}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left hover:bg-gray-50"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded bg-[#041f49] text-xs font-bold text-white">
                    EX
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[#041f49]">Employee Experience</div>
                    <div className="text-[11px] text-gray-500">Listening &amp; engagement suite</div>
                  </div>
                </div>
                <span
                  className={cn(
                    'wm-expand-more text-base text-gray-500 transition-transform',
                    exExpanded && 'rotate-180',
                  )}
                  aria-hidden
                />
              </button>

              {exExpanded && (
                <div className="mt-1 border-t border-gray-100 px-2 pt-1.5">
                  {EX_SUB_MODULES.map((mod) => {
                    const active = isSubModuleActive(mod)
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        disabled={mod.disabled}
                        role="menuitem"
                        onClick={() => {
                          if (mod.disabled || !mod.href) return
                          setProductMenuOpen(false)
                          router.push(mod.href)
                        }}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                          mod.disabled
                            ? 'cursor-not-allowed text-gray-400'
                            : active
                              ? 'bg-blue-50 font-medium text-[#1B87E6]'
                              : 'text-gray-700 hover:bg-gray-100',
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              mod.icon,
                              'text-base',
                              mod.disabled
                                ? 'text-gray-300'
                                : active
                                  ? 'text-[#1B87E6]'
                                  : 'text-gray-500',
                            )}
                            aria-hidden
                          />
                          <span>{mod.label}</span>
                        </span>
                        {mod.badge && (
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                              mod.badgeTone === 'blue'
                                ? 'bg-blue-100 text-[#1B87E6]'
                                : 'bg-gray-100 text-gray-500',
                            )}
                          >
                            {mod.badge}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Breadcrumb */}
        <nav
          className="flex min-w-0 flex-1 items-center gap-2 px-4 text-xs text-white"
          aria-label="Breadcrumb"
        >
          {breadcrumbs.map((crumb, index) => (
            <span key={`${crumb.href}_${index}`} className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                className={cn(
                  'truncate hover:text-white',
                  index === breadcrumbs.length - 1 ? 'text-white' : 'text-white/70',
                )}
                onClick={() => {
                  if (crumb.href.includes('folder=all-folders')) {
                    setSelectedFolderId('all-folders')
                  }
                  router.push(crumb.href)
                }}
              >
                {crumb.label}
              </button>
              {index < breadcrumbs.length - 1 && (
                <span className="text-white/40" aria-hidden>
                  ›
                </span>
              )}
            </span>
          ))}
        </nav>

        {/* Right utility bar */}
        <section className="flex shrink-0 items-center justify-end gap-2 pr-4">
          <WuAppHeaderBar className="!w-auto !min-w-0 !flex-none">
            <ExHeaderSearch />
          </WuAppHeaderBar>
          <button
            type="button"
            className="rounded-full bg-[#ffb21a] px-3 py-1 text-xs font-semibold text-white hover:opacity-90"
            onClick={() => showToast({ variant: 'info', message: 'Upgrade options opened' })}
          >
            Upgrade Now
          </button>
          <WuAppHeaderHelp />

          {dismissedNoticeCount > 0 && (
            <button
              type="button"
              className="hidden items-center gap-1 rounded-full border border-white/30 px-2.5 py-1 text-[11px] text-white/90 transition-colors hover:bg-white hover:text-[#041f49] lg:inline-flex"
              onClick={() => {
                window.localStorage.removeItem('ex_migration_banner_dismissed')
                window.localStorage.removeItem('ex_legacy_banner_dismissed')
                setDismissedNoticeCount(0)
                router.push('/lifecycle')
              }}
            >
              You have {dismissedNoticeCount} account notice
              {dismissedNoticeCount === 1 ? '' : 's'} — view →
            </button>
          )}

          <button
            type="button"
            className="relative inline-flex items-center gap-1.5 rounded-full border border-white/40 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white hover:text-[#041f49]"
            onClick={() => router.push('/approvals')}
            aria-label="Approvals"
          >
            <span className="wm-check-circle text-sm" aria-hidden />
            Approvals
            {pendingApprovals > 0 ? (
              <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[#ffb21a] px-1 text-[10px] font-bold text-[#041f49]">
                {pendingApprovals}
              </span>
            ) : null}
          </button>

          {user && !user.isImpersonating && (getExRole(user) || previewingAs) ? (
            <div className="flex items-center gap-1.5">
              {previewingAs ? (
                <>
                  <span className="inline-flex max-w-[200px] items-center truncate rounded-full border border-amber-300/80 bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                    Previewing: {previewPersona.name}
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-white/90 underline-offset-2 hover:underline"
                    onClick={() => clearApprovalPersonaPreview()}
                  >
                    Return to my view
                  </button>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center rounded-full border border-white/35 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                    {getExRole(user)}
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-white/90 underline-offset-2 hover:underline"
                    onClick={() => {
                      clearSessionUser()
                      router.push('/login')
                    }}
                  >
                    Switch role
                  </button>
                </>
              )}
            </div>
          ) : null}

          {/* Notification bell + 320px popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              className="relative flex size-8 items-center justify-center rounded-full border border-white text-white transition-colors hover:bg-white hover:text-[#041f49]"
              aria-label="Notifications"
              aria-expanded={notifOpen}
              onClick={() => {
                setNotifOpen((open) => !open)
                setProductMenuOpen(false)
              }}
            >
              <span className="wm-notifications text-xl" aria-hidden />
              {unreadCount > 0 && (
                <span
                  className="absolute right-0.5 top-0.5 size-2 rounded-full bg-[#ffb21a] ring-2 ring-[#041f49]"
                  aria-hidden
                />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-[320px] rounded-lg border border-gray-200 bg-white text-gray-900 shadow-xl">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <span className="text-sm font-semibold text-[#041f49]">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1B87E6]">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                <ul className="divide-y divide-gray-100">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(item)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50',
                          item.unread && 'bg-blue-50/35',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full',
                            item.unread
                              ? 'bg-blue-100 text-[#1B87E6]'
                              : 'bg-gray-100 text-gray-500',
                          )}
                        >
                          <span className={`${item.icon} text-base`} aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              'text-xs leading-snug text-gray-800',
                              item.unread && 'font-medium text-gray-900',
                            )}
                          >
                            {item.title}
                          </p>
                          <p className="mt-1 text-[11px] text-gray-500">{item.timestamp}</p>
                        </div>
                        {item.unread && (
                          <span
                            className="mt-1.5 size-2 shrink-0 rounded-full bg-[#1B87E6]"
                            aria-hidden
                          />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-gray-100 px-4 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-[#1B87E6] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
              </div>
            )}
          </div>

          <WuAppHeaderAccount user={headerUser} onLogout={handleLogout} />
        </section>
      </header>

      {user?.isImpersonating && (
        <div className="flex w-full items-center justify-between bg-amber-500 px-4 py-2 text-sm text-white">
          <span>
            Viewing portal as {user.name} ({user.email})
          </span>
          <button
            type="button"
            className="cursor-pointer font-medium text-white underline"
            onClick={handleExitImpersonation}
          >
            Exit Employee View
          </button>
        </div>
      )}
    </div>
  )
}
