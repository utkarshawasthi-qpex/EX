import { STUDY_FOLDERS } from '@/data/mock-studies'
import { MIGRATION_FOLDERS } from '@/data/mock-migration'
import {
  DEFAULT_FOLDER_CAPABILITIES,
  type FolderCapabilitiesState,
} from '@/data/mock-folder-admin'

export type ExFolder = {
  id: string
  name: string
  description: string
  intendedUse: string
  folderAdminName: string
  employeeCount: number
  capabilities: FolderCapabilitiesState
}

const FOLDERS_STORAGE_KEY = 'ex_folders_v1'

const SEED_INTENDED_USE: Record<string, string> = {
  'new-folks': 'Primary workforce directory for new-hire and cross-functional pulse programs.',
  'ca-500': 'California AB 500 compliance cohort and localized listening.',
  'eng-legacy': 'Legacy Engineering directory retained for migration comparison.',
  'sales-legacy': 'Legacy Sales directory retained for migration comparison.',
  'hr-legacy': 'Canonical HR Admin employee list (legacy architecture).',
}

const SEED_DESCRIPTION: Record<string, string> = {
  'new-folks':
    'Consolidated folder for Engineering, Sales, and company-wide engagement after refactor.',
  'ca-500': 'Dedicated roster for CA-500 employees and operations surveys.',
  'eng-legacy': 'Pre-refactor Engineering surveys and employee snapshot.',
  'sales-legacy': 'Pre-refactor Sales surveys and employee snapshot.',
  'hr-legacy': 'Historical HR Admin folder with canonical company roster.',
}

function seedFolders(): ExFolder[] {
  const folderIds = STUDY_FOLDERS.filter((f) => f.value !== 'all-folders').map((f) => f.value)
  return folderIds.map((id) => {
    const studyFolder = STUDY_FOLDERS.find((f) => f.value === id)
    const migration = MIGRATION_FOLDERS.find((f) => f.id === id)
    return {
      id,
      name: studyFolder?.label ?? id,
      description: SEED_DESCRIPTION[id] ?? '',
      intendedUse: SEED_INTENDED_USE[id] ?? 'Employee experience programs for this workforce.',
      folderAdminName: migration?.folderAdmin ?? 'Hannah Lee',
      employeeCount: migration?.employees ?? 120,
      capabilities: { ...DEFAULT_FOLDER_CAPABILITIES },
    }
  })
}

function readStoredFolders(): ExFolder[] | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(FOLDERS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ExFolder[]
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

function writeStoredFolders(folders: ExFolder[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders))
  notifyFolderStore()
}

let folderStoreCache: ExFolder[] | null = null
let folderStoreRevision = 0
const folderListeners = new Set<() => void>()

function notifyFolderStore(): void {
  folderStoreRevision += 1
  folderListeners.forEach((listener) => listener())
}

export function getSeedFolders(): ExFolder[] {
  return seedFolders()
}

export function loadFolders(): ExFolder[] {
  if (typeof window === 'undefined') {
    return seedFolders()
  }
  if (folderStoreCache) return folderStoreCache
  const stored = readStoredFolders()
  folderStoreCache = stored ?? seedFolders()
  if (!stored) writeStoredFolders(folderStoreCache)
  return folderStoreCache
}

export function saveFolders(folders: ExFolder[]): void {
  folderStoreCache = folders
  writeStoredFolders(folders)
}

export function getFolderById(folderId: string): ExFolder | undefined {
  return loadFolders().find((f) => f.id === folderId)
}

export function appendFolder(folder: ExFolder): void {
  const next = [...loadFolders(), folder]
  saveFolders(next)
}

export function updateFolder(folderId: string, patch: Partial<ExFolder>): ExFolder | undefined {
  const folders = loadFolders()
  const index = folders.findIndex((f) => f.id === folderId)
  if (index < 0) return undefined
  const updated = { ...folders[index], ...patch, id: folders[index].id }
  const next = [...folders]
  next[index] = updated
  saveFolders(next)
  return updated
}

export function deleteFolder(folderId: string): boolean {
  const folders = loadFolders()
  const next = folders.filter((f) => f.id !== folderId)
  if (next.length === folders.length) return false
  saveFolders(next)
  return true
}

export function subscribeFolders(listener: () => void): () => void {
  folderListeners.add(listener)
  return () => folderListeners.delete(listener)
}

export function getFolderListVersion(): number {
  loadFolders()
  return folderStoreRevision
}

export type FolderSelectOption = { value: string; label: string }

export function toFolderSelectOptions(
  folders: ExFolder[],
  options?: { renameNewFolksLabel?: string },
): FolderSelectOption[] {
  return folders.map((f) => ({
    value: f.id,
    label:
      f.id === 'new-folks' && options?.renameNewFolksLabel
        ? options.renameNewFolksLabel
        : f.name,
  }))
}

export function slugifyFolderId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return base || `folder-${Date.now()}`
}

export function uniqueFolderId(name: string, existing: ExFolder[]): string {
  let id = slugifyFolderId(name)
  let suffix = 1
  while (existing.some((f) => f.id === id)) {
    id = `${slugifyFolderId(name)}-${suffix}`
    suffix += 1
  }
  return id
}