import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'

/** Player shell pages (W1-05, W1-23): the learn shell is drawn by each page once its course is known. */
export default function LearningLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      {children}
    </Suspense>
  )
}
