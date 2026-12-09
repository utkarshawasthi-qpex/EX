let selectedFolderId = 'new-folks'
const listeners = new Set<() => void>()

export function getSelectedFolderId(): string {
  return selectedFolderId
}

export function setSelectedFolderId(next: string): void {
  if (selectedFolderId === next) return
  selectedFolderId = next
  listeners.forEach((listener) => listener())
}

export function subscribeSelectedFolder(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
