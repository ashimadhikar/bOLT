import { seedActivities, seedProjects } from '@/lib/data'
import { uid } from '@/lib/format'
import { defaultProfile, type Activity, type ActivityKind, type CodeShareItem, type Profile, type Project } from '@/lib/types'

export interface ConnectedAccount {
  id: string
  provider: 'github' | 'lovable' | 'gmail'
  label: string
  identifier: string
  status: 'connected' | 'syncing'
  lastSyncedAt: string
  creditsUsed: number
  creditsTotal: number
  refreshAt: string
}

export interface DailyRepoDiscovery {
  id: string
  fullName: string
  description: string
  language: string
  accountIdentifier: string
  discoveredAt: string
  imported: boolean
}

export interface PullRequestItem {
  id: string
  projectId: string
  number: number
  title: string
  state: 'open' | 'closed' | 'merged'
  author: string
  head: string
  base: string
  url: string
  createdAt: string
  updatedAt: string
}

export interface DataAdapter {
  readonly kind: 'local' | 'supabase'
  listProjects(): Promise<Project[]>
  createProject(input: {
    name: string
    description: string
    repo: string
    source: Project['source']
    defaultBranch?: string
    language?: string | null
    githubUrl?: string | null
  }): Promise<Project>
  updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'description' | 'status' | 'favorite' | 'archived'>>): Promise<void>
  deleteProject(id: string): Promise<void>
  listActivities(): Promise<Activity[]>
  addActivity(input: { projectId: string; text: string; kind: ActivityKind; url?: string | null }): Promise<Activity>
  listPullRequests(): Promise<PullRequestItem[]>
  createPullRequest(input: { projectId: string; title: string; head: string; base: string }): Promise<PullRequestItem>
  updatePullRequestState(id: string, state: PullRequestItem['state']): Promise<void>
  listShares(): Promise<CodeShareItem[]>
  createShare(input: { projectId: string; path: string; language?: string | null; expiresInHours?: number | null }): Promise<CodeShareItem>
  revokeShare(id: string): Promise<void>
  getProfile(): Promise<Profile>
  saveProfile(patch: Partial<Profile>): Promise<Profile>
  listConnectedAccounts(): Promise<ConnectedAccount[]>
  connectAccount(input: { provider: 'github' | 'lovable' | 'gmail'; label: string; identifier: string; creditsTotal?: number }): Promise<ConnectedAccount>
  disconnectAccount(id: string): Promise<void>
  refreshAccountCredits(id: string): Promise<ConnectedAccount | null>
  checkDueCreditRefreshes(): Promise<ConnectedAccount[]>
  listDailyDiscoveries(): Promise<DailyRepoDiscovery[]>
  markDiscoveryImported(id: string): Promise<void>
  getActiveProjectId(): Promise<string | null>
  setActiveProjectId(id: string | null): Promise<void>
}

interface LocalSnapshot {
  projects: Project[]
  activities: Activity[]
  pullRequests: PullRequestItem[]
  shares: CodeShareItem[]
  profile: Profile
  accounts: ConnectedAccount[]
  discoveries: DailyRepoDiscovery[]
  activeProjectId: string | null
}

const STORAGE_KEY = 'orbit.local.adapter.v1'
let memoryCache: LocalSnapshot | null = null

function seedPullRequests(projects: Project[]): PullRequestItem[] {
  const now = Date.now()
  const hour = 3_600_000
  const p0 = projects[0]?.id ?? 'project-atlas'
  const p1 = projects[1]?.id ?? p0
  return [
    {
      id: 'pr-1',
      projectId: p0,
      number: 42,
      title: 'Refine aurora shader blending and 16s loop',
      state: 'open',
      author: 'alex-rivera',
      head: 'feat/aurora-loop',
      base: 'main',
      url: 'https://github.com/alex-rivera/project-atlas/pull/42',
      createdAt: new Date(now - 6 * hour).toISOString(),
      updatedAt: new Date(now - 2 * hour).toISOString(),
    },
    {
      id: 'pr-2',
      projectId: p1,
      number: 19,
      title: 'Add Zod validation and local storage adapter',
      state: 'open',
      author: 'alex-rivera',
      head: 'feat/local-adapter',
      base: 'main',
      url: 'https://github.com/alex-rivera/ai-assistant/pull/19',
      createdAt: new Date(now - 28 * hour).toISOString(),
      updatedAt: new Date(now - 5 * hour).toISOString(),
    },
    {
      id: 'pr-3',
      projectId: p0,
      number: 38,
      title: 'Lazy-load Monaco editor and diff viewer',
      state: 'merged',
      author: 'alex-rivera',
      head: 'perf/lazy-monaco',
      base: 'main',
      url: 'https://github.com/alex-rivera/project-atlas/pull/38',
      createdAt: new Date(now - 72 * hour).toISOString(),
      updatedAt: new Date(now - 48 * hour).toISOString(),
    },
  ]
}

function seedShares(projects: Project[]): CodeShareItem[] {
  const now = Date.now()
  const hour = 3_600_000
  const p0 = projects[0]?.id ?? 'project-atlas'
  return [
    {
      id: 'share-1',
      projectId: p0,
      path: 'src/components/Navbar.tsx',
      language: 'typescript',
      expiresAt: new Date(now + 72 * hour).toISOString(),
      isRevoked: false,
      viewCount: 14,
      createdAt: new Date(now - 18 * hour).toISOString(),
    },
    {
      id: 'share-2',
      projectId: p0,
      path: 'src/lib/aurora.ts',
      language: 'typescript',
      expiresAt: null,
      isRevoked: false,
      viewCount: 7,
      createdAt: new Date(now - 96 * hour).toISOString(),
    },
  ]
}

function seedAccounts(): ConnectedAccount[] {
  const now = Date.now()
  const hour = 3_600_000
  const iso = new Date(now).toISOString()
  return [
    {
      id: 'acc-gh-1',
      provider: 'github',
      label: 'Personal',
      identifier: '@alex-rivera',
      status: 'connected',
      lastSyncedAt: iso,
      creditsUsed: 1240,
      creditsTotal: 5000,
      refreshAt: new Date(now + 42 * 60_000).toISOString(),
    },
    {
      id: 'acc-lv-1',
      provider: 'lovable',
      label: 'Lovable Pro',
      identifier: 'alex@orbit.dev',
      status: 'connected',
      lastSyncedAt: iso,
      creditsUsed: 84,
      creditsTotal: 100,
      refreshAt: new Date(now + 3 * hour).toISOString(),
    },
    {
      id: 'acc-gh-2',
      provider: 'github',
      label: 'Studio Org',
      identifier: '@orbit-labs',
      status: 'connected',
      lastSyncedAt: iso,
      creditsUsed: 3100,
      creditsTotal: 5000,
      refreshAt: new Date(now + 18 * 60_000).toISOString(),
    },
    {
      id: 'acc-gm-1',
      provider: 'gmail',
      label: 'Alerts',
      identifier: 'alex@orbit.dev',
      status: 'connected',
      lastSyncedAt: iso,
      creditsUsed: 12,
      creditsTotal: 100,
      refreshAt: new Date(now + 6 * hour).toISOString(),
    },
  ]
}

function seedDiscoveries(): DailyRepoDiscovery[] {
  const now = Date.now()
  const hour = 3_600_000
  return [
    {
      id: 'disc-1',
      fullName: 'orbit-labs/shader-kit',
      description: 'Reusable WebGL aurora and frosted glass shader primitives for React 19.',
      language: 'TypeScript',
      accountIdentifier: '@orbit-labs',
      discoveredAt: new Date(now - 2 * hour).toISOString(),
      imported: false,
    },
    {
      id: 'disc-2',
      fullName: 'alex-rivera/gmail-digest-worker',
      description: 'Daily release and PR digest parser for connected Gmail developer notifications.',
      language: 'TypeScript',
      accountIdentifier: '@alex-rivera',
      discoveredAt: new Date(now - 5 * hour).toISOString(),
      imported: false,
    },
    {
      id: 'disc-3',
      fullName: 'orbit-labs/edge-sync',
      description: 'Fast local-first sync engine with Supabase adapter hooks.',
      language: 'Go',
      accountIdentifier: '@orbit-labs',
      discoveredAt: new Date(now - 9 * hour).toISOString(),
      imported: false,
    },
  ]
}

function createInitialSnapshot(): LocalSnapshot {
  const projects = seedProjects('alex-rivera')
  const activities: Activity[] = seedActivities().map((a) => ({ ...a, url: null }))
  return {
    projects,
    activities,
    pullRequests: seedPullRequests(projects),
    shares: seedShares(projects),
    profile: { ...defaultProfile, displayName: 'Alex Rivera', handle: 'alex-rivera' },
    accounts: seedAccounts(),
    discoveries: seedDiscoveries(),
    activeProjectId: projects[0]?.id ?? null,
  }
}

function readLocal(): LocalSnapshot {
  if (memoryCache) return memoryCache
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalSnapshot>
        const fallback = createInitialSnapshot()
        const rawAccounts = Array.isArray(parsed.accounts) ? parsed.accounts : fallback.accounts
        const normalizedAccounts: ConnectedAccount[] = rawAccounts.map((a) => ({
          id: String(a.id ?? uid('acc-')),
          provider: a.provider === 'lovable' || a.provider === 'gmail' ? a.provider : 'github',
          label: String(a.label ?? 'Account'),
          identifier: String(a.identifier ?? '@orbit'),
          status: a.status === 'syncing' ? 'syncing' : 'connected',
          lastSyncedAt: String(a.lastSyncedAt ?? new Date().toISOString()),
          creditsUsed: typeof a.creditsUsed === 'number' ? a.creditsUsed : 0,
          creditsTotal: typeof a.creditsTotal === 'number' && a.creditsTotal > 0 ? a.creditsTotal : a.provider === 'github' ? 5000 : 100,
          refreshAt: typeof a.refreshAt === 'string' && a.refreshAt ? a.refreshAt : new Date(Date.now() + 3_600_000).toISOString(),
        }))
        memoryCache = {
          projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
          activities: Array.isArray(parsed.activities) ? parsed.activities : fallback.activities,
          pullRequests: Array.isArray(parsed.pullRequests) ? parsed.pullRequests : fallback.pullRequests,
          shares: Array.isArray(parsed.shares) ? parsed.shares : fallback.shares,
          profile: parsed.profile ? { ...fallback.profile, ...parsed.profile } : fallback.profile,
          accounts: normalizedAccounts,
          discoveries: Array.isArray(parsed.discoveries) ? parsed.discoveries : fallback.discoveries,
          activeProjectId: typeof parsed.activeProjectId === 'string' ? parsed.activeProjectId : fallback.activeProjectId,
        }
        return memoryCache
      }
    } catch {
      // Ignore storage errors
    }
  }
  memoryCache = createInitialSnapshot()
  return memoryCache
}

function writeLocal(next: LocalSnapshot) {
  memoryCache = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore quota errors
    }
  }
}

export function resetLocalAdapterCache() {
  memoryCache = null
}

export const localAdapter: DataAdapter = {
  kind: 'local',

  async listProjects() {
    return [...readLocal().projects]
  },

  async createProject(input) {
    const snap = readLocal()
    const now = new Date().toISOString()
    const project: Project = {
      id: uid('proj-'),
      name: input.name,
      description: input.description,
      repo: input.repo,
      status: 'Active',
      favorite: false,
      archived: false,
      updatedAt: now,
      source: input.source,
      defaultBranch: input.defaultBranch ?? 'main',
      language: input.language ?? null,
      lastSyncedAt: now,
      isDemo: true,
      githubUrl: input.githubUrl ?? null,
    }
    writeLocal({ ...snap, projects: [project, ...snap.projects] })
    return project
  },

  async updateProject(id, patch) {
    const snap = readLocal()
    const now = new Date().toISOString()
    writeLocal({
      ...snap,
      projects: snap.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)),
    })
  },

  async deleteProject(id) {
    const snap = readLocal()
    writeLocal({
      ...snap,
      projects: snap.projects.filter((p) => p.id !== id),
      activities: snap.activities.filter((a) => a.projectId !== id),
      pullRequests: snap.pullRequests.filter((pr) => pr.projectId !== id),
      shares: snap.shares.filter((s) => s.projectId !== id),
    })
  },

  async listActivities() {
    return [...readLocal().activities]
  },

  async addActivity(input) {
    const snap = readLocal()
    const item: Activity = {
      id: uid('act-'),
      projectId: input.projectId,
      text: input.text,
      kind: input.kind,
      at: new Date().toISOString(),
      demo: true,
      url: input.url ?? null,
    }
    writeLocal({ ...snap, activities: [item, ...snap.activities].slice(0, 200) })
    return item
  },

  async listPullRequests() {
    return [...readLocal().pullRequests]
  },

  async createPullRequest(input) {
    const snap = readLocal()
    const now = new Date().toISOString()
    const maxNum = snap.pullRequests.reduce((m, pr) => Math.max(m, pr.number), 42)
    const pr: PullRequestItem = {
      id: uid('pr-'),
      projectId: input.projectId,
      number: maxNum + 1,
      title: input.title,
      state: 'open',
      author: snap.profile.handle || 'alex-rivera',
      head: input.head,
      base: input.base,
      url: `https://github.com/alex-rivera/orbit/pull/${maxNum + 1}`,
      createdAt: now,
      updatedAt: now,
    }
    writeLocal({ ...snap, pullRequests: [pr, ...snap.pullRequests] })
    return pr
  },

  async updatePullRequestState(id, state) {
    const snap = readLocal()
    const now = new Date().toISOString()
    writeLocal({
      ...snap,
      pullRequests: snap.pullRequests.map((pr) => (pr.id === id ? { ...pr, state, updatedAt: now } : pr)),
    })
  },

  async listShares() {
    return [...readLocal().shares]
  },

  async createShare(input) {
    const snap = readLocal()
    const now = Date.now()
    const share: CodeShareItem = {
      id: uid('share-'),
      projectId: input.projectId,
      path: input.path,
      language: input.language ?? null,
      expiresAt: input.expiresInHours ? new Date(now + input.expiresInHours * 3_600_000).toISOString() : null,
      isRevoked: false,
      viewCount: 0,
      createdAt: new Date(now).toISOString(),
    }
    writeLocal({ ...snap, shares: [share, ...snap.shares] })
    return share
  },

  async revokeShare(id) {
    const snap = readLocal()
    writeLocal({
      ...snap,
      shares: snap.shares.map((s) => (s.id === id ? { ...s, isRevoked: true } : s)),
    })
  },

  async getProfile() {
    return { ...readLocal().profile }
  },

  async saveProfile(patch) {
    const snap = readLocal()
    const profile = { ...snap.profile, ...patch }
    writeLocal({ ...snap, profile })
    return profile
  },

  async listConnectedAccounts() {
    return [...readLocal().accounts]
  },

  async connectAccount(input) {
    const snap = readLocal()
    const total = input.creditsTotal ?? (input.provider === 'github' ? 5000 : 100)
    const acc: ConnectedAccount = {
      id: uid('acc-'),
      provider: input.provider,
      label: input.label,
      identifier: input.identifier,
      status: 'connected',
      lastSyncedAt: new Date().toISOString(),
      creditsUsed: 0,
      creditsTotal: total,
      refreshAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    }
    writeLocal({ ...snap, accounts: [acc, ...snap.accounts] })
    return acc
  },

  async disconnectAccount(id) {
    const snap = readLocal()
    writeLocal({ ...snap, accounts: snap.accounts.filter((a) => a.id !== id) })
  },

  async refreshAccountCredits(id) {
    const snap = readLocal()
    let refreshed: ConnectedAccount | null = null
    const nextAccounts = snap.accounts.map((a) => {
      if (a.id !== id) return a
      refreshed = {
        ...a,
        creditsUsed: 0,
        lastSyncedAt: new Date().toISOString(),
        refreshAt: new Date(Date.now() + (a.provider === 'github' ? 3_600_000 : 24 * 3_600_000)).toISOString(),
      }
      return refreshed
    })
    writeLocal({ ...snap, accounts: nextAccounts })
    return refreshed
  },

  async checkDueCreditRefreshes() {
    const snap = readLocal()
    const now = Date.now()
    const refreshed: ConnectedAccount[] = []
    const nextAccounts = snap.accounts.map((a) => {
      if (new Date(a.refreshAt).getTime() <= now) {
        const updated: ConnectedAccount = {
          ...a,
          creditsUsed: 0,
          lastSyncedAt: new Date(now).toISOString(),
          refreshAt: new Date(now + (a.provider === 'github' ? 3_600_000 : 24 * 3_600_000)).toISOString(),
        }
        refreshed.push(updated)
        return updated
      }
      return a
    })
    if (refreshed.length > 0) {
      writeLocal({ ...snap, accounts: nextAccounts })
    }
    return refreshed
  },

  async listDailyDiscoveries() {
    return [...readLocal().discoveries]
  },

  async markDiscoveryImported(id) {
    const snap = readLocal()
    writeLocal({
      ...snap,
      discoveries: snap.discoveries.map((d) => (d.id === id ? { ...d, imported: true } : d)),
    })
  },

  async getActiveProjectId() {
    return readLocal().activeProjectId
  },

  async setActiveProjectId(id) {
    const snap = readLocal()
    writeLocal({ ...snap, activeProjectId: id })
  },
}

function notReady(): never {
  throw new Error('Supabase adapter is not connected yet. See SUPABASE_LATER.md.')
}

export const supabaseAdapter: DataAdapter = {
  kind: 'supabase',
  listProjects: async () => notReady(),
  createProject: async () => notReady(),
  updateProject: async () => notReady(),
  deleteProject: async () => notReady(),
  listActivities: async () => notReady(),
  addActivity: async () => notReady(),
  listPullRequests: async () => notReady(),
  createPullRequest: async () => notReady(),
  updatePullRequestState: async () => notReady(),
  listShares: async () => notReady(),
  createShare: async () => notReady(),
  revokeShare: async () => notReady(),
  getProfile: async () => notReady(),
  saveProfile: async () => notReady(),
  listConnectedAccounts: async () => notReady(),
  connectAccount: async () => notReady(),
  disconnectAccount: async () => notReady(),
  refreshAccountCredits: async () => notReady(),
  checkDueCreditRefreshes: async () => notReady(),
  listDailyDiscoveries: async () => notReady(),
  markDiscoveryImported: async () => notReady(),
  getActiveProjectId: async () => notReady(),
  setActiveProjectId: async () => notReady(),
}

export function getDataAdapter(mode: 'local' | 'supabase' = 'local'): DataAdapter {
  return mode === 'supabase' ? supabaseAdapter : localAdapter
}
