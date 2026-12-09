'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useWuShowToast } from '@npm-questionpro/wick-ui-lib'
import {
  MigrationAnalysisScreen,
  MigrationConflictsScreen,
  MigrationPathSelectionScreen,
  MigrationWelcomeScreen,
} from '@/components/migration/MigrationStepsFirstHalf'
import {
  MigrationAdminMappingScreen,
  MigrationPreviewScreen,
  MigrationSuccessScreen,
} from '@/components/migration/MigrationStepsSecondHalf'
import {
  ADMIN_ROLE_MAPPING_ROWS,
  CAPABILITY_DIFF_ROWS,
  EMAIL_TEMPLATE_CONFLICTS,
  EMPLOYEE_CONFLICT_ROWS,
  MIGRATION_FOLDERS,
  type BrandingVariant,
  type EmployeeConflictWinner,
  type MappedRoleOption,
  type MigrationPathChoice,
  type UnmappedUserPolicy,
} from '@/data/mock-migration'
import { cn } from '@/lib/utils'

const WuButton = dynamic(
  () => import('@npm-questionpro/wick-ui-lib').then((m) => ({ default: m.WuButton })),
  { ssr: false },
)

const STEPS = [
  'Welcome',
  'Analysis',
  'Path',
  'Conflicts',
  'Admins',
  'Preview',
  'Complete',
] as const

export function MigrationWizardPage() {
  const router = useRouter()
  const { showToast } = useWuShowToast()

  const [step, setStep] = useState(0)
  const [commitModalOpen, setCommitModalOpen] = useState(false)

  // Step 2 state
  const [folderPaths, setFolderPaths] = useState<Record<string, MigrationPathChoice>>(() =>
    Object.fromEntries(MIGRATION_FOLDERS.map((f) => [f.id, f.defaultPath])),
  )
  const [mergedFolderName, setMergedFolderName] = useState('Acme Inc.')

  // Step 3 state
  const [employeeWinners, setEmployeeWinners] = useState<Record<string, EmployeeConflictWinner>>(
    () => Object.fromEntries(EMPLOYEE_CONFLICT_ROWS.map((r) => [r.id, r.defaultWinner])),
  )
  const [emailWinners, setEmailWinners] = useState<Record<string, string>>(() =>
    Object.fromEntries(EMAIL_TEMPLATE_CONFLICTS.map((r) => [r.id, r.defaultWinner])),
  )
  const [brandingWinner, setBrandingWinner] = useState<BrandingVariant['id']>('hr-admin')
  const [capabilityOverrides, setCapabilityOverrides] = useState<Record<string, boolean>>({})

  // Step 4 state
  const [roleMappings, setRoleMappings] = useState<Record<string, MappedRoleOption>>(() =>
    Object.fromEntries(ADMIN_ROLE_MAPPING_ROWS.map((r) => [r.id, r.defaultNewRole])),
  )
  const [unmappedPolicy, setUnmappedPolicy] = useState<UnmappedUserPolicy>('Keep as read-only')

  // ESC returns to previous screen (when no modal is open and between steps 1..5)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (commitModalOpen) return
      if (step > 0 && step < 6) {
        setStep((s) => Math.max(0, s - 1))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [step, commitModalOpen])

  function handleCancel() {
    showToast({ variant: 'info', message: 'Migration cancelled — no changes were made' })
    router.push('/lifecycle')
  }

  function handleBack() {
    if (step > 0 && step < 6) {
      setStep((s) => s - 1)
    }
  }

  function handleContinue() {
    if (step === 2 && !mergedFolderName.trim()) {
      showToast({ variant: 'error', message: 'Enter a name for the merged folder.' })
      return
    }
    if (step < 5) {
      setStep((s) => s + 1)
    }
  }

  function handleUseCanonicalForAll() {
    setEmployeeWinners(
      Object.fromEntries(EMPLOYEE_CONFLICT_ROWS.map((r) => [r.id, 'HR Admin' as const])),
    )
  }

  function handleToggleCapabilityOverride(id: string) {
    const row = CAPABILITY_DIFF_ROWS.find((r) => r.id === id)
    if (!row) return
    setCapabilityOverrides((prev) => {
      const current = prev[id] !== undefined ? prev[id] : row.mergedDefault
      return { ...prev, [id]: !current }
    })
  }

  return (
    <div className="flex min-h-[calc(100vh-48px)] flex-col bg-[#f7f9fc]">
      {/* Top 7-step progress indicator */}
      <div className="sticky top-0 z-30 border-b border-gray-200 bg-white px-6 py-3.5">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4">
          <ol className="flex flex-1 items-center justify-between gap-2">
            {STEPS.map((label, index) => {
              const isCurrent = index === step
              const isPast = index < step
              const canJumpBack = isPast && step < 6
              return (
                <li key={label} className="flex flex-1 items-center gap-2">
                  <button
                    type="button"
                    disabled={!canJumpBack}
                    onClick={() => {
                      if (canJumpBack) setStep(index)
                    }}
                    className={cn(
                      'flex items-center gap-2 text-left',
                      canJumpBack ? 'cursor-pointer' : 'cursor-default',
                    )}
                  >
                    <span
                      className={cn(
                        'size-3 shrink-0 rounded-full transition-colors',
                        isCurrent
                          ? 'bg-[#1B87E6] ring-4 ring-[#1B87E6]/20'
                          : isPast
                            ? 'bg-gray-400'
                            : 'border-2 border-gray-300 bg-white',
                      )}
                      aria-hidden
                    />
                    <span
                      className={cn(
                        'whitespace-nowrap text-xs',
                        isCurrent
                          ? 'font-semibold text-[#1B87E6]'
                          : isPast
                            ? 'font-medium text-gray-600'
                            : 'text-gray-400',
                      )}
                    >
                      {label}
                    </span>
                  </button>
                  {index < STEPS.length - 1 && (
                    <span
                      className={cn(
                        'h-px flex-1',
                        isPast ? 'bg-gray-400' : 'bg-gray-200',
                      )}
                      aria-hidden
                    />
                  )}
                </li>
              )
            })}
          </ol>

          {step < 6 && (
            <button
              type="button"
              onClick={handleCancel}
              className="shrink-0 text-xs font-medium text-gray-500 hover:text-gray-800 hover:underline"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Main centered content area (max-width 1200px) */}
      <div className="mx-auto w-full max-w-[1200px] flex-1 px-6 pb-28 pt-8">
        {step === 0 && <MigrationWelcomeScreen />}
        {step === 1 && <MigrationAnalysisScreen />}
        {step === 2 && (
          <MigrationPathSelectionScreen
            folderPaths={folderPaths}
            onChangePath={(id, path) => setFolderPaths((prev) => ({ ...prev, [id]: path }))}
            mergedFolderName={mergedFolderName}
            onChangeMergedFolderName={setMergedFolderName}
          />
        )}
        {step === 3 && (
          <MigrationConflictsScreen
            employeeWinners={employeeWinners}
            onChangeEmployeeWinner={(id, winner) =>
              setEmployeeWinners((prev) => ({ ...prev, [id]: winner }))
            }
            onUseCanonicalForAll={handleUseCanonicalForAll}
            emailWinners={emailWinners}
            onChangeEmailWinner={(id, winner) =>
              setEmailWinners((prev) => ({ ...prev, [id]: winner }))
            }
            brandingWinner={brandingWinner}
            onChangeBrandingWinner={setBrandingWinner}
            capabilityOverrides={capabilityOverrides}
            onToggleCapabilityOverride={handleToggleCapabilityOverride}
          />
        )}
        {step === 4 && (
          <MigrationAdminMappingScreen
            roleMappings={roleMappings}
            onChangeRoleMapping={(id, role) =>
              setRoleMappings((prev) => ({ ...prev, [id]: role }))
            }
            unmappedPolicy={unmappedPolicy}
            onChangeUnmappedPolicy={setUnmappedPolicy}
            mergedFolderName={mergedFolderName}
          />
        )}
        {step === 5 && (
          <MigrationPreviewScreen
            mergedFolderName={mergedFolderName}
            commitModalOpen={commitModalOpen}
            onCommitModalOpenChange={setCommitModalOpen}
            onCommitSuccess={() => {
              setStep(6)
              showToast({
                variant: 'success',
                message: 'Migration complete — rollback window active for 30 days',
              })
            }}
          />
        )}
        {step === 6 && <MigrationSuccessScreen mergedFolderName={mergedFolderName} />}
      </div>

      {/* Footer-fixed Back / Continue bar */}
      {step < 6 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 px-6 py-3.5 backdrop-blur-xs">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between">
            <div>
              {step === 0 ? (
                <WuButton variant="secondary" onClick={handleCancel}>
                  Cancel
                </WuButton>
              ) : (
                <WuButton variant="secondary" onClick={handleBack}>
                  Back
                </WuButton>
              )}
            </div>

            <div className="flex items-center gap-3">
              {step > 0 && (
                <span className="text-xs text-gray-400">Press ESC to go back</span>
              )}
              {step === 0 && (
                <WuButton variant="primary" onClick={handleContinue}>
                  Start analysis
                </WuButton>
              )}
              {step >= 1 && step <= 4 && (
                <WuButton variant="primary" onClick={handleContinue}>
                  Continue →
                </WuButton>
              )}
              {step === 5 && (
                <button
                  type="button"
                  onClick={() => setCommitModalOpen(true)}
                  className="rounded-md bg-[#1B87E6] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1572c4]"
                >
                  Commit migration
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
