import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'StyleAI AR Try-On MVP',
  description: 'Next.js + TS + Tailwind + AR try-on + OpenAI stylist',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
