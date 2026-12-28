'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  findDemoAccount,
  type DemoAccount,
} from '@/data/mock-demo-accounts'
import { setSelectedFolderId } from '@/lib/folderContext'
import {
  getDefaultLandingFolderId,
  resolveAccountAdminLandingPath,
} from '@/lib/folderLanding'
import { loadFolders } from '@/data/mock-folders'
import { demoAccountToUser, setSessionUser } from '@/lib/userContext'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuButton })),
  { ssr: false },
)
const WuInput = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuInput })),
  { ssr: false },
)
const WuFormGroup = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuFormGroup })),
  { ssr: false },
)
const WuTypography = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((mod) => ({ default: mod.WuText })),
  { ssr: false },
)

function roleBadgeClass(role: DemoAccount['role']) {
  if (role === 'Account Admin') return 'bg-[#041f49] text-white'
  if (role === 'Folder Admin') return 'bg-[#1B87E6] text-white'
  return 'bg-slate-600 text-white'
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  function landAccountAdmin() {
    const landing = getDefaultLandingFolderId()
    if (landing && loadFolders().some((folder) => folder.id === landing)) {
      setSelectedFolderId(landing)
    } else {
      setSelectedFolderId('all-folders')
    }
    router.push(resolveAccountAdminLandingPath())
  }

  function enterAs(account: DemoAccount) {
    setIsLoading(true)
    setError('')
    window.setTimeout(() => {
      setSessionUser(demoAccountToUser(account))
      if (account.role === 'Account Admin') {
        landAccountAdmin()
        return
      }
      if (account.folderId) {
        setSelectedFolderId(account.folderId)
      }
      router.push(account.homePath)
    }, 200)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsLoading(true)

    window.setTimeout(() => {
      const account = findDemoAccount(email, password)
      if (!account) {
        setError('Unknown credentials. Use one of the demo accounts below.')
        setIsLoading(false)
        return
      }
      setSessionUser(demoAccountToUser(account))
      if (account.role === 'Account Admin') {
        landAccountAdmin()
        return
      }
      if (account.folderId) {
        setSelectedFolderId(account.folderId)
      }
      router.push(account.homePath)
    }, 200)
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-6 py-12">
      <section className="w-full max-w-2xl rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <WuTypography size="lg" as="div" className="font-semibold text-[#041f49]">
            QuestionPro Employee Experience
          </WuTypography>
          <WuTypography size="sm" as="div" className="mt-1 text-gray-500">
            Sign in as Account, Folder, or Project Admin to see that level&apos;s view
          </WuTypography>
        </div>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <WuFormGroup
            Label="Email"
            Input={
              <WuInput
                type="email"
                variant="outlined"
                placeholder="utkarsh.awasthi@questionpro.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                invalid={Boolean(error)}
              />
            }
          />

          <WuFormGroup
            Label="Password"
            Hint={`All demo accounts use ${DEMO_PASSWORD}`}
            Input={
              <WuInput
                type="password"
                variant="outlined"
                placeholder={DEMO_PASSWORD}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                invalid={Boolean(error)}
              />
            }
          />

          {error && (
            <WuTypography size="sm" as="div" className="text-red-600">
              {error}
            </WuTypography>
          )}

          <WuButton type="submit" variant="primary" loading={isLoading} disabled={isLoading}>
            Sign In
          </WuButton>
        </form>

        <div className="mt-8 border-t border-gray-100 pt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#041f49]">Demo accounts</h2>
            <span className="text-xs text-gray-500">
              Password for all: <code className="rounded bg-gray-100 px-1.5 py-0.5">{DEMO_PASSWORD}</code>
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.id}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setEmail(account.email)
                  setPassword(account.password)
                  enterAs(account)
                }}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg border border-gray-200 bg-gray-50/60 px-4 py-3 text-left transition-colors hover:border-[#1B87E6] hover:bg-blue-50/40',
                  isLoading && 'opacity-60',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                    roleBadgeClass(account.role),
                  )}
                >
                  {account.role}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-gray-900">{account.name}</div>
                  <div className="truncate text-xs text-gray-600">{account.email}</div>
                  <div className="mt-1 text-xs text-gray-500">{account.sees}</div>
                  {account.projectName && (
                    <div className="mt-0.5 text-xs font-medium text-[#1B87E6]">
                      Lands in: {account.projectName}
                    </div>
                  )}
                  {account.role === 'Folder Admin' && account.folderName && (
                    <div className="mt-0.5 text-xs font-medium text-[#1B87E6]">
                      Lands in: {account.folderName} folder
                    </div>
                  )}
                  {account.role === 'Account Admin' && (
                    <div className="mt-0.5 text-xs font-medium text-[#1B87E6]">
                      Lands in: All folders, or your default landing folder
                    </div>
                  )}
                </div>
                <span className="shrink-0 self-center text-xs font-medium text-[#1B87E6]">
                  Enter →
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
