'use client'

import { useState } from 'react'
import { ChevronRight, FileCode2, FileJson, FileText, Folder, FolderOpen } from 'lucide-react'
import type { TreeNode } from '@/lib/data'
import { cn } from '@/lib/utils'

function fileIcon(name: string) {
  if (name.endsWith('.json')) return FileJson
  if (/\.(tsx?|jsx?|css)$/.test(name)) return FileCode2
  return FileText
}

export function FileTree({
  nodes,
  active,
  dirty,
  onOpen,
  depth = 0,
}: {
  nodes: TreeNode[]
  active: string | null
  dirty: Set<string>
  onOpen: (path: string) => void
  depth?: number
}) {
  return (
    <ul role={depth === 0 ? 'tree' : 'group'} aria-label={depth === 0 ? 'Files' : undefined} className="flex flex-col">
      {nodes.map((n) => (n.children ? <Dir key={n.path} node={n} active={active} dirty={dirty} onOpen={onOpen} depth={depth} /> : <File key={n.path} node={n} active={active} dirty={dirty} onOpen={onOpen} depth={depth} />))}
    </ul>
  )
}

type Props = { node: TreeNode; active: string | null; dirty: Set<string>; onOpen: (p: string) => void; depth: number }

function Dir({ node, active, dirty, onOpen, depth }: Props) {
  const [open, setOpen] = useState(true)
  const Icon = open ? FolderOpen : Folder
  return (
    <li role="treeitem" aria-expanded={open}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ paddingLeft: depth * 12 + 8 }}
        className="flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-[13px] text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
      >
        <ChevronRight className={cn('size-3.5 shrink-0 transition-transform duration-200', open && 'rotate-90')} />
        <Icon className="size-3.5 shrink-0 text-cyan/80" />
        {node.name}
      </button>
      {open && node.children && <FileTree nodes={node.children} active={active} dirty={dirty} onOpen={onOpen} depth={depth + 1} />}
    </li>
  )
}

function File({ node, active, dirty, onOpen, depth }: Props) {
  const Icon = fileIcon(node.name)
  const selected = active === node.path
  return (
    <li role="treeitem" aria-selected={selected}>
      <button
        type="button"
        onClick={() => onOpen(node.path)}
        style={{ paddingLeft: depth * 12 + 26 }}
        className={cn(
          'flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-[13px] transition-colors',
          selected ? 'bg-accent text-accent-foreground' : 'text-foreground/80 hover:bg-white/5 hover:text-foreground',
        )}
      >
        <Icon className="size-3.5 shrink-0 opacity-70" />
        <span className="truncate">{node.name}</span>
        {dirty.has(node.path) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-warning" aria-label="Unsaved changes" />}
      </button>
    </li>
  )
}
