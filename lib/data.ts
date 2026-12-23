import type { Project } from '@/lib/types'

export type { Project }
export type { ActivityKind } from '@/lib/types'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

export function seedProjects(handle: string): Project[] {
  const p = (
    id: string,
    name: string,
    description: string,
    msAgo: number,
    extra: Partial<Project> = {},
  ): Project => ({
    id,
    name,
    description,
    repo: `${handle}/${id}`,
    status: 'Active',
    favorite: false,
    archived: false,
    updatedAt: ago(msAgo),
    source: 'sample',
    defaultBranch: 'main',
    language: 'TypeScript',
    lastSyncedAt: ago(msAgo),
    isDemo: true,
    githubUrl: `https://github.com/${handle}/${id}`,
    ...extra,
  })
  return [
    p('project-atlas', 'Project Atlas', 'Modern developer portfolio.', 2 * HOUR, { favorite: true }),
    p('ai-assistant', 'AI Assistant', 'Conversational helper for code reviews.', 4 * HOUR),
    p('portfolio-website', 'Portfolio Website', 'Personal site with case studies.', DAY),
    p('design-tokens', 'Design Tokens', 'Shared tokens and component primitives.', 3 * DAY, { status: 'Paused' }),
    p('cli-toolkit', 'CLI Toolkit', 'Command line utilities for deploys.', 7 * DAY),
    p('docs-engine', 'Docs Engine', 'Markdown documentation generator.', 14 * DAY, { status: 'Paused' }),
    p('legacy-api', 'Legacy API', 'Retired REST service kept for reference.', 90 * DAY, { archived: true, status: 'Paused' }),
  ]
}

export interface DemoActivity {
  id: string
  projectId: string
  text: string
  kind: 'commit' | 'merge' | 'fix' | 'release' | 'save' | 'create' | 'archive'
  at: string
  demo: boolean
}

export function seedActivities(): DemoActivity[] {
  const a = (id: string, projectId: string, text: string, kind: DemoActivity['kind'], msAgo: number): DemoActivity => ({
    id,
    projectId,
    text,
    kind,
    at: ago(msAgo),
    demo: true,
  })
  return [
    a('a1', 'project-atlas', 'Updated authentication flow', 'commit', 2 * HOUR),
    a('a2', 'ai-assistant', 'Added streaming responses to the review panel', 'release', 4 * HOUR),
    a('a3', 'portfolio-website', 'Fixed layout shift on the case study page', 'fix', DAY),
    a('a4', 'project-atlas', 'Merged pull request #42 — navigation refactor', 'merge', 3 * DAY),
    a('a5', 'design-tokens', 'Resolved contrast issue in the muted palette', 'fix', 5 * DAY),
    a('a6', 'cli-toolkit', 'Published CLI Toolkit v1.4', 'release', 9 * DAY),
    a('a7', 'docs-engine', 'Refactored the Markdown parser', 'commit', 16 * DAY),
    a('a8', 'project-atlas', 'Improved project search ranking', 'commit', 24 * DAY),
    a('a9', 'legacy-api', 'Archived Legacy API', 'archive', 45 * DAY),
  ]
}

export function createProjectFiles(project: Pick<Project, 'name' | 'id' | 'description'>): Record<string, string> {
  return {
    'src/components/Navbar.tsx': `export default function Navbar() {
  return (
    <nav className="navbar">
      <div className="container">
        <h1 className="logo">ORBIT</h1>
      </div>
    </nav>
  )
}
`,
    'src/components/Hero.tsx': `interface HeroProps {
  title: string
  subtitle: string
}

export default function Hero({ title, subtitle }: HeroProps) {
  return (
    <section className="hero">
      <h2>{title}</h2>
      <p>{subtitle}</p>
    </section>
  )
}
`,
    'src/pages/index.tsx': `import Navbar from '../components/Navbar'
import Hero from '../components/Hero'

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero title="${project.name}" subtitle="${project.description.replace(/"/g, "'")}" />
    </main>
  )
}
`,
    'src/styles/globals.css': `:root {
  --background: #080b10;
  --accent: #19dde4;
}

body {
  margin: 0;
  background: var(--background);
  color: #f5f8fc;
  font-family: system-ui, sans-serif;
}
`,
    'package.json': `{
  "name": "${project.id}",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build"
  },
  "dependencies": {
    "next": "^16.0.0",
    "react": "^19.0.0"
  }
}
`,
    'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "strict": true,
    "jsx": "preserve",
    "moduleResolution": "bundler"
  }
}
`,
  }
}

export function seedHistory(files: Record<string, string>) {
  return [
    { id: 'seed-2', at: ago(2 * HOUR), label: 'Refined hero copy', files },
    { id: 'seed-1', at: ago(2 * DAY), label: 'Initial import', files },
  ]
}

export function languageFor(path: string) {
  if (path.endsWith('.tsx') || path.endsWith('.ts')) return 'typescript'
  if (path.endsWith('.jsx') || path.endsWith('.js')) return 'javascript'
  if (path.endsWith('.css')) return 'css'
  if (path.endsWith('.json')) return 'json'
  if (path.endsWith('.md')) return 'markdown'
  if (path.endsWith('.html')) return 'html'
  return 'plaintext'
}

export interface TreeNode {
  name: string
  path: string
  children?: TreeNode[]
}

export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode[] = []
  for (const full of [...paths].sort()) {
    const parts = full.split('/')
    let level = root
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join('/')
      const isFile = i === parts.length - 1
      let node = level.find((n) => n.name === part)
      if (!node) {
        node = isFile ? { name: part, path } : { name: part, path, children: [] }
        level.push(node)
      }
      if (!isFile) level = node.children!
    })
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (!!b.children === !!a.children ? a.name.localeCompare(b.name) : b.children ? 1 : -1))
    nodes.forEach((n) => n.children && sort(n.children))
  }
  sort(root)
  return root
}
