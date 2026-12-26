import { Suspense } from 'react'
import { homePage, sitePage } from '@/lib/api/public'
import { footerOf } from '@/features/site/home-page'
import { Footer } from './public-header'

/**
 * The footer as published in the home page builder (W3-36), the same on every public page. The built-in one
 * stands in while it loads (only when the build could not reach the API; otherwise it is in the static shell).
 */
export function SiteFooter() {
  return (
    <Suspense fallback={<Footer />}>
      <LiveFooter />
    </Suspense>
  )
}

async function LiveFooter() {
  const [home, contact] = await Promise.all([homePage(), sitePage('contact')])
  return <Footer content={footerOf(home?.content)} email={contact?.email} />
}
