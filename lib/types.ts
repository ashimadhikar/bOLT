import type { TreeNode } from '@/lib/data'

export interface Project {
  id: string
  name: string
  description: string
  repo: string
  status: 'Active' | 'Paused'
  favorite: boolean
  archived: boolean
  updatedAt: string
  source: 'sample' | 'imported' | 'registered'
  defaultBranch: string
  language: string | null
  lastSyncedAt: string | null
  isDemo: boolean
  githubUrl: string | null
}

export type ActivityKind =
  | 'commit'
  | 'pull_request'
  | 'branch'
  | 'import'
  | 'save'
  | 'note'
  | 'archive'
  | 'sync'
  | 'fix'
  | 'release'
  | 'merge'
  | 'create'

export interface Activity {
  id: string
  projectId: string
  text: string
  kind: ActivityKind
  at: string
  demo: boolean
  url: string | null
}

export interface Snapshot {
  id: string
  at: string
  label: string
  files: Record<string, string>
}

export interface Draft {
  path: string
  content: string
  baseContent: string
  originalSha: string | null
  updatedAt: string
}

export interface ShareLink {
  id: string
  path: string
  createdAt: string
  expiresAt: string | null
  isRevoked: boolean
  viewCount: number
  token?: string
}

export interface SyncEntry {
  id: string
  projectId: string | null
  status: 'success' | 'partial' | 'error'
  message: string
  error: string | null
  commitsSynced: number
  startedAt: string
}

export interface GithubRepo {
  id: number
  fullName: string
  name: string
  description: string | null
  defaultBranch: string
  htmlUrl: string
  language: string | null
  private: boolean
  updatedAt: string
}

export interface GithubBranch {
  name: string
  commitSha: string
}

export interface GithubCommit {
  sha: string
  message: string
  author: string
  date: string
  url: string
}

export interface GithubPull {
  number: number
  title: string
  state: string
  url: string
  author: string
  head: string
  base: string
  createdAt: string
  updatedAt: string
}

export interface CodeShareItem {
  id: string
  projectId: string
  path: string
  language: string | null
  expiresAt: string | null
  isRevoked: boolean
  viewCount: number
  createdAt: string
}

export interface GithubFileEntry {
  path: string
  type: 'file' | 'dir'
  size: number
  sha: string
}

export interface Profile {
  displayName: string
  handle: string
  accent: 'teal' | 'blue'
  backgroundMotion: boolean
  interfaceMotion: boolean
  reducedMotion: boolean
  intensity: number
  autoSync: boolean
  syncInterval: '15m' | '1h' | '6h'
  view: 'grid' | 'list'
}

export const defaultProfile: Profile = {
  displayName: '',
  handle: '',
  accent: 'teal',
  backgroundMotion: true,
  interfaceMotion: true,
  reducedMotion: false,
  intensity: 0.85,
  autoSync: true,
  syncInterval: '1h',
  view: 'grid',
}

export interface Workspace {
  files: Record<string, string>
  drafts: Record<string, Draft>
  snapshots: Snapshot[]
}

export type { TreeNode }
