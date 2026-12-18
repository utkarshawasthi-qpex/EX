import { APPROVAL_PERSONAS } from '@/data/mock-approvals'

export type ApprovalPersona = (typeof APPROVAL_PERSONAS)[number]

const STORAGE_KEY = 'ex_approval_persona_v1'
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

export function getApprovalPersona(): ApprovalPersona {
  const fallback = APPROVAL_PERSONAS.find((p) => p.id === 'utkarsh') ?? APPROVAL_PERSONAS[0]
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const id = JSON.parse(raw) as string
    return APPROVAL_PERSONAS.find((p) => p.id === id) ?? fallback
  } catch {
    return fallback
  }
}

export function setApprovalPersona(persona: ApprovalPersona) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persona.id))
  notify()
}

export function clearApprovalPersonaPreview() {
  if (typeof window === 'undefined') return
  const utkarsh = APPROVAL_PERSONAS.find((p) => p.id === 'utkarsh')
  if (utkarsh) setApprovalPersona(utkarsh)
}

export function isPreviewingAsApprover(persona = getApprovalPersona()): boolean {
  return persona.id !== 'utkarsh'
}

export function subscribeApprovalPersona(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getApprovalPersonaSnapshot() {
  return getApprovalPersona().id
}
