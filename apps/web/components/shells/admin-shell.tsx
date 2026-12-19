'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { overview } from '@/lib/api/endpoints/admin'
import { can, canOpen } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { Avatar } from '@/components/ui/display'
import { inputClass } from '@/components/ui/form'
import { Icon, type IconName } from '@/components/ui/icon'
import { ThemeToggle } from '@/components/kit/theme-toggle'
import { LogoMark } from '@/components/kit/course-bits'
import { PageTransition } from '@/components/kit/motion'

type Item = [href: string, key: string, icon: IconName]
const GROUPS: [string, Item[]][] = [
  ['overview', [['/admin', 'dashboard', 'home']]],
  [
    'people',
    [
      ['/admin/users', 'users', 'users'],
      ['/admin/teachers/new', 'createTeacher', 'plus'],
    ],
  ],
  [
    'courses',
    [
      ['/admin/courses', 'courses', 'book'],
      ['/admin/deleted', 'deleted', 'trash'],
      ['/admin/enrollments', 'enrollments', 'check'],
    ],
  ],
  [
    'money',
    [
      ['/admin/orders', 'orders', 'coin'],
      ['/admin/payments', 'payments', 'alert'],
      ['/admin/refunds', 'refunds', 'back'],
      ['/admin/coupons', 'coupons', 'star'],
      ['/admin/revenue-shares', 'shares', 'chart'],
      ['/admin/payouts', 'payouts', 'coin'],
      ['/admin/ledger', 'ledger', 'file'],
    ],
  ],
  [
    'analytics',
    [
      ['/admin/analytics', 'analyticsOverview', 'chart'],
      ['/admin/analytics/acquisition', 'acquisition', 'globe'],
      ['/admin/analytics/courses', 'coursePerformance', 'book'],
      ['/admin/analytics/sales', 'sales', 'coin'],
      ['/admin/analytics/engagement', 'engagement', 'users'],
    ],
  ],
  [
    'content',
    [
      ['/admin/site-pages', 'sitePages', 'layers'],
      ['/admin/site-pages/home', 'carousel', 'img'],
      ['/admin/site-pages/homepage', 'homePage', 'grid'],
    ],
  ],
  [
    'system',
    [
      ['/admin/settings', 'settings', 'cog'],
      ['/admin/audit', 'audit', 'file'],
      ['/admin/jobs', 'jobs', 'clock'],
      ['/admin/monitoring', 'monitoring', 'shield'],
      ['/admin/account', 'account', 'user'],
    ],
  ],
  // W3-32…35: Super Admin only (canOpen hides it from everyone else).
  [
    'access',
    [
      ['/admin/permissions', 'permissions', 'shield'],
      ['/admin/permissions/templates', 'templates', 'layers'],
      ['/admin/admins', 'admins', 'users'],
    ],
  ],
]
const ALL = GROUPS.flatMap(([, items]) => items.map(([href]) => href))

/** Prototype `E.sh.admin`: grouped glass side nav (menu on phones), global search, alerts, avatar. */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin.nav')
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const alerts = useQuery({
    queryKey: ['admin', 'overview', 'alerts'],
    queryFn: () => overview({}),
    staleTime: 60_000,
    enabled: can(user, 'admin.dashboard.view') || can(user, 'admin.analytics.view'),
  })
  // Menu permissions: menus the person can't open are not drawn (W3-32; the page itself answers 404).
  const groups = GROUPS.map(
    ([g, items]) => [g, items.filter(([href]) => canOpen(user, href))] as const,
  ).filter(([, items]) => items.length)
  const count = alerts.data
    ? alerts.data.needsAttention.paymentsToReview + alerts.data.needsAttention.stuckPayments
    : 0
  const active = ALL.filter((h) => pathname === h || pathname.startsWith(`${h}/`)).sort(
    (a, b) => b.length - a.length,
  )[0]
  const nav = (
    <div className="flex flex-col gap-0.5 pb-2">
      {groups.map(([group, items]) => (
        <div key={group}>
          <div className="px-3.5 pt-3.5 pb-1 text-[11px] font-semibold tracking-[.08em] text-muted uppercase">
            {t(`group.${group as 'overview'}`)}
          </div>
          {items.map(([href, key, icon]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={href === active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm ${href === active ? 'bg-cta font-semibold text-white' : 'font-medium text-body hover:bg-hover'}`}
            >
              <Icon name={icon} size={16} />
              {t(key as 'dashboard')}
            </Link>
          ))}
        </div>
      ))}
    </div>
  )
  return (
    <div className="flex min-h-dvh flex-col sm:flex-row">
      <nav
        aria-label={t('label')}
        className="m-2.5 shrink-0 glass p-1.5 sm:sticky sm:top-4 sm:my-4 sm:mr-0 sm:ml-4 sm:h-[calc(100dvh-32px)] sm:w-[236px] sm:overflow-y-auto sm:px-2.5 sm:py-4"
      >
        <div className="hidden items-center gap-2 px-1.5 pb-1.5 sm:flex">
          <LogoMark size={26} />
          <span className="font-[family-name:var(--font-heading)] text-base font-bold tracking-tight">
            {t('console')}
          </span>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-2.5 px-3 py-2.5 text-sm font-semibold sm:hidden"
        >
          <Icon name={open ? 'x' : 'menu'} size={20} />
          {t('menu')}
        </button>
        <div className={`${open ? 'block animate-fade-in' : 'hidden'} sm:block`}>{nav}</div>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="mx-2.5 flex items-center gap-3.5 glass px-3.5 py-2 sm:mx-4 sm:mt-4">
          <form
            role="search"
            className="relative max-w-[460px] flex-1"
            onSubmit={(e) => {
              e.preventDefault()
              const q = new FormData(e.currentTarget).get('q')?.toString().trim()
              if (q)
                router.push({
                  pathname: /^ord-/i.test(q) ? '/admin/orders' : '/admin/users',
                  query: { q },
                })
            }}
          >
            <label htmlFor="admin-q" className="sr-only">
              {t('search')}
            </label>
            <input
              id="admin-q"
              name="q"
              type="search"
              placeholder={t('searchPlaceholder')}
              className={`${inputClass()} rounded-full! py-2 pl-9`}
            />
            <Icon name="search" size={15} className="absolute top-[11px] left-[13px] text-muted" />
          </form>
          <div className="flex-1" />
          <Link
            href="/admin/payments"
            hidden={!can(user, 'admin.payments.view')}
            className="relative p-1 text-body"
            aria-label={t('alerts', { n: count })}
          >
            <Icon name="bell" size={21} />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-1.5 rounded-full bg-cta px-[5px] py-px text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
          <ThemeToggle />
          {user && (
            <Link href="/admin/account" aria-label={t('account')}>
              <Avatar name={user.fullName} url={user.avatarUrl} size={32} />
            </Link>
          )}
        </header>
        <main
          id="main"
          className="mx-auto flex w-full min-w-0 flex-1 flex-col gap-5 px-4 py-5 sm:px-8 sm:py-7"
        >
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  )
}
