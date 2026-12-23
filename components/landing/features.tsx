'use client'

import { motion } from 'motion/react'
import { Code2, FolderGit2, ScrollText } from 'lucide-react'
import { GithubIcon } from '@/components/github-icon'
import { EcosystemShowcase } from '@/components/landing/ecosystem-showcase'

const features = [
  {
    icon: FolderGit2,
    title: 'One home for every repo',
    text: 'Search, favorite and archive your GitHub projects from a single calm list.',
  },
  {
    icon: Code2,
    title: 'Edit and share code',
    text: 'Open any file in a real editor, save drafts and share a snippet in one click.',
  },
  {
    icon: ScrollText,
    title: 'A quiet work log',
    text: 'A simple timeline of what changed, filtered by project and time period.',
  },
]

const ease = [0.22, 1, 0.36, 1] as const

export function Features() {
  return (
    <>
      <section id="features" className="scroll-mt-24 px-5 py-28">
        <div className="mx-auto flex max-w-5xl flex-col gap-12">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.7, ease }}
            className="max-w-xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Less dashboard. More of your work.
          </motion.h2>
          <div className="grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, text }, i) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.7, delay: i * 0.1, ease }}
                className="glass flex flex-col gap-4 rounded-2xl p-6"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <div className="flex flex-col gap-2">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 px-5 pb-28">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease }}
          className="glass mx-auto flex max-w-5xl flex-col items-start gap-6 rounded-2xl p-8 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex max-w-xl flex-col gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">Built around GitHub. Only GitHub.</h2>
            <p className="text-pretty leading-relaxed text-muted-foreground">
              ORBIT is a personal workspace for developers who want their projects organized, not managed. This preview
              runs on sample data stored in your browser — no live GitHub account is connected yet.
            </p>
          </div>
          <GithubIcon className="size-12 shrink-0 opacity-90" />
        </motion.div>
      </section>

      <EcosystemShowcase />

      <footer className="border-t border-white/6 px-5 py-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between text-sm text-muted-foreground">
          <span>ORBIT</span>
          <span>Demo preview</span>
        </div>
      </footer>
    </>
  )
}
