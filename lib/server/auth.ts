import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { decryptToken } from '@/lib/server/crypto'

let _serviceClient: SupabaseClient | null = null

export function getServiceClient(): SupabaseClient {
  if (_serviceClient) return _serviceClient
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new HttpError(500, 'Supabase server environment variables are not configured')
  }
  _serviceClient = createClient(url, key, { auth: { persistSession: false } })
  return _serviceClient
}

export const serviceClient = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    const client = getServiceClient()
    const value = Reflect.get(client, prop, receiver)
    return typeof value === 'function' ? value.bind(client) : value
  },
})

export async function requireUser(req: Request): Promise<{ userId: string; email: string | null }> {
  const auth = req.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) throw new HttpError(401, 'Not signed in')
  const token = auth.slice('Bearer '.length)
  const { data, error } = await serviceClient.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session')
  return { userId: data.user.id, email: data.user.email ?? null }
}

export async function getGithubToken(userId: string): Promise<string> {
  const { data, error } = await serviceClient
    .from('github_accounts')
    .select('token_encrypted, status')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not look up the GitHub connection')
  if (!data) throw new HttpError(403, 'GitHub is not connected. Open Settings and connect your account.')
  if (data.status === 'revoked') throw new HttpError(403, 'GitHub access was revoked. Reconnect your account.')
  return decryptToken(String(data.token_encrypted))
}

export async function requireProjectOwner(userId: string, projectId: string): Promise<Record<string, unknown>> {
  const { data, error } = await serviceClient.from('projects').select('*').eq('id', projectId).maybeSingle()
  if (error) throw new HttpError(500, 'Could not load the project')
  if (!data || (data as Record<string, unknown>).user_id !== userId) throw new HttpError(404, 'Project not found')
  return data as Record<string, unknown>
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
