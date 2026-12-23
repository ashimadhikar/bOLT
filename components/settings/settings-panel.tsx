'use client'

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Database, Link2, Palette, RefreshCw, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { GithubIcon } from '@/components/github-icon'
import { Avatar } from '@/components/app/app-header'
import { ShareManager } from '@/components/settings/share-manager'
import { Modal, Segmented, Switch } from '@/components/ui-kit'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/

function Section({
  id,
  icon: Icon,
  title,
  children,
  index,
}: {
  id?: string
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
  index: number
}) {
  return (
    <motion.section
      id={id}
      aria-labelledby={`${title}-h`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.06 }}
      className="glass flex scroll-mt-24 flex-col gap-5 rounded-2xl p-5 sm:p-6"
    >
      <h2 id={`${title}-h`} className="flex items-center gap-2.5 font-semibold">
        <Icon className="size-4 text-cyan" />
        {title}
      </h2>
      {children}
    </motion.section>
  )
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-t border-white/5 pt-4 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs leading-relaxed text-muted-foreground">{text}</span>
      </div>
      {children}
    </div>
  )
}

export function SettingsPanel() {
  const { profile, setProfile, github, refreshGithubStatus, connectGithub, signOut, lastSyncedAt, syncAll, syncing, authStatus } = useStore()
  const [name, setName] = useState(profile.displayName)
  const [handle, setHandle] = useState(profile.handle)
  const [manage, setManage] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setName(profile.displayName)
    setHandle(profile.handle)
  }, [profile.displayName, profile.handle])

  const handleError = handle && !HANDLE.test(handle) ? 'Letters, numbers and single hyphens, up to 39 characters.' : null
  const profileDirty = name.trim() !== profile.displayName || handle !== profile.handle
  const canSaveProfile = profileDirty && name.trim().length >= 2 && !!handle && !handleError && !saving

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSaveProfile) return
    setSaving(true)
    try {
      await setProfile({ displayName: name.trim(), handle })
      toast.success('Profile updated')
    } catch {
      toast.error('Could not save your profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const startConnect = async () => {
    setConnecting(true)
    try {
      await connectGithub()
    } catch {
      toast.error('Could not start GitHub authorization.')
      setConnecting(false)
    }
  }

  const isDemo = authStatus === 'demo'

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">{isDemo ? 'Sample mode — changes are not saved.' : 'Your account and workspace preferences.'}</p>
      </div>

      <Section icon={UserRound} title="Profile" index={0}>
        <form className="flex flex-col gap-5" onSubmit={saveProfile}>
          <div className="flex items-center gap-4">
            <Avatar name={name || profile.handle || 'O'} className="size-14 text-base" />
            <div className="grid flex-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="display-name" className="text-sm font-medium">
                  Display name
                </label>
                <input id="display-name" className="field" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="handle" className="text-sm font-medium">
                  Handle
                </label>
                <input
                  id="handle"
                  className="field font-mono"
                  value={handle}
                  maxLength={39}
                  aria-invalid={!!handleError}
                  aria-describedby="handle-help"
                  onChange={(e) => setHandle(e.target.value.trim())}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span id="handle-help" className={cn('text-xs', handleError ? 'text-destructive' : 'text-muted-foreground')}>
              {handleError ?? 'Shown on your workspace and shared links.'}
            </span>
            <button type="submit" disabled={!canSaveProfile} className="btn-primary h-9 shrink-0 rounded-xl px-4 text-sm">
              <span className="relative">{saving ? 'Saving…' : 'Save profile'}</span>
            </button>
          </div>
        </form>
      </Section>

      <Section id="github" icon={GithubIcon} title="GitHub" index={1}>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/6 bg-white/2 p-4">
          <div className="flex items-center gap-4">
            <GithubIcon className="size-9" />
            <div className="flex flex-col gap-1">
              <span className="font-medium">GitHub</span>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className={cn('size-2 rounded-full', github.connected ? 'bg-success' : 'bg-muted-foreground')} />
                {github.connected ? `Connected as @${github.login}` : github.status === 'revoked' ? 'Access revoked — reconnect' : 'Not connected'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void refreshGithubStatus()
              setManage(true)
            }}
            className="btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm"
          >
            Manage <ArrowRight className="size-4" />
          </button>
        </div>
        {isDemo && <p className="text-xs text-muted-foreground">Sample mode: sign in with GitHub to connect a real account.</p>}
      </Section>

      <Section icon={Palette} title="Appearance" index={2}>
        <Row title="Accent" text="Primary color for buttons and highlights.">
          <Segmented
            size="sm"
            label="Accent color"
            value={profile.accent}
            onChange={(accent) => void setProfile({ accent })}
            options={[
              { value: 'teal', label: 'Teal' },
              { value: 'blue', label: 'Blue' },
            ]}
          />
        </Row>
        <Row title="Background motion" text="Slowly moving light behind the interface.">
          <Switch label="Background motion" checked={profile.backgroundMotion} onChange={(v) => void setProfile({ backgroundMotion: v })} />
        </Row>
        <Row title="Interface animation" text="Transitions for pages, cards and dialogs.">
          <Switch label="Interface animation" checked={profile.interfaceMotion} onChange={(v) => void setProfile({ interfaceMotion: v })} />
        </Row>
        <Row title="Reduce motion" text="Turns off all non-essential movement.">
          <Switch label="Reduce motion" checked={profile.reducedMotion} onChange={(v) => void setProfile({ reducedMotion: v })} />
        </Row>
        <Row title="Light intensity" text={`${Math.round(profile.intensity * 100)}%`}>
          <input
            type="range"
            min={0.2}
            max={1.2}
            step={0.05}
            aria-label="Light intensity"
            value={profile.intensity}
            onChange={(e) => void setProfile({ intensity: Number(e.target.value) })}
            className="w-36 accent-[var(--primary)]"
          />
        </Row>
      </Section>

      <Section icon={RefreshCw} title="Sync" index={3}>
        <Row title="Last sync" text={lastSyncedAt ? `Last synced ${relativeTime(lastSyncedAt)}.` : 'Not synced yet.'}>
          <button
            type="button"
            onClick={() => {
              void syncAll().then(() => toast.success('Workspace synced')).catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Sync failed'))
            }}
            disabled={syncing}
            className="btn-ghost inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm"
          >
            <RefreshCw className={cn('size-4', syncing && 'animate-spin')} /> Refresh now
          </button>
        </Row>
      </Section>

      <Section icon={Database} title="Account" index={4}>
        <Row title="Sign out" text="Ends your session on this device. Your data stays safely in the database.">
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-9 shrink-0 rounded-xl border border-destructive/30 px-4 text-sm text-destructive transition-colors hover:bg-destructive/10"
          >
            Sign out
          </button>
        </Row>
      </Section>

      <Section id="shares" icon={Link2} title="Share links" index={4}>
        <ShareManager />
      </Section>

      <Modal
        open={manage}
        onClose={() => setManage(false)}
        title="GitHub connection"
        description={github.connected ? `Connected as @${github.login}. Repository access uses this authorization.` : 'Authorize ORBIT to read and edit your GitHub repositories.'}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/6 bg-white/2 p-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{github.connected ? 'Connected' : 'Not connected'}</span>
              <span className="text-xs text-muted-foreground">Read/write access to the repositories you select during authorization.</span>
            </div>
            <span className={cn('size-2.5 shrink-0 rounded-full', github.connected ? 'bg-success' : 'bg-muted-foreground')} />
          </div>
          <div className="flex justify-end gap-2">
            {github.connected ? (
              <button
                type="button"
                onClick={async () => {
                  await signOut()
                  setManage(false)
                }}
                className="btn-ghost h-9 rounded-xl px-4 text-sm"
              >
                Disconnect
              </button>
            ) : (
              <button type="button" onClick={startConnect} disabled={connecting} className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm">
                {connecting ? 'Opening GitHub…' : 'Connect GitHub'}
              </button>
            )}
            <button type="button" onClick={() => setManage(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
