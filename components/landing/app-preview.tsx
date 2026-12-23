import { FolderGit2, ScrollText, Search, Settings } from 'lucide-react'
import { GithubIcon } from '@/components/github-icon'
import { OrbitMark } from '@/components/orbit-logo'

const rows = [
  { name: 'Project Atlas', time: '2 hours ago', status: 'Active' },
  { name: 'AI Assistant', time: '4 hours ago', status: 'Active' },
  { name: 'Design Tokens', time: '3 days ago', status: 'Paused' },
]

/** A decorative, non-interactive rendering of the workspace for the hero. */
export function AppPreview() {
  return (
    <div aria-hidden="true" className="relative [perspective:1600px]">
      <div className="glass orbit-border-light overflow-hidden rounded-t-2xl border-b-0 [transform:rotateX(14deg)] [transform-origin:50%_100%] [mask-image:linear-gradient(180deg,#000_55%,transparent_100%)]">
        <div className="flex">
          <div className="hidden w-48 flex-col gap-5 border-r border-white/6 p-4 sm:flex">
            <div className="flex items-center gap-2">
              <OrbitMark size={20} />
              <span className="text-xs font-semibold tracking-[0.18em]">ORBIT</span>
            </div>
            <div className="flex flex-col gap-1 text-xs">
              <span className="flex items-center gap-2 rounded-lg bg-accent px-2.5 py-2 text-accent-foreground">
                <FolderGit2 className="size-3.5" /> Projects
              </span>
              <span className="flex items-center gap-2 px-2.5 py-2 text-muted-foreground">
                <ScrollText className="size-3.5" /> Work Log
              </span>
              <span className="flex items-center gap-2 px-2.5 py-2 text-muted-foreground">
                <Settings className="size-3.5" /> Settings
              </span>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
            <div className="flex items-center gap-2 rounded-lg border border-white/6 bg-deep/50 px-3 py-2 text-xs text-muted-foreground sm:w-72">
              <Search className="size-3.5" /> Search projects...
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {rows.map((r) => (
                <div key={r.name} className="flex flex-col gap-3 rounded-xl border border-white/7 bg-surface/60 p-4">
                  <div className="flex items-center justify-between">
                    <GithubIcon className="size-5" />
                    <span
                      className={
                        r.status === 'Active'
                          ? 'rounded-full bg-success/10 px-2 py-0.5 text-[10px] text-success'
                          : 'rounded-full bg-warning/10 px-2 py-0.5 text-[10px] text-warning'
                      }
                    >
                      {r.status}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{r.name}</span>
                    <span className="text-[11px] text-muted-foreground">Updated {r.time}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-white/7 bg-deep/60 p-4 font-mono text-[11px] leading-relaxed">
              <span>
                <span className="text-[#c792ea]">export default function</span>{' '}
                <span className="text-cyan">Navbar</span>() {'{'}
              </span>
              <span className="pl-4 text-muted-foreground">{'return <nav className="navbar">ORBIT</nav>'}</span>
              <span>{'}'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
