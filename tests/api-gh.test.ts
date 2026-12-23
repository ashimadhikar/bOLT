import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.hoisted(() => {
  process.env.GITHUB_TOKEN_SECRET = Buffer.alloc(32, 7).toString('base64')
  process.env.NEXT_PUBLIC_SITE_URL = 'https://orbit.example.com'
})

const PROJECT_ID = '11111111-1111-4111-8111-111111111111'
const SHARE_ID = '22222222-2222-4222-8222-222222222222'
const USER_ID = 'user-123'
const OTHER_USER_ID = 'user-999'

const mockState = {
  authUser: { id: USER_ID, email: 'alex@example.com' } as { id: string; email: string } | null,
  githubAccount: {
    user_id: USER_ID,
    github_login: 'alex-dev',
    status: 'active',
    token_encrypted: '',
    last_checked_at: '2026-01-01T00:00:00Z',
  } as Record<string, unknown> | null,
  projects: [
    {
      id: PROJECT_ID,
      user_id: USER_ID,
      name: 'Orbit App',
      description: 'Workspace',
      github_repo_full_name: 'alex-dev/orbit',
      github_repo_id: 42,
      default_branch: 'main',
      status: 'Active',
      favorite: false,
      archived: false,
      source: 'imported',
      language: 'TypeScript',
      last_synced_at: null,
      updated_at: '2026-01-01T00:00:00Z',
      is_demo: false,
      github_url: 'https://github.com/alex-dev/orbit',
    },
  ] as Record<string, unknown>[],
  shares: [] as Record<string, unknown>[],
  syncHistory: [] as Record<string, unknown>[],
  rpcResult: null as Record<string, unknown> | null,
}

function makeQuery(table: string) {
  const filters: Record<string, unknown> = {}
  let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  let payload: Record<string, unknown> | null = null

  const chain: Record<string, unknown> = {
    select: () => chain,
    insert: (row: Record<string, unknown>) => {
      op = 'insert'
      payload = row
      return chain
    },
    update: (row: Record<string, unknown>) => {
      op = 'update'
      payload = row
      return chain
    },
    upsert: (row: Record<string, unknown>) => {
      op = 'upsert'
      payload = row
      return chain
    },
    delete: () => {
      op = 'delete'
      return chain
    },
    eq: (col: string, val: unknown) => {
      filters[col] = val
      return chain
    },
    in: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => exec(true),
    single: async () => exec(true),
    then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => exec(false).then(resolve, reject),
  }

  async function exec(single: boolean) {
    if (table === 'github_accounts') {
      if (op === 'delete') {
        mockState.githubAccount = null
        return { data: null, error: null }
      }
      if (op === 'upsert') {
        mockState.githubAccount = { ...payload }
        return { data: mockState.githubAccount, error: null }
      }
      const match = mockState.githubAccount && (!filters.user_id || mockState.githubAccount.user_id === filters.user_id)
      return { data: match ? mockState.githubAccount : null, error: null }
    }

    if (table === 'projects') {
      if (op === 'update') {
        const idx = mockState.projects.findIndex((p) => p.id === filters.id)
        if (idx >= 0) {
          mockState.projects[idx] = { ...mockState.projects[idx], ...payload }
          return { data: single ? mockState.projects[idx] : [mockState.projects[idx]], error: null }
        }
        return { data: null, error: null }
      }
      const list = mockState.projects.filter((p) => (!filters.id || p.id === filters.id) && (!filters.user_id || p.user_id === filters.user_id))
      return { data: single ? (list[0] ?? null) : list, error: null }
    }

    if (table === 'sync_history') {
      if (op === 'insert' && payload) {
        mockState.syncHistory.push({ id: 'sync-1', started_at: '2026-01-01T00:00:00Z', ...payload })
        return { data: payload, error: null }
      }
      const list = mockState.syncHistory.filter((s) => !filters.user_id || s.user_id === filters.user_id)
      return { data: list, error: null }
    }

    if (table === 'project_activity') {
      if (op === 'insert' && payload) {
        const rows = Array.isArray(payload) ? payload : [payload]
        const inserted = rows.map((r, i) => ({ id: `act-${i}`, created_at: '2026-01-01T00:00:00Z', ...r }))
        return { data: single ? inserted[0] : inserted, error: null }
      }
      return { data: [], error: null }
    }

    if (table === 'code_drafts') {
      return { data: null, error: null }
    }

    if (table === 'code_shares') {
      if (op === 'insert' && payload) {
        const row = { id: SHARE_ID, created_at: '2026-01-01T00:00:00Z', is_revoked: false, view_count: 0, ...payload }
        mockState.shares.push(row)
        return { data: row, error: null }
      }
      if (op === 'update' && payload) {
        const idx = mockState.shares.findIndex((s) => s.id === filters.id && s.user_id === filters.user_id)
        if (idx >= 0) {
          mockState.shares[idx] = { ...mockState.shares[idx], ...payload }
          return { data: single ? mockState.shares[idx] : [mockState.shares[idx]], error: null }
        }
        return { data: null, error: null }
      }
      const list = mockState.shares.filter(
        (s) => (!filters.user_id || s.user_id === filters.user_id) && (!filters.project_id || s.project_id === filters.project_id),
      )
      return { data: single ? (list[0] ?? null) : list, error: null }
    }

    return { data: single ? null : [], error: null }
  }

  return chain
}

vi.mock('@/lib/server/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/auth')>()
  return {
    ...actual,
    serviceClient: {
      auth: {
        getUser: async (token: string) => {
          if (token === 'valid-token' && mockState.authUser) {
            return { data: { user: mockState.authUser }, error: null }
          }
          return { data: { user: null }, error: new Error('Invalid token') }
        },
      },
      from: (table: string) => makeQuery(table),
      rpc: async (fn: string) => {
        if (fn === 'increment_share_view') {
          return { data: mockState.rpcResult ? [mockState.rpcResult] : [], error: null }
        }
        return { data: null, error: null }
      },
    },
    requireUser: async (req: Request) => {
      const auth = req.headers.get('Authorization')
      if (!auth?.startsWith('Bearer ')) throw new actual.HttpError(401, 'Not signed in')
      const token = auth.slice('Bearer '.length)
      if (token !== 'valid-token' || !mockState.authUser) throw new actual.HttpError(401, 'Invalid or expired session')
      return { userId: mockState.authUser.id, email: mockState.authUser.email }
    },
    requireProjectOwner: async (userId: string, projectId: string) => {
      const project = mockState.projects.find((p) => p.id === projectId)
      if (!project) throw new actual.HttpError(404, 'Project not found')
      if (project.user_id !== userId) throw new actual.HttpError(403, 'You do not have access to this project')
      return project
    },
    getGithubToken: async (userId: string) => {
      if (!mockState.githubAccount || mockState.githubAccount.user_id !== userId) {
        throw new actual.HttpError(403, 'GitHub is not connected. Open Settings and connect your account.')
      }
      return 'gho_mock_token'
    },
  }
})

import { POST, PUT, OPTIONS } from '@/app/api/gh/[action]/route'
import { GET as GET_SHARE } from '@/app/api/share/[token]/route'
import { resetRateLimitsForTest } from '@/lib/server/rate-limit'
import { clearServerCacheForTest } from '@/lib/server/cache'

function makeReq(action: string, body: unknown, opts?: { token?: string; method?: string; ip?: string }) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    origin: 'https://orbit.example.com',
  }
  if (opts?.token !== undefined) {
    headers.Authorization = `Bearer ${opts.token}`
  } else {
    headers.Authorization = 'Bearer valid-token'
  }
  if (opts?.ip) headers['x-forwarded-for'] = opts.ip
  return new NextRequest(`https://orbit.example.com/api/gh/${action}`, {
    method: opts?.method ?? 'POST',
    headers,
    body: JSON.stringify(body),
  })
}

describe('ORBIT API security & GitHub actions', () => {
  beforeEach(() => {
    resetRateLimitsForTest()
    clearServerCacheForTest()
    mockState.authUser = { id: USER_ID, email: 'alex@example.com' }
    mockState.githubAccount = {
      user_id: USER_ID,
      github_login: 'alex-dev',
      status: 'active',
      token_encrypted: 'enc',
      last_checked_at: '2026-01-01T00:00:00Z',
    }
    mockState.projects = [
      {
        id: PROJECT_ID,
        user_id: USER_ID,
        name: 'Orbit App',
        description: 'Workspace',
        github_repo_full_name: 'alex-dev/orbit',
        github_repo_id: 42,
        default_branch: 'main',
        status: 'Active',
        favorite: false,
        archived: false,
        source: 'imported',
        language: 'TypeScript',
        last_synced_at: null,
        updated_at: '2026-01-01T00:00:00Z',
        is_demo: false,
        github_url: 'https://github.com/alex-dev/orbit',
      },
    ]
    mockState.shares = []
    mockState.syncHistory = []
    mockState.rpcResult = null

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const u = String(url)
        if (u.endsWith('/user')) {
          return new Response(JSON.stringify({ login: 'alex-dev', id: 99 }), { status: 200 })
        }
        if (u.includes('/user/repos')) {
          return new Response(
            JSON.stringify([
              {
                id: 42,
                full_name: 'alex-dev/orbit',
                name: 'orbit',
                description: 'Workspace',
                default_branch: 'main',
                html_url: 'https://github.com/alex-dev/orbit',
                language: 'TypeScript',
                private: false,
                updated_at: '2026-01-01T00:00:00Z',
              },
            ]),
            { status: 200 },
          )
        }
        if (u.includes('/branches/main')) {
          return new Response(JSON.stringify({ commit: { commit: { tree: { sha: 'tree-sha-1' } } } }), { status: 200 })
        }
        if (u.includes('/branches')) {
          return new Response(JSON.stringify([{ name: 'main', commit: { sha: 'sha-main' } }]), { status: 200 })
        }
        if (u.includes('/commits')) {
          return new Response(
            JSON.stringify([
              {
                sha: 'commit-1',
                html_url: 'https://github.com/alex-dev/orbit/commit/commit-1',
                commit: { message: 'Initial commit', author: { name: 'Alex', date: '2026-01-01T00:00:00Z' } },
              },
            ]),
            { status: 200 },
          )
        }
        if (u.includes('/pulls') && (!init?.method || init.method === 'GET')) {
          return new Response(
            JSON.stringify([
              {
                number: 7,
                title: 'Add aurora shader',
                state: 'open',
                html_url: 'https://github.com/alex-dev/orbit/pull/7',
                user: { login: 'alex-dev' },
                head: { ref: 'feat/aurora' },
                base: { ref: 'main' },
                created_at: '2026-01-01T00:00:00Z',
                updated_at: '2026-01-01T00:00:00Z',
              },
            ]),
            { status: 200 },
          )
        }
        if (u.includes('/pulls') && init?.method === 'POST') {
          return new Response(JSON.stringify({ number: 8, html_url: 'https://github.com/alex-dev/orbit/pull/8' }), { status: 201 })
        }
        if (u.includes('/git/trees/')) {
          return new Response(
            JSON.stringify({
              sha: 'tree-sha-1',
              truncated: false,
              tree: [{ path: 'README.md', type: 'blob', size: 120, sha: 'blob-1' }],
            }),
            { status: 200 },
          )
        }
        if (u.includes('/contents/')) {
          if (init?.method === 'PUT') {
            return new Response(
              JSON.stringify({
                content: { sha: 'new-blob', html_url: 'https://github.com/alex-dev/orbit/blob/main/README.md' },
                commit: { sha: 'new-commit-sha' },
              }),
              { status: 200 },
            )
          }
          return new Response(
            JSON.stringify({
              sha: 'blob-1',
              encoding: 'base64',
              content: Buffer.from('# Hello', 'utf8').toString('base64'),
            }),
            { status: 200 },
          )
        }
        if (u.includes('/git/refs') && init?.method === 'POST') {
          return new Response(JSON.stringify({ ref: 'refs/heads/feat/test', object: { sha: 'sha-main' } }), { status: 201 })
        }
        if (u.endsWith('/repos/alex-dev/orbit')) {
          return new Response(
            JSON.stringify({
              id: 42,
              full_name: 'alex-dev/orbit',
              name: 'orbit',
              description: 'Updated',
              default_branch: 'main',
              html_url: 'https://github.com/alex-dev/orbit',
              language: 'TypeScript',
              private: false,
              updated_at: '2026-01-02T00:00:00Z',
            }),
            { status: 200 },
          )
        }
        return new Response('Not Found', { status: 404 })
      }),
    )
  })

  it('rejects unauthenticated requests with 401 and sets non-wildcard CORS', async () => {
    const req = new NextRequest('https://orbit.example.com/api/gh/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    const res = await POST(req, { params: Promise.resolve({ action: 'status' }) })
    expect(res.status).toBe(401)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://orbit.example.com')

    const optRes = await OPTIONS(req)
    expect(optRes.status).toBe(204)
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('https://orbit.example.com')
  })

  it('returns 403 when GitHub is not connected on repos', async () => {
    mockState.githubAccount = null
    const res = await POST(makeReq('repos', {}), { params: Promise.resolve({ action: 'repos' }) })
    expect(res.status).toBe(403)
  })

  it('enforces project ownership with 403', async () => {
    mockState.projects[0].user_id = OTHER_USER_ID
    const res = await POST(makeReq('branches', { projectId: PROJECT_ID }), { params: Promise.resolve({ action: 'branches' }) })
    expect(res.status).toBe(403)
  })

  it('validates request bodies with Zod and returns 400 on invalid input', async () => {
    const badId = await POST(makeReq('branches', { projectId: 'not-a-uuid' }), { params: Promise.resolve({ action: 'branches' }) })
    expect(badId.status).toBe(400)

    const badPath = await POST(makeReq('file', { projectId: PROJECT_ID, path: '../secret' }), { params: Promise.resolve({ action: 'file' }) })
    expect(badPath.status).toBe(400)

    const badBranch = await POST(makeReq('create-branch', { projectId: PROJECT_ID, name: '-bad' }), {
      params: Promise.resolve({ action: 'create-branch' }),
    })
    expect(badBranch.status).toBe(400)
  })

  it('handles all GitHub actions with mocked GitHub API', async () => {
    const run = async (action: string, body: Record<string, unknown> = {}) => {
      const res = await POST(makeReq(action, body), { params: Promise.resolve({ action }) })
      expect(res.status).toBe(200)
      return res.json()
    }

    expect(await run('status')).toEqual({ connected: true, login: 'alex-dev', status: 'active' })
    expect((await run('repos')).repos).toHaveLength(1)
    expect((await run('branches', { projectId: PROJECT_ID })).branches[0].name).toBe('main')
    expect((await run('commits', { projectId: PROJECT_ID })).commits[0].sha).toBe('commit-1')
    expect((await run('pulls', { projectId: PROJECT_ID })).pulls[0].number).toBe(7)
    expect((await run('tree', { projectId: PROJECT_ID, recursive: true })).entries[0].path).toBe('README.md')
    expect((await run('file', { projectId: PROJECT_ID, path: 'README.md' })).content).toBe('# Hello')
    expect((await run('create-branch', { projectId: PROJECT_ID, name: 'feat/test' })).branch.commitSha).toBe('sha-main')
    expect((await run('commit', { projectId: PROJECT_ID, path: 'README.md', content: '# Updated', branch: 'main' })).commitSha).toBe('new-commit-sha')
    expect((await run('pull-request', { projectId: PROJECT_ID, head: 'feat/test', base: 'main', title: 'Test PR' })).number).toBe(8)
    expect((await run('refresh-project', { projectId: PROJECT_ID })).project.id).toBe(PROJECT_ID)
    expect((await run('sync-all')).synced).toBe(1)
    expect((await run('sync-activity')).inserted).toBeGreaterThan(0)
    expect((await run('history')).entries.length).toBeGreaterThan(0)
    expect(await run('save-draft', { projectId: PROJECT_ID, path: 'README.md', content: 'draft' })).toEqual({ ok: true })

    const shareRes = await run('create-share', { projectId: PROJECT_ID, path: 'README.md', content: 'console.log(1)', expiresInHours: 24 })
    expect(typeof shareRes.token).toBe('string')
    expect((await run('shares', { projectId: PROJECT_ID })).shares).toHaveLength(1)
    expect(await run('revoke-share', { shareId: SHARE_ID })).toEqual({ ok: true })

    expect(await run('disconnect')).toEqual({ ok: true })
  })

  it('links GitHub account via PUT link-github', async () => {
    const res = await PUT(makeReq('link-github', { provider_token: 'gho_new' }, { method: 'PUT' }), {
      params: Promise.resolve({ action: 'link-github' }),
    })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, login: 'alex-dev' })
  })

  it('increments share view count atomically and rejects invalid tokens', async () => {
    const badRes = await GET_SHARE(new NextRequest('https://orbit.example.com/api/share/short'), {
      params: Promise.resolve({ token: 'short' }),
    })
    expect(badRes.status).toBe(404)

    mockState.rpcResult = {
      path: 'README.md',
      snippet: 'console.log(1)',
      language: 'typescript',
      created_at: '2026-01-01T00:00:00Z',
      expires_at: null,
      view_count: 5,
    }
    const okRes = await GET_SHARE(new NextRequest('https://orbit.example.com/api/share/abcdefghijklmnop1234'), {
      params: Promise.resolve({ token: 'abcdefghijklmnop1234' }),
    })
    expect(okRes.status).toBe(200)
    const json = await okRes.json()
    expect(json.viewCount).toBe(5)
  })

  it('enforces per-user rate limit with 429', async () => {
    for (let i = 0; i < 60; i++) {
      const res = await POST(makeReq('status', {}, { ip: `10.0.0.${i}` }), { params: Promise.resolve({ action: 'status' }) })
      expect(res.status).toBe(200)
    }
    const limited = await POST(makeReq('status', {}, { ip: '10.0.0.99' }), { params: Promise.resolve({ action: 'status' }) })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('Retry-After')).toBeTruthy()
  })
})
