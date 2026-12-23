import { describe, it, expect, beforeEach } from 'vitest'
import { getDataAdapter, localAdapter, resetLocalAdapterCache, supabaseAdapter } from '@/lib/data-adapter'

describe('DataAdapter (local & supabase stub)', () => {
  beforeEach(() => {
    resetLocalAdapterCache()
  })

  it('returns localAdapter by default and supabaseAdapter when requested', () => {
    expect(getDataAdapter('local').kind).toBe('local')
    expect(getDataAdapter('supabase').kind).toBe('supabase')
  })

  it('supports project CRUD in localAdapter', async () => {
    const initial = await localAdapter.listProjects()
    expect(initial.length).toBeGreaterThan(0)

    const created = await localAdapter.createProject({
      name: 'Test Repo',
      description: 'Local test',
      repo: 'alex-rivera/test-repo',
      source: 'registered',
    })
    expect(created.name).toBe('Test Repo')

    await localAdapter.updateProject(created.id, { favorite: true, status: 'Paused' })
    const afterUpdate = await localAdapter.listProjects()
    expect(afterUpdate.find((p) => p.id === created.id)?.favorite).toBe(true)

    await localAdapter.deleteProject(created.id)
    const afterDelete = await localAdapter.listProjects()
    expect(afterDelete.some((p) => p.id === created.id)).toBe(false)
  })

  it('supports pull requests, shares, activities, and profile in localAdapter', async () => {
    const projects = await localAdapter.listProjects()
    const pid = projects[0].id

    const pr = await localAdapter.createPullRequest({ projectId: pid, title: 'Add tests', head: 'feat/tests', base: 'main' })
    expect(pr.state).toBe('open')
    expect((await localAdapter.listPullRequests()).some((x) => x.id === pr.id)).toBe(true)

    const share = await localAdapter.createShare({ projectId: pid, path: 'README.md', expiresInHours: 24 })
    expect(share.isRevoked).toBe(false)
    await localAdapter.revokeShare(share.id)
    expect((await localAdapter.listShares()).find((x) => x.id === share.id)?.isRevoked).toBe(true)

    const act = await localAdapter.addActivity({ projectId: pid, text: 'Logged note', kind: 'note' })
    expect(act.text).toBe('Logged note')

    const updatedProfile = await localAdapter.saveProfile({ backgroundMotion: false })
    expect(updatedProfile.backgroundMotion).toBe(false)
  })

  it('supports connected GitHub/Lovable/Gmail accounts, credit refresh, active project, and daily discovery', async () => {
    const accounts = await localAdapter.listConnectedAccounts()
    expect(accounts.some((a) => a.provider === 'github')).toBe(true)
    expect(accounts.some((a) => a.provider === 'lovable')).toBe(true)
    expect(accounts.some((a) => a.provider === 'gmail')).toBe(true)

    const lovable = accounts.find((a) => a.provider === 'lovable')!
    const refreshed = await localAdapter.refreshAccountCredits(lovable.id)
    expect(refreshed?.creditsUsed).toBe(0)

    const added = await localAdapter.connectAccount({ provider: 'gmail', label: 'Personal', identifier: 'me@gmail.com' })
    expect(added.identifier).toBe('me@gmail.com')
    await localAdapter.disconnectAccount(added.id)
    expect((await localAdapter.listConnectedAccounts()).some((a) => a.id === added.id)).toBe(false)

    await localAdapter.setActiveProjectId('project-atlas')
    expect(await localAdapter.getActiveProjectId()).toBe('project-atlas')

    const discoveries = await localAdapter.listDailyDiscoveries()
    expect(discoveries.length).toBeGreaterThan(0)
    await localAdapter.markDiscoveryImported(discoveries[0].id)
    expect((await localAdapter.listDailyDiscoveries())[0].imported).toBe(true)
  })

  it('throws clear message on supabaseAdapter stub', async () => {
    await expect(supabaseAdapter.listProjects()).rejects.toThrow(/SUPABASE_LATER\.md/)
  })
})
