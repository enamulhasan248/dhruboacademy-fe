import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { AccountShell } from '@/components/shells/account-shell'

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <PageSkeleton />
        </div>
      }
    >
      <AccountShell>{children}</AccountShell>
    </Suspense>
  )
}
