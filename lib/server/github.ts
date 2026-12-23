import { HttpError } from '@/lib/server/auth'

const API = 'https://api.github.com'

interface RepoApi {
  id: number
  full_name: string
  name: string
  description: string | null
  default_branch: string
  html_url: string
  language: string | null
  private: boolean
  updated_at: string
}

interface BranchApi {
  name: string
  commit: { sha: string }
}

interface CommitApi {
  sha: string
  html_url: string
  commit: { message: string; author: { name: string; date: string } }
}

interface TreeApi {
  sha: string
  truncated?: boolean
  tree: { path: string; type: 'blob' | 'tree'; size?: number; sha?: string }[]
}

interface ContentApi {
  sha: string
  encoding: 'base64' | 'none'
  content: string | null
}

interface PullApi {
  number: number
  title?: string
  state?: string
  merged_at?: string | null
  html_url: string
  created_at?: string
  updated_at?: string
  user?: { login: string } | null
  head?: { ref: string }
  base?: { ref: string }
}

interface RateLimitApi {
  resources: {
    core: { limit: number; remaining: number; reset: number }
  }
}

export class GithubClient {
  private token: string

  constructor(token: string) {
    this.token = token
  }

  private async request<T>(path: string, init?: RequestInit & { raw?: false }): Promise<T>
  private async request(path: string, init: RequestInit & { raw: true }): Promise<Response>
  private async request<T>(path: string, init?: RequestInit & { raw?: boolean }): Promise<T | Response> {
    let res: Response
    try {
      res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
        ...init,
        signal: init?.signal ?? AbortSignal.timeout(12_000),
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...init?.headers,
        },
      })
    } catch {
      throw new HttpError(502, 'GitHub could not be reached')
    }
    if (init?.raw) return res
    if (res.status === 401) throw new HttpError(403, 'GitHub authorization expired or revoked. Reconnect your account.')
    if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw new HttpError(429, 'GitHub rate limit reached. Try again later.')
    if (res.status === 404) throw new HttpError(404, 'Not found on GitHub')
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new HttpError(502, `GitHub request failed (${res.status}). ${body.slice(0, 200)}`)
    }
    return (await res.json()) as T
  }

  private async requestPaginated<T>(path: string, maxPages = 10): Promise<T[]> {
    const results: T[] = []
    let nextUrl: string | null = path
    let pages = 0

    while (nextUrl && pages < maxPages) {
      const res: Response = await this.request(nextUrl, { raw: true })
      if (res.status === 401) throw new HttpError(403, 'GitHub authorization expired or revoked. Reconnect your account.')
      if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
        throw new HttpError(429, 'GitHub rate limit reached. Try again later.')
      }
      if (res.status === 404) throw new HttpError(404, 'Not found on GitHub')
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new HttpError(502, `GitHub request failed (${res.status}). ${body.slice(0, 200)}`)
      }
      const pageData = (await res.json()) as T[]
      results.push(...pageData)
      pages += 1

      const link: string | null = res.headers.get('link')
      nextUrl = link ? (link.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null) : null
    }

    return results
  }

  user(): Promise<{ login: string; id: number }> {
    return this.request('/user')
  }

  async rateLimit(): Promise<{ limit: number; remaining: number; resetAt: string | null }> {
    const r = await this.request<RateLimitApi>('/rate_limit')
    const core = r.resources?.core
    if (!core) throw new HttpError(502, 'Could not read the GitHub rate limit')
    return {
      limit: core.limit,
      remaining: core.remaining,
      resetAt: core.reset ? new Date(core.reset * 1000).toISOString() : null,
    }
  }

  repos(): Promise<RepoApi[]> {
    return this.requestPaginated('/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator', 10)
  }

  repo(fullName: string): Promise<RepoApi> {
    return this.request(`/repos/${fullName}`)
  }

  branches(fullName: string): Promise<BranchApi[]> {
    return this.requestPaginated(`/repos/${fullName}/branches?per_page=100`, 10)
  }

  commits(fullName: string, branch?: string): Promise<CommitApi[]> {
    return this.requestPaginated(`/repos/${fullName}/commits?per_page=100${branch ? `&sha=${encodeURIComponent(branch)}` : ''}`, 3)
  }

  pulls(fullName: string, state: 'open' | 'closed' | 'all' = 'open'): Promise<PullApi[]> {
    return this.requestPaginated(`/repos/${fullName}/pulls?state=${state}&per_page=100&sort=updated&direction=desc`, 3)
  }

  async tree(fullName: string, branch: string, recursive: boolean): Promise<TreeApi> {
    const ref = encodeURIComponent(branch)
    const meta = await this.request<{ commit: { commit: { tree: { sha: string } } } }>(`/repos/${fullName}/branches/${ref}`)
    const sha = meta.commit.commit.tree.sha
    return this.request(`/repos/${fullName}/git/trees/${sha}${recursive ? '?recursive=1' : ''}`)
  }

  async file(fullName: string, path: string, branch?: string): Promise<{ content: string; sha: string }> {
    const q = branch ? `?ref=${encodeURIComponent(branch)}` : ''
    const data = await this.request<ContentApi>(`/repos/${fullName}/contents/${encodeURIComponent(path)}${q}`)
    if (data.encoding !== 'base64' || data.content === null) throw new HttpError(415, 'File content is not readable text')
    return { content: Buffer.from(data.content, 'base64').toString('utf8'), sha: data.sha }
  }

  async createBranch(fullName: string, name: string, fromSha: string): Promise<BranchApi> {
    return this.request(`/repos/${fullName}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${name}`, sha: fromSha }),
    })
  }

  async commitFile(
    fullName: string,
    path: string,
    branch: string,
    content: string,
    originalSha?: string | null,
    message?: string,
  ): Promise<{ commitSha: string; htmlUrl: string }> {
    const res = await this.request<{ content: { sha: string; html_url: string | null }; commit: { sha: string } }>(
      `/repos/${fullName}/contents/${encodeURIComponent(path)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          message: message || `Update ${path} via ORBIT`,
          content: Buffer.from(content, 'utf8').toString('base64'),
          branch,
          ...(originalSha ? { sha: originalSha } : {}),
        }),
      },
    )
    return { commitSha: res.commit.sha, htmlUrl: res.content.html_url ?? `https://github.com/${fullName}/blob/${branch}/${path}` }
  }

  async createPullRequest(fullName: string, head: string, base: string, title: string, body?: string): Promise<PullApi> {
    return this.request(`/repos/${fullName}/pulls`, {
      method: 'POST',
      body: JSON.stringify({ title, head, base, body: body ?? '', draft: true }),
    })
  }

  async mergePullRequest(fullName: string, number: number, commitMessage?: string): Promise<{ merged: boolean; sha: string }> {
    return this.request(`/repos/${fullName}/pulls/${number}/merge`, {
      method: 'PUT',
      body: JSON.stringify({ commit_message: commitMessage ?? `Merge PR #${number} via ORBIT` }),
    })
  }
}

export function toRepo(r: RepoApi) {
  return {
    id: r.id,
    fullName: r.full_name,
    name: r.name,
    description: r.description,
    defaultBranch: r.default_branch,
    htmlUrl: r.html_url,
    language: r.language,
    private: r.private,
    updatedAt: r.updated_at,
  }
}

export type { RepoApi, BranchApi, CommitApi, TreeApi }
