'use client'

import { useTranslations } from 'next-intl'
import { Suspense } from 'react'
import { Link, usePathname } from '@/i18n/navigation'
import { RequireArea } from '@/components/auth/require-area'
import { PageSkeleton } from '@/components/ui/display'
import { VerifyBanner } from '@/components/shells/verify-banner'
import { PageTransition } from '@/components/kit/motion'

/** Prototype `E.sh.acct`: public header + My learning / Orders / Profile as a pill nav above the page. */
export function AccountShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const tabs = [
    { href: '/account', label: t('myLearning') },
    { href: '/account/orders', label: t('orders') },
    { href: '/account/profile', label: t('profile') },
  ]
  const active = tabs
    .filter((x) => pathname === x.href || pathname.startsWith(`${x.href}/`))
    .at(-1)?.href
  return (
    <RequireArea
      area="account"
      fallback={
        <div className="p-8">
          <PageSkeleton />
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-5 px-4 py-5 sm:px-8 sm:py-7">
        <nav
          aria-label={t('accountMenu')}
          className="inline-flex max-w-full gap-1 self-start overflow-x-auto rounded-full border border-glass-edge bg-white/65 p-1 backdrop-blur-xl print:hidden"
        >
          {tabs.map((x) => (
            <Link
              key={x.href}
              href={x.href}
              aria-current={x.href === active ? 'page' : undefined}
              className={`rounded-full px-[18px] py-2 text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${x.href === active ? 'bg-cta text-white' : 'text-body hover:bg-white/80'}`}
            >
              {x.label}
            </Link>
          ))}
        </nav>
        <div className="print:hidden">
          <VerifyBanner />
        </div>
        <PageTransition>
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
          </div>
        </PageTransition>
      </div>
    </RequireArea>
  )
}
