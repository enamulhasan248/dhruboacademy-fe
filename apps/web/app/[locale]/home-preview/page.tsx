import type { Metadata } from 'next'
import { HomePreviewFrame } from '@/features/site/home-preview'

export const metadata: Metadata = { robots: { index: false, follow: false } }

/**
 * W3-36: the home page builder's preview, loaded in an iframe at the real phone or desktop width so the page
 * lays out exactly as visitors see it. It fetches nothing: it draws only what the builder sends it.
 */
export default function HomePreview() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <HomePreviewFrame />
    </main>
  )
}
