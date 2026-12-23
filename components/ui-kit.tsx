'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const ease = [0.22, 1, 0.36, 1] as const

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  useEscape(open, onClose)
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => {
      const el = panelRef.current?.querySelector<HTMLElement>('[data-autofocus], input, textarea, select, button:not([data-close])')
      el?.focus()
    }, 60)
    return () => {
      window.clearTimeout(t)
      prev?.focus?.()
    }
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
          <motion.button
            type="button"
            aria-label="Close dialog"
            tabIndex={-1}
            className="absolute inset-0 bg-deep/70 backdrop-blur-md"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={cn('glass-strong relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-2xl', className)}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.32, ease }}
          >
            <div className="flex items-start justify-between gap-4 p-5 pb-0">
              <div className="flex flex-col gap-1">
                <h2 id={titleId} className="text-base font-semibold">
                  {title}
                </h2>
                {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
              </div>
              <button type="button" data-close onClick={onClose} aria-label="Close" className="icon-btn size-8 shrink-0">
                <X className="size-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEscape(open, onClose)
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <motion.button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-deep/70 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="glass-strong absolute inset-y-2 left-2 flex w-72 flex-col rounded-2xl p-3"
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ duration: 0.35, ease }}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export interface MenuItem {
  label: string
  icon?: React.ComponentType<{ className?: string }>
  onSelect: () => void
  destructive?: boolean
}

export function Menu({
  label,
  trigger,
  items,
  triggerClassName,
  align = 'right',
}: {
  label: string
  trigger: React.ReactNode
  items: MenuItem[]
  triggerClassName?: string
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        className={cn('icon-btn size-8', triggerClassName)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.16, ease }}
            className={cn(
              'glass-strong absolute top-10 z-30 flex w-48 flex-col rounded-xl p-1',
              align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            )}
          >
            {items.map(({ label: itemLabel, icon: Icon, onSelect, destructive }) => (
              <button
                key={itemLabel}
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setOpen(false)
                  onSelect()
                }}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/7',
                  destructive ? 'text-destructive hover:bg-destructive/10' : 'text-foreground/90',
                )}
              >
                {Icon && <Icon className="size-4 opacity-80" />}
                {itemLabel}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function StatusBadge({ status, archived }: { status: string; archived?: boolean }) {
  const label = archived ? 'Archived' : status
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        label === 'Active' && 'border-success/25 bg-success/10 text-success',
        label === 'Paused' && 'border-warning/25 bg-warning/10 text-warning',
        label === 'Archived' && 'border-white/10 bg-white/5 text-muted-foreground',
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          label === 'Active' && 'bg-success',
          label === 'Paused' && 'bg-warning',
          label === 'Archived' && 'bg-muted-foreground',
        )}
      />
      {label}
    </span>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-300 disabled:opacity-40',
        checked ? 'border-transparent bg-primary' : 'border-white/10 bg-white/8',
      )}
    >
      <span
        className={cn(
          'inline-block size-4.5 rounded-full shadow-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          checked ? 'translate-x-5.5 bg-primary-foreground' : 'translate-x-0.5 bg-foreground/80',
        )}
      />
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: React.ComponentType<{ className?: string }> }[]
  label: string
  size?: 'sm' | 'md'
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-white/8 bg-deep/50 p-1">
      {options.map(({ value: v, label: l, icon: Icon }) => {
        const active = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={Icon && !l ? v : undefined}
            onClick={() => onChange(v)}
            className={cn(
              'relative flex items-center gap-1.5 rounded-lg font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg bg-white/9 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                transition={{ duration: 0.3, ease }}
              />
            )}
            {Icon && <Icon className="relative size-4" />}
            {l && <span className="relative">{l}</span>}
          </button>
        )
      })}
    </div>
  )
}

type ActionState = 'idle' | 'loading' | 'success'

export function ActionButton({
  onAction,
  children,
  successLabel = 'Done',
  className,
  variant = 'primary',
  disabled,
  icon: Icon,
  type = 'button',
}: {
  onAction?: () => void | Promise<unknown>
  children: React.ReactNode
  successLabel?: string
  className?: string
  variant?: 'primary' | 'ghost'
  disabled?: boolean
  icon?: React.ComponentType<{ className?: string }>
  type?: 'button' | 'submit'
}) {
  const [state, setState] = useState<ActionState>('idle')

  const run = async () => {
    if (!onAction || state !== 'idle') return
    setState('loading')
    await Promise.all([onAction(), new Promise((r) => setTimeout(r, 450))])
    setState('success')
    window.setTimeout(() => setState('idle'), 1400)
  }

  return (
    <button
      type={type}
      onClick={type === 'button' ? run : undefined}
      disabled={disabled || state === 'loading'}
      aria-live="polite"
      className={cn(
        variant === 'primary' ? 'btn-primary' : 'btn-ghost',
        'inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-sm',
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state}
          className="relative flex items-center gap-2"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
        >
          {state === 'loading' ? (
            <Loader2 className="size-4 animate-spin" />
          ) : state === 'success' ? (
            <Check className="size-4" />
          ) : (
            Icon && <Icon className="size-4" />
          )}
          {state === 'success' ? successLabel : children}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-white/8 bg-white/4 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground',
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-warning/80" />
      {children}
    </span>
  )
}

/** Tracks the cursor so `.lit-card` can light its border from the pointer position. */
export function useSpotlight() {
  return (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
}
