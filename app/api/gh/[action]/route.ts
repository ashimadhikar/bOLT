import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { serviceClient, requireUser, requireProjectOwner, getGithubToken, HttpError } from '@/lib/server/auth'
import { GithubClient, toRepo } from '@/lib/server/github'
import { encryptToken, fingerprint } from '@/lib/server/crypto'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'
import { getCached, invalidateCachePrefix, setCached } from '@/lib/server/cache'

export const dynamic = 'force-dynamic'

function corsHeaders(req?: NextRequest): Record<string, string> {
  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const reqOrigin = req?.headers.get('origin')
  const allowOrigin = reqOrigin && reqOrigin === siteOrigin ? reqOrigin : siteOrigin
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  }
}

function ok(body: unknown, req?: NextRequest, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, { headers: { ...corsHeaders(req), ...extraHeaders } })
}

function fail(message: string, status: number, req?: NextRequest, extraHeaders?: Record<string, string>) {
  return NextResponse.json({ error: message }, { status, headers: { ...corsHeaders(req), ...extraHeaders } })
}

const uuidSchema = z.string().uuid('Missing or invalid projectId')
const safePathSchema = z
  .string()
  .min(1, 'Invalid file path')
  .max(500, 'File path is too long')
  .refine((p) => !p.includes('..') && !p.startsWith('/'), 'Invalid file path')
const branchNameSchema = z
  .string()
  .trim()
  .min(1, 'Invalid branch name')
  .max(100, 'Invalid branch name')
  .refine((n) => /^[A-Za-z0-9._/-]+$/.test(n) && !n.startsWith('-') && !n.includes('..'), 'Invalid branch name')

const schemas = {
  empty: z.object({}).passthrough(),
  projectOnly: z.object({ projectId: uuidSchema }),
  commits: z.object({ projectId: uuidSchema, branch: z.string().min(1).max(200).optional() }),
  pulls: z.object({ projectId: uuidSchema, state: z.enum(['open', 'closed', 'all']).optional() }),
  tree: z.object({
    projectId: uuidSchema,
    branch: z.string().min(1).max(200).optional(),
    recursive: z.boolean().optional(),
  }),
  file: z.object({
    projectId: uuidSchema,
    path: safePathSchema,
    branch: z.string().min(1).max(200).optional(),
  }),
  createBranch: z.object({
    projectId: uuidSchema,
    name: branchNameSchema,
    fromBranch: z.string().min(1).max(200).optional(),
  }),
  commit: z.object({
    projectId: uuidSchema,
    path: safePathSchema,
    content: z.string().max(400_000, 'File is too large to commit'),
    branch: z.string().min(1, 'Missing branch').max(200),
    originalSha: z.string().nullable().optional(),
    message: z.string().max(500).optional(),
  }),
  pullRequest: z.object({
    projectId: uuidSchema,
    head: z.string().min(1, 'Missing head branch').max(200),
    base: z.string().min(1, 'Missing base branch').max(200),
    title: z.string().trim().min(3, 'Pull request title must be at least 3 characters').max(256),
    body: z.string().max(20_000).optional(),
  }),
  mergePullRequest: z.object({
    projectId: uuidSchema,
    number: z.number().int().positive('Missing pull request number'),
  }),
  saveDraft: z.object({
    projectId: uuidSchema,
    path: safePathSchema,
    content: z.string().max(400_000, 'Draft is too large to save'),
    baseContent: z.string().max(400_000).optional().default(''),
    originalSha: z.string().nullable().optional(),
  }),
  createShare: z.object({
    projectId: uuidSchema,
    path: safePathSchema,
    content: z.string().min(1, 'Nothing to share').max(200_000, 'Content is too large to share'),
    language: z.string().max(64).optional(),
    expiresInHours: z.number().positive().max(24 * 365).nullable().optional(),
  }),
  listShares: z.object({
    projectId: uuidSchema.optional(),
  }),
  revokeShare: z.object({
    shareId: z.string().uuid('Missing or invalid shareId'),
  }),
  syncActivity: z.object({
    projectId: uuidSchema.optional(),
  }),
  linkGithub: z.object({
    provider_token: z.string().min(1, 'No GitHub token was provided by the sign-in flow'),
  }),
}

function parseBody<T>(schema: z.ZodType<T>, raw: unknown): T {
  const res = schema.safeParse(raw)
  if (!res.success) {
    const issue = res.error.issues[0]
    throw new HttpError(400, issue?.message || 'Invalid request body')
  }
  return res.data
}

async function withClient(userId: string): Promise<GithubClient> {
  const token = await getGithubToken(userId)
  return new GithubClient(token)
}

async function requireRepo(userId: string, projectId: string): Promise<{
  gh: GithubClient
  repoFullName: string
  project: Record<string, unknown>
}> {
  const project = await requireProjectOwner(userId, projectId)
  const fullName = project.github_repo_full_name as string | null
  if (!fullName) throw new HttpError(400, 'This project is not linked to a GitHub repository')
  return { gh: await withClient(userId), repoFullName: fullName, project }
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let nextIndex = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex++
      results[idx] = await fn(items[idx])
    }
  })
  await Promise.all(workers)
  return results
}

type Handler = (ctx: { userId: string; body: unknown }) => Promise<unknown>

const handlers: Record<string, Handler> = {
  status: async ({ userId }) => {
    const { data } = await serviceClient
      .from('github_accounts')
      .select('github_login, status, last_checked_at')
      .eq('user_id', userId)
      .maybeSingle()
    if (!data) return { connected: false, login: null, status: null }
    return { connected: data.status === 'active', login: data.github_login, status: data.status }
  },

  disconnect: async ({ userId }) => {
    await serviceClient.from('github_accounts').delete().eq('user_id', userId)
    invalidateCachePrefix(`gh:${userId}:`)
    return { ok: true as const }
  },

  repos: async ({ userId }) => {
    const key = `gh:${userId}:repos`
    const cached = getCached<{ repos: ReturnType<typeof toRepo>[] }>(key)
    if (cached) return cached
    const gh = await withClient(userId)
    const repos = await gh.repos()
    return setCached(key, { repos: repos.map(toRepo) }, 30_000)
  },

  branches: async ({ userId, body }) => {
    const { projectId } = parseBody(schemas.projectOnly, body)
    const key = `gh:${userId}:branches:${projectId}`
    const cached = getCached<{ branches: Array<{ name: string; commitSha: string }> }>(key)
    if (cached) return cached
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const branches = await gh.branches(repoFullName)
    return setCached(key, { branches: branches.map((b) => ({ name: b.name, commitSha: b.commit.sha })) }, 20_000)
  },

  commits: async ({ userId, body }) => {
    const { projectId, branch } = parseBody(schemas.commits, body)
    const key = `gh:${userId}:commits:${projectId}:${branch ?? 'default'}`
    const cached = getCached(key)
    if (cached) return cached
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const commits = await gh.commits(repoFullName, branch)
    return setCached(
      key,
      {
        commits: commits.map((c) => ({
          sha: c.sha,
          message: c.commit.message.split('\n')[0],
          author: c.commit.author.name,
          date: c.commit.author.date,
          url: c.html_url,
        })),
      },
      20_000,
    )
  },

  pulls: async ({ userId, body }) => {
    const { projectId, state } = parseBody(schemas.pulls, body)
    const key = `gh:${userId}:pulls:${projectId}:${state ?? 'open'}`
    const cached = getCached(key)
    if (cached) return cached
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const pulls = await gh.pulls(repoFullName, state ?? 'open')
    return setCached(
      key,
      {
        pulls: pulls.map((p) => ({
          number: p.number,
          title: p.title ?? `Pull request #${p.number}`,
          state: p.merged_at ? 'merged' : (p.state ?? 'open'),
          url: p.html_url,
          author: p.user?.login ?? 'unknown',
          head: p.head?.ref ?? '',
          base: p.base?.ref ?? '',
          createdAt: p.created_at ?? new Date().toISOString(),
          updatedAt: p.updated_at ?? p.created_at ?? new Date().toISOString(),
        })),
      },
      20_000,
    )
  },

  tree: async ({ userId, body }) => {
    const { projectId, branch, recursive } = parseBody(schemas.tree, body)
    const { gh, repoFullName, project } = await requireRepo(userId, projectId)
    const targetBranch = branch ?? String(project.default_branch ?? 'main')
    const tree = await gh.tree(repoFullName, targetBranch, recursive === true)
    return {
      truncated: tree.truncated ?? false,
      entries: tree.tree
        .filter((e) => e.type === 'blob' || e.type === 'tree')
        .map((e) => ({ path: e.path, type: e.type, size: e.size ?? 0, sha: e.sha })),
    }
  },

  file: async ({ userId, body }) => {
    const { projectId, path, branch } = parseBody(schemas.file, body)
    const { gh, repoFullName, project } = await requireRepo(userId, projectId)
    const targetBranch = branch ?? String(project.default_branch ?? 'main')
    return gh.file(repoFullName, path, targetBranch)
  },

  'create-branch': async ({ userId, body }) => {
    const { projectId, name, fromBranch } = parseBody(schemas.createBranch, body)
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const branches = await gh.branches(repoFullName)
    const source = fromBranch ?? branches[0]?.name
    if (!source) throw new HttpError(400, 'Repository has no branches to branch from')
    const sourceRef = branches.find((b) => b.name === source)
    if (!sourceRef) throw new HttpError(404, `Source branch ${source} not found`)
    const branch = await gh.createBranch(repoFullName, name, sourceRef.commit.sha)
    invalidateCachePrefix(`gh:${userId}:branches:${projectId}`)
    const commitSha =
      (branch as unknown as { object?: { sha?: string }; commit?: { sha?: string } }).object?.sha ??
      branch.commit?.sha ??
      sourceRef.commit.sha
    return { branch: { name, commitSha } }
  },

  commit: async ({ userId, body }) => {
    const { projectId, path, content, branch, originalSha, message } = parseBody(schemas.commit, body)
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const res = await gh.commitFile(repoFullName, path, branch, content, originalSha ?? null, message)
    invalidateCachePrefix(`gh:${userId}:commits:${projectId}`)
    return res
  },

  'pull-request': async ({ userId, body }) => {
    const { projectId, head, base, title, body: prBody } = parseBody(schemas.pullRequest, body)
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const res = await gh.createPullRequest(repoFullName, head, base, title, prBody)
    invalidateCachePrefix(`gh:${userId}:pulls:${projectId}`)
    return res
  },

  'merge-pull-request': async ({ userId, body }) => {
    const { projectId, number } = parseBody(schemas.mergePullRequest, body)
    const { gh, repoFullName } = await requireRepo(userId, projectId)
    const res = await gh.mergePullRequest(repoFullName, number)
    invalidateCachePrefix(`gh:${userId}:pulls:${projectId}`)
    invalidateCachePrefix(`gh:${userId}:commits:${projectId}`)
    return { merged: res.merged, sha: res.sha }
  },

  'rate-limit': async ({ userId }) => {
    const gh = await withClient(userId)
    return gh.rateLimit()
  },

  'refresh-project': async ({ userId, body }) => {
    const { projectId } = parseBody(schemas.projectOnly, body)
    const { gh, repoFullName, project } = await requireRepo(userId, projectId)
    const repo = await gh.repo(repoFullName)
    const updated = {
      name: project.is_demo ? (project.name as string) : repo.name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      description: project.is_demo ? (project.description as string) : (repo.description ?? ''),
      default_branch: repo.default_branch,
      language: repo.language,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await serviceClient.from('projects').update(updated).eq('id', projectId).select('*').single()
    if (error) throw new HttpError(500, 'Could not save project updates')
    await serviceClient.from('sync_history').insert({
      project_id: projectId,
      user_id: userId,
      status: 'success',
      message: `Refreshed from ${repoFullName}`,
      commits_synced: 0,
      finished_at: new Date().toISOString(),
    })
    const { data: act } = await serviceClient
      .from('project_activity')
      .insert({ project_id: projectId, user_id: userId, kind: 'sync', text: 'Refreshed project information from GitHub' })
      .select('*')
      .single()
    return {
      project: {
        id: String(data.id),
        name: String(data.name),
        description: String(data.description ?? ''),
        repo: String(data.github_repo_full_name ?? data.name),
        status: data.status as 'Active' | 'Paused',
        favorite: Boolean(data.favorite),
        archived: Boolean(data.archived),
        updatedAt: String(data.updated_at),
        source: data.source as 'imported' | 'registered' | 'sample',
        defaultBranch: String(data.default_branch),
        language: (data.language as string | null) ?? null,
        lastSyncedAt: (data.last_synced_at as string | null) ?? null,
        isDemo: Boolean(data.is_demo),
        githubUrl: (data.github_url as string | null) ?? null,
      },
      activity: act ? [{ id: String(act.id), projectId, text: String(act.text), kind: 'sync' as const, at: String(act.created_at), demo: false, url: null }] : [],
    }
  },

  'sync-all': async ({ userId }) => {
    const { data: rows, error } = await serviceClient.from('projects').select('*').eq('user_id', userId)
    if (error) throw new HttpError(500, 'Could not load projects')
    const gh = await withClient(userId)
    const linked = (rows ?? []).filter((r) => Boolean(r.github_repo_full_name))
    let synced = 0
    let errors = 0
    let lastError: string | null = null

    await mapWithConcurrency(linked, 4, async (row) => {
      const fullName = String(row.github_repo_full_name)
      const projectId = String(row.id)
      try {
        const repo = await gh.repo(fullName)
        await serviceClient
          .from('projects')
          .update({
            default_branch: repo.default_branch,
            language: repo.language,
            last_synced_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', projectId)
        await serviceClient.from('sync_history').insert({
          project_id: projectId,
          user_id: userId,
          status: 'success',
          message: `Synced ${fullName}`,
          commits_synced: 0,
          finished_at: new Date().toISOString(),
        })
        synced += 1
      } catch (e) {
        errors += 1
        lastError = e instanceof Error ? e.message : 'Unknown error'
        await serviceClient.from('sync_history').insert({
          project_id: projectId,
          user_id: userId,
          status: 'error',
          message: `Failed to sync ${fullName}`,
          error: lastError,
          finished_at: new Date().toISOString(),
        })
      }
    })

    if (errors > 0) {
      return { synced, errors, warning: lastError }
    }
    return { synced, errors }
  },

  history: async ({ userId }) => {
    const { data, error } = await serviceClient
      .from('sync_history')
      .select('*')
      .eq('user_id', userId)
      .order('started_at', { ascending: false })
      .limit(50)
    if (error) throw new HttpError(500, 'Could not load sync history')
    return {
      entries: (data ?? []).map((e) => ({
        id: String(e.id),
        projectId: (e.project_id as string | null) ?? null,
        status: e.status as 'success' | 'partial' | 'error',
        message: String(e.message ?? ''),
        error: (e.error as string | null) ?? null,
        commitsSynced: Number(e.commits_synced ?? 0),
        startedAt: String(e.started_at),
      })),
    }
  },

  'save-draft': async ({ userId, body }) => {
    const { projectId, path, content, baseContent, originalSha } = parseBody(schemas.saveDraft, body)
    await requireProjectOwner(userId, projectId)
    const { error } = await serviceClient.from('code_drafts').upsert(
      {
        project_id: projectId,
        user_id: userId,
        path,
        content,
        base_content: baseContent,
        original_sha: originalSha ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'project_id,path' },
    )
    if (error) throw new HttpError(500, 'Could not save the draft')
    return { ok: true as const }
  },

  'create-share': async ({ userId, body }) => {
    const { projectId, path, content, language, expiresInHours } = parseBody(schemas.createShare, body)
    await requireProjectOwner(userId, projectId)
    const { generateShareToken, hashShareToken } = await import('@/lib/server/crypto')
    const rawToken = generateShareToken()
    const expiresAt = typeof expiresInHours === 'number' && expiresInHours > 0 ? new Date(Date.now() + expiresInHours * 3_600_000).toISOString() : null
    const { error } = await serviceClient.from('code_shares').insert({
      project_id: projectId,
      user_id: userId,
      token_hash: hashShareToken(rawToken),
      path,
      snippet: content,
      language: language ?? null,
      expires_at: expiresAt,
    })
    if (error) throw new HttpError(500, 'Could not create the share link')
    return { token: rawToken }
  },

  shares: async ({ userId, body }) => {
    const { projectId } = parseBody(schemas.listShares, body)
    let query = serviceClient
      .from('code_shares')
      .select('id, project_id, path, language, expires_at, is_revoked, view_count, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (projectId) query = query.eq('project_id', projectId)
    const { data, error } = await query
    if (error) throw new HttpError(500, 'Could not load share links')
    return {
      shares: (data ?? []).map((s) => ({
        id: String(s.id),
        projectId: String(s.project_id),
        path: String(s.path),
        language: (s.language as string | null) ?? null,
        expiresAt: (s.expires_at as string | null) ?? null,
        isRevoked: Boolean(s.is_revoked),
        viewCount: Number(s.view_count ?? 0),
        createdAt: String(s.created_at),
      })),
    }
  },

  'revoke-share': async ({ userId, body }) => {
    const { shareId } = parseBody(schemas.revokeShare, body)
    const { data, error } = await serviceClient
      .from('code_shares')
      .update({ is_revoked: true })
      .eq('id', shareId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle()
    if (error) throw new HttpError(500, 'Could not revoke share link')
    if (!data) throw new HttpError(404, 'Share link not found')
    return { ok: true as const }
  },

  'sync-activity': async ({ userId, body }) => {
    const { projectId } = parseBody(schemas.syncActivity, body)
    const gh = await withClient(userId)
    let projQuery = serviceClient.from('projects').select('id, github_repo_full_name, default_branch').eq('user_id', userId)
    if (projectId) projQuery = projQuery.eq('id', projectId)
    const { data: rows, error } = await projQuery
    if (error) throw new HttpError(500, 'Could not load projects')

    const linked = (rows ?? []).filter((r) => Boolean(r.github_repo_full_name))
    const candidates: Array<{
      project_id: string
      user_id: string
      kind: 'commit' | 'pull_request'
      text: string
      url: string
      github_event_id: string
      created_at: string
    }> = []

    await mapWithConcurrency(linked, 3, async (row) => {
      const fullName = String(row.github_repo_full_name)
      const pid = String(row.id)
      const branch = String(row.default_branch ?? 'main')
      const [commits, pulls] = await Promise.all([
        gh.commits(fullName, branch).catch(() => []),
        gh.pulls(fullName, 'all').catch(() => []),
      ])
      for (const c of commits.slice(0, 15)) {
        const msg = c.commit.message.split('\n')[0] || 'Commit'
        candidates.push({
          project_id: pid,
          user_id: userId,
          kind: 'commit',
          text: `${msg} (${c.sha.slice(0, 7)})`,
          url: c.html_url,
          github_event_id: `commit:${fullName}:${c.sha}`,
          created_at: c.commit.author.date,
        })
      }
      for (const p of pulls.slice(0, 15)) {
        candidates.push({
          project_id: pid,
          user_id: userId,
          kind: 'pull_request',
          text: `PR #${p.number}: ${p.title ?? 'Pull request'} (${p.state ?? 'open'})`,
          url: p.html_url,
          github_event_id: `pr:${fullName}:${p.number}`,
          created_at: p.updated_at ?? p.created_at ?? new Date().toISOString(),
        })
      }
    })

    if (candidates.length === 0) return { inserted: 0 }

    const eventIds = candidates.map((c) => c.github_event_id)
    const { data: existing } = await serviceClient
      .from('project_activity')
      .select('github_event_id')
      .eq('user_id', userId)
      .in('github_event_id', eventIds)

    const existingSet = new Set((existing ?? []).map((e) => String(e.github_event_id)))
    const toInsert = candidates.filter((c) => !existingSet.has(c.github_event_id))
    if (toInsert.length === 0) return { inserted: 0 }

    const { error: insertError } = await serviceClient.from('project_activity').insert(toInsert)
    if (insertError && (insertError as { code?: string }).code !== '23505') {
      throw new HttpError(500, 'Could not save synced activity')
    }
    return { inserted: toInsert.length }
  },
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  try {
    const ip = getClientIp(req)
    const ipLimit = checkRateLimit(`gh:ip:${ip}`, 120, 60_000)
    if (!ipLimit.allowed) {
      return fail('Too many requests. Please slow down.', 429, req, { 'Retry-After': String(ipLimit.retryAfterSeconds) })
    }

    const { userId } = await requireUser(req)
    const userLimit = checkRateLimit(`gh:user:${userId}`, 60, 60_000)
    if (!userLimit.allowed) {
      return fail('Rate limit reached. Please wait a moment and try again.', 429, req, {
        'Retry-After': String(userLimit.retryAfterSeconds),
      })
    }

    let body: unknown = {}
    try {
      body = await req.json()
    } catch {
      body = {}
    }
    const handler = handlers[action]
    if (!handler) return fail('Unknown action', 404, req)
    const started = performance.now()
    const result = await handler({ userId, body })
    const ms = Math.max(1, Math.round(performance.now() - started))
    return ok(result, req, { 'X-Response-Time': `${ms}ms` })
  } catch (e) {
    if (e instanceof HttpError) return fail(e.message, e.status, req)
    console.error('[api/gh] unexpected error', e)
    return fail('Something went wrong. Please try again.', 500, req)
  }
}

// Token capture endpoint: called by the auth callback page right after OAuth,
// exchanges the provider token for a GitHub identity and stores it server-side.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  try {
    if (action !== 'link-github') return fail('Unknown action', 404, req)
    const ip = getClientIp(req)
    const ipLimit = checkRateLimit(`gh-link:ip:${ip}`, 30, 60_000)
    if (!ipLimit.allowed) {
      return fail('Too many requests. Please slow down.', 429, req, { 'Retry-After': String(ipLimit.retryAfterSeconds) })
    }

    const { userId } = await requireUser(req)
    const userLimit = checkRateLimit(`gh-link:user:${userId}`, 15, 60_000)
    if (!userLimit.allowed) {
      return fail('Rate limit reached. Please wait a moment.', 429, req, { 'Retry-After': String(userLimit.retryAfterSeconds) })
    }

    const rawBody = await req.json().catch(() => ({}))
    const { provider_token: providerToken } = parseBody(schemas.linkGithub, rawBody)

    const gh = new GithubClient(providerToken)
    let login: string
    let ghId: number
    try {
      const user = await gh.user()
      login = user.login
      ghId = user.id
    } catch {
      return fail('The GitHub token is not valid', 400, req)
    }
    const { error } = await serviceClient.from('github_accounts').upsert({
      user_id: userId,
      github_login: login,
      github_id: ghId,
      token_encrypted: encryptToken(providerToken),
      token_fingerprint: fingerprint(providerToken),
      status: 'active',
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    if (error) {
      console.error('[api/gh] failed to store github account', error)
      return fail('Could not save the GitHub connection', 500, req)
    }
    return ok({ ok: true, login }, req)
  } catch (e) {
    if (e instanceof HttpError) return fail(e.message, e.status, req)
    console.error('[api/gh] link error', e)
    return fail('Something went wrong while linking GitHub', 500, req)
  }
}
