import type { Metadata } from 'next'
import { Suspense } from 'react'
import { WorkLog } from '@/components/work-log/work-log'

export const metadata: Metadata = { title: 'Work Log — ORBIT' }

export default function WorkLogPage() {
  return (
    <Suspense>
      <WorkLog />
    </Suspense>
  )
}
