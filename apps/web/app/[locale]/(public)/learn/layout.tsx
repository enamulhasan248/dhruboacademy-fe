import { Suspense } from 'react'
import { RequireArea } from '@/components/auth/require-area'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'

export default function LearnHomeLayout({ children }: { children: React.ReactNode }) {
  const fallback = (
    <PageBody>
      <PageSkeleton />
    </PageBody>
  )
  return (
    <Suspense fallback={fallback}>
      <RequireArea area="account" fallback={fallback}>
        {children}
      </RequireArea>
    </Suspense>
  )
}
