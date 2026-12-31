import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { PageTransition } from '@/components/kit/motion'
import { PublicHeader } from '@/components/shells/public-header'
import { SiteFooter } from '@/components/shells/site-footer'
import { AuthSwitchLink } from '@/features/auth/auth-switch-link'
import { Sky } from '@/features/site/sky'
import { onStaffSite } from '@/lib/site'

/** Nobody signs up on the staff site (D-066). */
async function HeaderAction() {
  return (await onStaffSite()) ? null : <AuthSwitchLink />
}

/** Log in, sign up and the rest: one card in the open sky. */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <>
      <Suspense fallback={<div className="h-(--bar)" />}>
        <PublicHeader
          action={
            <Suspense>
              <HeaderAction />
            </Suspense>
          }
        />
      </Suspense>
      <Sky>
        <div className="page-head flex min-h-[620px] flex-1 items-center justify-center px-4 py-10">
          <main id="main" className="w-full max-w-[460px] glass p-6 sm:p-10">
            <PageTransition>
              <div className="flex flex-col gap-5">
                <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
              </div>
            </PageTransition>
          </main>
        </div>
      </Sky>
      <SiteFooter />
    </>
  )
}
