import type { Metadata, Viewport } from 'next'
import { Manrope, Plus_Jakarta_Sans, Geist_Mono } from 'next/font/google'
import { Providers } from '@/components/providers'
import './globals.css'

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-display' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'ORBIT — Every project. One place.',
  description: 'Your development workspace, beautifully organized. Keep every GitHub project, its code and its history in one calm place.',
}

export const viewport: Viewport = {
  themeColor: '#05080D',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${manrope.variable} ${jakarta.variable} ${geistMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
