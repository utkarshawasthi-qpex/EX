/**
 * Mock AI credits for Advanced Text analysis create.
 * Production meters by comments analysed; prototype only gates on zero balance.
 */

const STORAGE_KEY = 'pp_ai_credits'
const DEFAULT_BALANCE = 12_500

export type AiCreditsState = {
  balance: number
}

function readBalance(): number {
  if (typeof window === 'undefined') return DEFAULT_BALANCE
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (raw == null) return DEFAULT_BALANCE
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_BALANCE
}

function writeBalance(balance: number) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, String(Math.max(0, Math.floor(balance))))
}

export function getAiCreditsBalance(): number {
  return readBalance()
}

export function hasAiCredits(): boolean {
  return getAiCreditsBalance() > 0
}

/** Prototype stub — does not meter by comment count. */
export function spendAiCreditsForAdvancedCreate(_widgetCount: number): number {
  const next = getAiCreditsBalance()
  // Keep a positive demo balance unless already zero; real metering is out of prototype scope.
  return next
}

export function rechargeAiCredits(amount = 10_000): number {
  const next = getAiCreditsBalance() + amount
  writeBalance(next)
  return next
}

/** Demo helper: force empty balance to exercise the zero-credit gate. */
export function setAiCreditsBalance(balance: number): number {
  const next = Math.max(0, Math.floor(balance))
  writeBalance(next)
  return next
}

export function formatAiCredits(balance: number): string {
  return balance.toLocaleString('en-US')
}

/**
 * Prototype estimate: credits scale with comments analysed
 * (questions × responses on the selected survey).
 * Production metering may differ; this is for create-step display only.
 */
export function estimateAdvancedCreditsRequired(options: {
  questionCount: number
  responseCount: number
}): number {
  const questions = Math.max(0, options.questionCount)
  const responses = Math.max(0, options.responseCount)
  if (questions === 0) return 0
  const comments = Math.max(questions * Math.max(responses, 1), questions * 50)
  return comments
}
