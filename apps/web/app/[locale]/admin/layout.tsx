import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RequireArea } from '@/components/auth/require-area'
import { PageSkeleton } from '@/components/ui/display'
import { PageBody } from '@/components/kit/sections'
import { AdminShell } from '@/components/shells/admin-shell'

export const metadata: Metadata = { robots: { index: false } }

/** Admin console (PLATFORM_ADMIN only). Everyone else gets the ordinary 404 (D-011). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const fallback = (
    <PageBody>
      <PageSkeleton />
    </PageBody>
  )
  return (
    // Its own colours for the whole area (globals.css), also while it loads.
    <div data-theme="admin" className="contents">
      <Suspense fallback={fallback}>
        <RequireArea area="admin" fallback={fallback}>
          <AdminShell>
            <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
          </AdminShell>
        </RequireArea>
      </Suspense>
    </div>
  )
}
