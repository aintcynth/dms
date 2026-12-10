import type { Metadata } from 'next'
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google'
import './globals.css'

const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-sans' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['600'], variable: '--font-mono' })

export const metadata: Metadata = { title: 'Documents Tracking System', description: 'TESDA Cagayan Provincial Office, Region II' }

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className={`${sans.variable} ${mono.variable}`}>{children}</body></html>
}
