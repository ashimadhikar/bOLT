import { createHash } from 'node:crypto'
import { NextRequest } from 'next/server'
import { serviceClient } from '@/lib/server/auth'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ip = getClientIp(req)
  const ipLimit = checkRateLimit(`share:ip:${ip}`, 60, 60_000)
  if (!ipLimit.allowed) {
    return Response.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } },
    )
  }

  const { token } = await params
  if (!token || token.length < 16 || token.length > 128 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return Response.json({ error: 'Invalid share link' }, { status: 404 })
  }

  const tokenHash = createHash('sha256').update(token).digest('hex')
  const { data, error } = await serviceClient.rpc('increment_share_view', {
    p_token_hash: tokenHash,
  })

  const row = Array.isArray(data) ? data[0] : data
  if (error || !row) {
    return Response.json({ error: 'This share link is no longer available' }, { status: 404 })
  }

  return Response.json({
    path: row.path,
    content: row.snippet,
    language: row.language,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    viewCount: Number(row.view_count ?? 1),
  })
}
