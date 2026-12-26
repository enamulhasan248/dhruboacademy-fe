import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RequireArea } from '@/components/auth/require-area'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'
import { StudioShell } from '@/components/shells/studio-shell'

export const metadata: Metadata = { robots: { index: false } }

/** Studio (T, CA; the Super Admin; Admins never, D-056). Everyone else gets the ordinary 404 (D-011). */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  const fallback = (
    <PageBody>
      <PageSkeleton />
    </PageBody>
  )
  return (
    // Its own colours for the whole area (globals.css), also while it loads.
    <div data-theme="studio" className="contents">
      <Suspense fallback={fallback}>
        <RequireArea area="studio" fallback={fallback}>
          <StudioShell>
            <Suspense fallback={fallback}>{children}</Suspense>
          </StudioShell>
        </RequireArea>
      </Suspense>
    </div>
  )
}
