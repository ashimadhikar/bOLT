'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { defaultProfile, type Activity, type ActivityKind, type Profile, type Project, type Workspace } from '@/lib/types'
import { createProjectFiles, seedActivities, seedHistory, seedProjects } from '@/lib/data'
import { localAdapter } from '@/lib/data-adapter'
import { api } from '@/lib/api'
import { uid } from '@/lib/format'

type AuthStatus = 'loading' | 'signedIn' | 'signedOut' | 'demo'

interface GithubConnection {
  connected: boolean
  login: string | null
  status: string | null
}

interface StoreState {
  authStatus: AuthStatus
  profile: Profile
  projects: Project[]
  activities: Activity[]
  workspaces: Record<string, Workspace>
  lastSyncedAt: string | null
  github: GithubConnection
}

interface Store extends StoreState {
  query: string
  setQuery: (q: string) => void
  signInWithGitHub: () => Promise<void>
  enterDemo: () => void
  signOut: () => Promise<void>
  setProfile: (patch: Partial<Profile>) => Promise<void>
  refreshGithubStatus: () => Promise<void>
  connectGithub: () => Promise<void>
  addProject: (input: { name: string; description: string; repo: string; source: Project['source']; defaultBranch?: string; language?: string | null; githubUrl?: string | null }) => Promise<Project>
  updateProject: (id: string, patch: Partial<Pick<Project, 'name' | 'description' | 'status'>>) => Promise<void>
  toggleFavorite: (id: string) => Promise<void>
  toggleArchive: (id: string) => Promise<void>
  deleteProject: (id: string) => Promise<void>
  refreshProject: (id: string) => Promise<void>
  syncAll: () => Promise<void>
  syncActivity: () => Promise<number>
  syncing: boolean
  logActivity: (projectId: string, text: string, kind: ActivityKind, url?: string | null) => Promise<void>
  loadWorkspace: (projectId: string) => Promise<Workspace | null>
  updateWorkspace: (projectId: string, workspace: Workspace) => void
  removeWorkspace: (projectId: string) => void
}

const StoreContext = createContext<Store | null>(null)

const LS_MIGRATION_KEY = 'orbit:demo:v2'

function projectFromRow(r: Record<string, unknown>): Project {
  return {
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    repo: String(r.github_repo_full_name ?? r.name),
    status: (r.status as Project['status']) ?? 'Active',
    favorite: Boolean(r.favorite),
    archived: Boolean(r.archived),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
    source: (r.source as Project['source']) ?? 'registered',
    defaultBranch: String(r.default_branch ?? 'main'),
    language: (r.language as string | null) ?? null,
    lastSyncedAt: (r.last_synced_at as string | null) ?? null,
    isDemo: Boolean(r.is_demo),
    githubUrl: (r.github_url as string | null) ?? null,
  }
}

function activityFromRow(r: Record<string, unknown>): Activity {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    text: String(r.text),
    kind: (r.kind as Activity['kind']) ?? 'commit',
    at: String(r.created_at ?? new Date().toISOString()),
    demo: Boolean(r.is_demo),
    url: (r.url as string | null) ?? null,
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading')
  const [profile, setProfileState] = useState<Profile>(defaultProfile)
  const [projects, setProjects] = useState<Project[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [workspaces, setWorkspaces] = useState<Record<string, Workspace>>({})
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [github, setGithub] = useState<GithubConnection>({ connected: false, login: null, status: null })
  const [query, setQuery] = useState('')
  const [syncing, setSyncing] = useState(false)

  const loadUserData = useCallback(async (userId: string) => {
    if (!supabase) return
    const [profileRes, projectsRes, activityRes] = await Promise.all([
      supabase!.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase!.from('projects').select('*').order('updated_at', { ascending: false }),
      supabase!.from('project_activity').select('*').order('created_at', { ascending: false }).limit(200),
    ])
    if (profileRes.data) {
      const p = profileRes.data as Record<string, unknown>
      setProfileState({
        displayName: String(p.display_name ?? ''),
        handle: String(p.handle ?? ''),
        accent: (p.accent as Profile['accent']) ?? 'teal',
        backgroundMotion: p.background_motion !== false,
        interfaceMotion: p.interface_motion !== false,
        reducedMotion: Boolean(p.reduced_motion),
        intensity: Number(p.intensity ?? 0.85),
        autoSync: p.auto_sync !== false,
        syncInterval: ((p.sync_interval as Profile['syncInterval']) ?? '1h'),
        view: ((p.view as Profile['view']) ?? 'grid'),
      })
    }
    if (projectsRes.data) setProjects((projectsRes.data as Record<string, unknown>[]).map(projectFromRow))
    if (activityRes.data) setActivities((activityRes.data as Record<string, unknown>[]).map(activityFromRow))
    setAuthStatus('signedIn')
  }, [])

  const enterDemo = useCallback(() => {
    void Promise.all([localAdapter.listProjects(), localAdapter.listActivities(), localAdapter.getProfile()]).then(
      ([demoProjects, demoActivities, localProfile]) => {
        const ws = createProjectFiles({ id: 'project-atlas', name: 'Project Atlas', description: 'Modern developer portfolio.' })
        const systemReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        setProjects(demoProjects)
        setActivities(demoActivities)
        setWorkspaces(
          Object.fromEntries(
            demoProjects.map((p) => [p.id, { files: createProjectFiles(p), drafts: {}, snapshots: seedHistory(ws) } as Workspace]),
          ),
        )
        setProfileState(systemReduced && !localProfile.backgroundMotion ? { ...localProfile, backgroundMotion: false } : localProfile)
        setGithub({ connected: false, login: null, status: null })
        setAuthStatus('demo')
      },
    )
  }, [])

  useEffect(() => {
    if (!supabase) {
      enterDemo()
      return
    }
    supabase!.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        await loadUserData(data.session.user.id)
        api.status().then((s) => setGithub(s)).catch(() => setGithub({ connected: false, login: null, status: null }))
      } else {
        setAuthStatus('signedOut')
      }
    })
    const { data: sub } = supabase!.auth.onAuthStateChange((event, session) => {
      ;(async () => {
        if (event === 'SIGNED_OUT') {
          setAuthStatus('signedOut')
          setProjects([])
          setActivities([])
          setWorkspaces({})
          setGithub({ connected: false, login: null, status: null })
        } else if (event === 'SIGNED_IN' && session?.user) {
          await loadUserData(session.user.id)
        }
      })()
    })
    return () => sub.subscription.unsubscribe()
  }, [loadUserData, enterDemo])

  // One-time migration: offer demo data carried over from the old preview build.
  const [legacyData, setLegacyData] = useState<null | { projects: number }>(null)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LS_MIGRATION_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { projects?: unknown[] }
        if (Array.isArray(parsed.projects) && parsed.projects.length > 0) setLegacyData({ projects: parsed.projects.length })
      }
    } catch {
      // ignore unreadable storage
    }
  }, [])

  const applyAccent = useCallback((p: Profile) => {
    const root = document.documentElement
    root.dataset.accent = p.accent
    root.dataset.reducedMotion = p.reducedMotion ? 'true' : 'false'
  }, [])

  useEffect(() => applyAccent(profile), [profile.accent, profile.reducedMotion, applyAccent, profile])

  const signInWithGitHub = useCallback(async () => {
    if (!supabase) throw new Error('Supabase is not configured')
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        scopes: 'repo read:user',
      },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    if (authStatus === 'demo') {
      setAuthStatus('signedOut')
      setProjects([])
      setActivities([])
      setWorkspaces({})
      return
    }
    await supabase!.auth.signOut()
  }, [authStatus])

  const setProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (authStatus === 'demo') {
        setProfileState((p) => ({ ...p, ...patch }))
        return
      }
      const next = { ...profile, ...patch }
      setProfileState(next)
      const { error } = await supabase!
        .from('profiles')
        .update({
          display_name: next.displayName,
          handle: next.handle,
          accent: next.accent,
          background_motion: next.backgroundMotion,
          interface_motion: next.interfaceMotion,
          reduced_motion: next.reducedMotion,
          intensity: next.intensity,
          auto_sync: next.autoSync,
          sync_interval: next.syncInterval,
          view: next.view,
          updated_at: new Date().toISOString(),
        })
        .eq('id', (await supabase!.auth.getUser()).data.user?.id ?? '')
      if (error) throw error
    },
    [authStatus, profile],
  )

  const refreshGithubStatus = useCallback(async () => {
    try {
      setGithub(await api.status())
    } catch {
      setGithub({ connected: false, login: null, status: null })
    }
  }, [])

  const connectGithub = useCallback(async () => {
    if (!supabase) throw new Error('Supabase is not configured')
    // Re-run the OAuth grant so the callback page can capture a fresh provider token.
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?connect=1`,
        scopes: 'repo read:user',
      },
    })
    if (error) throw error
  }, [])

  const logActivity = useCallback(
    async (projectId: string, text: string, kind: ActivityKind, url?: string | null) => {
      if (authStatus === 'demo') {
        setActivities((s) => [{ id: uid('act-'), projectId, text, kind, at: new Date().toISOString(), demo: true, url: url ?? null }, ...s])
        return
      }
      const { data, error } = await supabase!
        .from('project_activity')
        .insert({ project_id: projectId, kind, text, url: url ?? null })
        .select('*')
        .single()
      if (error) return
      setActivities((s) => [activityFromRow(data as Record<string, unknown>), ...s])
    },
    [authStatus],
  )

  const addProject = useCallback<Store['addProject']>(
    async (input) => {
      if (authStatus === 'demo') {
        const project: Project = {
          id: uid('demo-'),
          name: input.name,
          description: input.description,
          repo: input.repo,
          status: 'Active',
          favorite: false,
          archived: false,
          updatedAt: new Date().toISOString(),
          source: input.source,
          defaultBranch: input.defaultBranch ?? 'main',
          language: input.language ?? null,
          lastSyncedAt: null,
          isDemo: true,
          githubUrl: input.githubUrl ?? null,
        }
        setProjects((s) => [project, ...s])
        setWorkspaces((s) => ({ ...s, [project.id]: { files: createProjectFiles(project), drafts: {}, snapshots: [] } }))
        await logActivity(project.id, `Added ${input.name} to the workspace`, 'create')
        return project
      }
      const { data, error } = await supabase!
        .from('projects')
        .insert({
          name: input.name,
          description: input.description,
          github_repo_full_name: input.repo,
          github_url: input.githubUrl ?? (input.repo ? `https://github.com/${input.repo}` : null),
          default_branch: input.defaultBranch ?? 'main',
          language: input.language ?? null,
          source: input.source,
        })
        .select('*')
        .single()
      if (error) {
        if (error.code === '23505') throw new Error('This repository is already in your workspace.')
        throw new Error(error.message)
      }
      const project = projectFromRow(data as Record<string, unknown>)
      setProjects((s) => [project, ...s])
      await logActivity(project.id, `Added ${project.name} to the workspace`, 'create')
      return project
    },
    [authStatus, logActivity],
  )

  const updateProject = useCallback<Store['updateProject']>(
    async (id, patch) => {
      if (authStatus === 'demo') {
        setProjects((s) => s.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)))
        return
      }
      const { error } = await supabase!
        .from('projects')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw new Error(error.message)
      setProjects((s) => s.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)))
    },
    [authStatus],
  )

  const toggleFavorite = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id)
      if (!target) return
      const next = !target.favorite
      setProjects((s) => s.map((p) => (p.id === id ? { ...p, favorite: next } : p)))
      if (authStatus !== 'demo') {
        const { error } = await supabase!.from('projects').update({ favorite: next }).eq('id', id)
        if (error) setProjects((s) => s.map((p) => (p.id === id ? { ...p, favorite: target.favorite } : p)))
      }
    },
    [projects, authStatus],
  )

  const toggleArchive = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id)
      if (!target) return
      const next = !target.archived
      setProjects((s) => s.map((p) => (p.id === id ? { ...p, archived: next, updatedAt: new Date().toISOString() } : p)))
      if (authStatus !== 'demo') {
        const { error } = await supabase!.from('projects').update({ archived: next, updated_at: new Date().toISOString() }).eq('id', id)
        if (error) {
          setProjects((s) => s.map((p) => (p.id === id ? { ...p, archived: target.archived } : p)))
          return
        }
      }
      await logActivity(id, `${next ? 'Archived' : 'Restored'} ${target.name}`, 'archive')
    },
    [projects, authStatus, logActivity],
  )

  const deleteProject = useCallback(
    async (id: string) => {
      if (authStatus === 'demo') {
        setProjects((s) => s.filter((p) => p.id !== id))
        setActivities((s) => s.filter((a) => a.projectId !== id))
        setWorkspaces((s) => {
          const { [id]: _removed, ...rest } = s
          return rest
        })
        return
      }
      const { error } = await supabase!.from('projects').delete().eq('id', id)
      if (error) throw new Error(error.message)
      setProjects((s) => s.filter((p) => p.id !== id))
      setActivities((s) => s.filter((a) => a.projectId !== id))
      setWorkspaces((s) => {
        const { [id]: _removed, ...rest } = s
        return rest
      })
    },
    [authStatus],
  )

  const refreshProject = useCallback(
    async (id: string) => {
      if (authStatus === 'demo') return
      const { project, activity } = await api.refreshProject(id)
      setProjects((s) => s.map((p) => (p.id === id ? project : p)))
      setActivities((s) => [...activity, ...s].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200))
    },
    [authStatus],
  )

  const syncActivity = useCallback(async (): Promise<number> => {
    if (authStatus !== 'signedIn' || !supabase) return 0
    const { inserted } = await api.syncActivity()
    if (inserted > 0) {
      const { data } = await supabase.from('project_activity').select('*').order('created_at', { ascending: false }).limit(200)
      if (data) setActivities((data as Record<string, unknown>[]).map(activityFromRow))
    }
    return inserted
  }, [authStatus])

  const syncAll = useCallback(async () => {
    if (authStatus === 'demo') {
      setSyncing(true)
      await new Promise((r) => setTimeout(r, 600))
      setLastSyncedAt(new Date().toISOString())
      setSyncing(false)
      return
    }
    setSyncing(true)
    try {
      const { synced, errors } = await api.syncAll()
      await syncActivity().catch(() => 0)
      setLastSyncedAt(new Date().toISOString())
      // Reload projects to pick up new last-synced timestamps and repo updates.
      const { data } = await supabase!.from('projects').select('*').order('updated_at', { ascending: false })
      if (data) setProjects((data as Record<string, unknown>[]).map(projectFromRow))
      const { data: hist } = await supabase!.from('sync_history').select('*').order('started_at', { ascending: false }).limit(1).maybeSingle()
      if (hist && (hist.status === 'error' || errors > 0)) throw new Error(String(hist.error ?? `${errors} project(s) failed to sync`))
      if (synced === 0 && errors === 0) setGithub({ connected: false, login: github.login, status: github.status })
    } finally {
      setSyncing(false)
    }
  }, [authStatus, github, syncActivity])

  // Auto-sync timer while the app is open
  useEffect(() => {
    if (!profile.autoSync) return
    const canSync = authStatus === 'demo' || (authStatus === 'signedIn' && github.connected)
    if (!canSync) return
    const intervalMs = profile.syncInterval === '15m' ? 15 * 60_000 : profile.syncInterval === '6h' ? 6 * 60 * 60_000 : 60 * 60_000
    const timer = setInterval(() => {
      void syncAll().catch(() => undefined)
    }, intervalMs)
    return () => clearInterval(timer)
  }, [profile.autoSync, profile.syncInterval, authStatus, github.connected, syncAll])

  const loadWorkspace = useCallback<Store['loadWorkspace']>(
    async (projectId: string) => {
      if (authStatus === 'demo') return workspaces[projectId] ?? null
      const [draftsRes, snapshotsRes] = await Promise.all([
        supabase!.from('code_drafts').select('*').eq('project_id', projectId),
        supabase!.from('code_snapshots').select('*').eq('project_id', projectId).order('created_at', { ascending: false }).limit(20),
      ])
      const drafts = (draftsRes.data ?? []) as Record<string, unknown>[]
      const snapshots = ((snapshotsRes.data ?? []) as Record<string, unknown>[]).map((s) => ({
        id: String(s.id),
        at: String(s.created_at),
        label: String(s.label ?? ''),
        files: (s.files as Record<string, string>) ?? {},
      }))
      const files: Record<string, string> = {}
      const draftMap: Record<string, import('@/lib/types').Draft> = {}
      for (const d of drafts) {
        const path = String(d.path)
        files[path] = String(d.base_content ?? '')
        draftMap[path] = {
          path,
          content: String(d.content ?? ''),
          baseContent: String(d.base_content ?? ''),
          originalSha: (d.original_sha as string | null) ?? null,
          updatedAt: String(d.updated_at),
        }
      }
      return { files, drafts: draftMap, snapshots }
    },
    [authStatus, workspaces],
  )

  const updateWorkspace = useCallback((projectId: string, ws: Workspace) => {
    setWorkspaces((s) => ({ ...s, [projectId]: ws }))
  }, [])

  const removeWorkspace = useCallback((projectId: string) => {
    setWorkspaces((s) => {
      const { [projectId]: _removed, ...rest } = s
      return rest
    })
  }, [])

  const value = useMemo<Store>(
    () => ({
      authStatus,
      profile,
      projects,
      activities,
      workspaces,
      lastSyncedAt,
      github,
      query,
      setQuery,
      signInWithGitHub,
      enterDemo,
      signOut,
      setProfile,
      refreshGithubStatus,
      connectGithub,
      addProject,
      updateProject,
      toggleFavorite,
      toggleArchive,
      deleteProject,
      refreshProject,
      syncAll,
      syncActivity,
      syncing,
      logActivity,
      loadWorkspace,
      updateWorkspace,
      removeWorkspace,
    }),
    [
      authStatus,
      profile,
      projects,
      activities,
      workspaces,
      lastSyncedAt,
      github,
      query,
      signInWithGitHub,
      enterDemo,
      signOut,
      setProfile,
      refreshGithubStatus,
      connectGithub,
      addProject,
      updateProject,
      toggleFavorite,
      toggleArchive,
      deleteProject,
      refreshProject,
      syncAll,
      syncActivity,
      syncing,
      logActivity,
      loadWorkspace,
      updateWorkspace,
      removeWorkspace,
    ],
  )

  return (
    <StoreContext.Provider value={value}>
      {children}
      {legacyData && authStatus === 'signedIn' && <MigrationNotice projects={legacyData.projects} onDismiss={() => setLegacyData(null)} />}
    </StoreContext.Provider>
  )
}

function MigrationNotice({ projects, onDismiss }: { projects: number; onDismiss: () => void }) {
  const [visible, setVisible] = useState(true)
  if (!visible) return null
  return (
    <div className="glass fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col gap-2 rounded-2xl p-4">
      <span className="text-sm font-medium">Previous preview data found</span>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {projects} sample project{projects === 1 ? '' : 's'} from the earlier browser-only preview were found. They are no longer shown in
        this workspace. You can dismiss this notice to remove them.
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="btn-ghost h-8 rounded-xl px-3 text-xs"
          onClick={() => {
            try {
              window.localStorage.removeItem(LS_MIGRATION_KEY)
            } catch {
              // ignore
            }
            onDismiss()
          }}
        >
          Remove old data
        </button>
        <button type="button" className="btn-primary h-8 rounded-xl px-3 text-xs" onClick={() => setVisible(false)}>
          Keep
        </button>
      </div>
    </div>
  )
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}

export function useMotionEnabled() {
  const { profile } = useStore()
  return profile.interfaceMotion && !profile.reducedMotion
}
