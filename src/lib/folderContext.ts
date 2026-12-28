const SELECTED_FOLDER_KEY = 'ex_selected_folder'

let selectedFolderId = 'new-folks'
let hydratedFromSession = false
const listeners = new Set<() => void>()

function readSessionFolderId(): string {
  if (typeof window === 'undefined') return 'new-folks'
  return window.sessionStorage.getItem(SELECTED_FOLDER_KEY) || 'new-folks'
}

function persistSelectedFolder(next: string): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(SELECTED_FOLDER_KEY, next)
}

export function getSelectedFolderId(): string {
  if (typeof window !== 'undefined' && !hydratedFromSession) {
    selectedFolderId = readSessionFolderId()
    hydratedFromSession = true
  }
  return selectedFolderId
}

export function setSelectedFolderId(next: string): void {
  const current = getSelectedFolderId()
  persistSelectedFolder(next)
  if (current === next) return
  selectedFolderId = next
  listeners.forEach((listener) => listener())
}

export function subscribeSelectedFolder(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function hasSelectedFolderPreference(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.sessionStorage.getItem(SELECTED_FOLDER_KEY))
}
