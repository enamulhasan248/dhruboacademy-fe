import { Suspense } from 'react'
import { RequireArea } from '@/components/auth/require-area'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'

/** Checkout needs a signed-in student; visitors go to login and come back (W1-04 → W1-11 → W1-18). */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const fallback = (
    <PageBody>
      <PageSkeleton />
    </PageBody>
  )
  return (
    <Suspense fallback={fallback}>
      <RequireArea area="student" fallback={fallback}>
        {children}
      </RequireArea>
    </Suspense>
  )
}
