const LANDING_KEY = 'ex_account_admin_landing_folder'

const listeners = new Set<() => void>()
let landingRevision = 0

function notifyLandingStore(): void {
  landingRevision += 1
  listeners.forEach((listener) => listener())
}

export function getDefaultLandingFolderId(): string | null {
  if (typeof window === 'undefined') return null
  const value = window.localStorage.getItem(LANDING_KEY)
  return value && value !== 'all-folders' ? value : null
}

export function setDefaultLandingFolderId(folderId: string | null): void {
  if (typeof window === 'undefined') return
  if (!folderId || folderId === 'all-folders') {
    window.localStorage.removeItem(LANDING_KEY)
  } else {
    window.localStorage.setItem(LANDING_KEY, folderId)
  }
  notifyLandingStore()
}

export function subscribeDefaultLanding(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getLandingStoreVersion(): number {
  return landingRevision
}

export function resolveAccountAdminLandingPath(): string {
  const landing = getDefaultLandingFolderId()
  if (landing) return '/lifecycle'
  return '/lifecycle?folder=all-folders'
}
