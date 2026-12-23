import Link from 'next/link'
import { cn } from '@/lib/utils'

export function OrbitMark({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="orbit-mark-grad" x1="5" y1="27" x2="27" y2="5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#00AFAF" />
          <stop offset="1" stopColor="#19DDE4" />
        </linearGradient>
      </defs>
      <path
        d="M27 16a11 11 0 1 1-4.2-8.65"
        stroke="url(#orbit-mark-grad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="25.6" cy="9.4" r="2.4" fill="#19DDE4" />
    </svg>
  )
}

export function OrbitLogo({ className, href = '/', size = 26 }: { className?: string; href?: string; size?: number }) {
  return (
    <Link
      href={href}
      aria-label="ORBIT home"
      className={cn('group inline-flex items-center gap-2.5 rounded-md', className)}
    >
      <OrbitMark size={size} className="transition-transform duration-500 ease-out group-hover:rotate-[24deg]" />
      <span className="text-[15px] font-semibold tracking-[0.18em]">ORBIT</span>
    </Link>
  )
}
