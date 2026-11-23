import { getCurrentUser } from '@/lib/userContext'
import type { AuditEntry } from '@/lib/agent/types'

const AUDIT_KEY = 'ex_agent_audit_log'
export const AUDIT_EVENT = 'ex-agent:audit-updated'

export function loadAuditLog(): AuditEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY)
    return raw ? (JSON.parse(raw) as AuditEntry[]) : []
  } catch {
    return []
  }
}

function estimateTokens(value: unknown) {
  return Math.max(12, Math.round(JSON.stringify(value ?? '').length / 4))
}

export function logAudit(
  entry: Omit<AuditEntry, 'id' | 'at' | 'userId' | 'userName' | 'tokensIn' | 'tokensOut'> &
    Partial<Pick<AuditEntry, 'tokensIn' | 'tokensOut'>>,
) {
  if (typeof window === 'undefined') return
  const user = getCurrentUser()
  const full: AuditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    tokensIn: entry.tokensIn ?? 1850 + estimateTokens(entry.params),
    tokensOut: entry.tokensOut ?? estimateTokens(entry.message) + 40,
    ...entry,
  }
  const next = [full, ...loadAuditLog()].slice(0, 500)
  window.localStorage.setItem(AUDIT_KEY, JSON.stringify(next))
  window.dispatchEvent(new CustomEvent(AUDIT_EVENT))
}

export function clearAuditLog() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(AUDIT_KEY)
  window.dispatchEvent(new CustomEvent(AUDIT_EVENT))
}
