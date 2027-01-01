import { Suspense } from 'react'
import { PublicHeader } from '@/components/shells/public-header'
import { SiteFooter } from '@/components/shells/site-footer'
import { CookieNotice } from '@/components/shells/cookie-notice'
import { PageTransition } from '@/components/kit/motion'
import { Sky } from '@/features/site/sky'

/** Public shell (Brief §2.1): header, page, footer. */
export default function PublicLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <>
      <Suspense fallback={<div className="h-(--bar)" />}>
        <PublicHeader />
      </Suspense>
      {/* One sky for all public pages: it stays when the page changes, and turns a little further. */}
      <Sky>
        <main id="main" className="flex flex-1 flex-col">
          <PageTransition>{children}</PageTransition>
        </main>
      </Sky>
      <SiteFooter />
      <CookieNotice />
    </>
  )
}
