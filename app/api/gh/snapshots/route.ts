import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { HttpError, requireProjectOwner, requireUser, serviceClient } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'

const snapshotSchema = z.object({
  projectId: z.string().uuid('Missing or invalid projectId'),
  label: z.string().trim().max(120).default(''),
  files: z.record(z.string(), z.string().max(400_000)).max(50, 'Too many files in one snapshot'),
})

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireUser(req)
    const raw = await req.json().catch(() => ({}))
    const parsed = snapshotSchema.safeParse(raw)
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid snapshot')
    }
    const { projectId, label, files } = parsed.data
    await requireProjectOwner(userId, projectId)
    const { data, error } = await serviceClient
      .from('code_snapshots')
      .insert({ project_id: projectId, user_id: userId, label, files })
      .select('id, label, created_at')
      .single()
    if (error) throw new HttpError(500, 'Could not save the snapshot')
    return NextResponse.json({
      id: String(data.id),
      label: String(data.label ?? ''),
      at: String(data.created_at),
      fileCount: Object.keys(files).length,
    })
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status })
    console.error('[api/gh/snapshots] unexpected error', e)
    return NextResponse.json({ error: 'Something went wrong while saving the snapshot' }, { status: 500 })
  }
}
