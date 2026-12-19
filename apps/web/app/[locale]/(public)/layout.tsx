import { Suspense } from 'react'
import { PublicHeader } from '@/components/shells/public-header'
import { SiteFooter } from '@/components/shells/site-footer'
import { CookieNotice } from '@/components/shells/cookie-notice'
import { PageTransition } from '@/components/kit/motion'

/** Public shell (Brief §2.1): header, page, footer. */
export default function PublicLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <>
      <Suspense fallback={<div className="mx-2.5 mt-2.5 h-[58px] sm:mx-6 sm:mt-3.5" />}>
        <PublicHeader />
      </Suspense>
      <main id="main" className="flex flex-1 flex-col">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
      <CookieNotice />
    </>
  )
}
