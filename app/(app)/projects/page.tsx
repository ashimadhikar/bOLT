import type { Metadata } from 'next'
import { ProjectList } from '@/components/projects/project-list'

export const metadata: Metadata = { title: 'Projects — ORBIT' }

export default function ProjectsPage() {
  return (
    <>
      <h1 className="sr-only">Projects</h1>
      <ProjectList />
    </>
  )
}
