'use client'

import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { myStudioCourses } from '@/lib/api/endpoints/studio'
import { canOpen } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { Avatar, Tag } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'
import { LogoMark } from '@/components/kit/course-bits'
import { PageTransition } from '@/components/kit/motion'
import { inputClass } from '@/components/ui/form'

const NAV: [string, 'dashboard' | 'courses' | 'earnings' | 'guide' | 'account', IconName][] = [
  ['/studio', 'dashboard', 'home'],
  ['/studio/courses', 'courses', 'book'],
  ['/studio/earnings', 'earnings', 'coin'],
  ['/studio/help/uploads', 'guide', 'file'],
  ['/studio/account', 'account', 'user'],
]

/** Teacher studio: floating side nav (top strip on phones), course switcher, role. Chalkboard green and amber. */
export function StudioShell({ children }: { children: ReactNode }) {
  const t = useTranslations('studio.nav')
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useSession()
  const { id } = useParams<{ id?: string }>()
  const courses = useQuery({ queryKey: ['studio', 'courses'], queryFn: myStudioCourses })
  const active = NAV.filter(([href]) => pathname === href || pathname.startsWith(`${href}/`)).at(
    -1,
  )?.[0]
  const current = courses.data?.find((c) => c.id === id)
  // T-01: a temporary password must be replaced first (UX rule; the API does not block these calls).
  useEffect(() => {
    if (user?.mustChangePassword) router.replace('/first-login')
  }, [user, router])
  const role = current?.myRole ?? (user?.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'TEACHER')
  const item = (on: boolean) =>
    `relative isolate flex items-center gap-3 rounded-[12px] px-3 py-3 text-base whitespace-nowrap sm:justify-center lg:justify-start lg:px-4 ${on ? 'font-semibold text-white' : 'font-medium text-body hover:bg-hover hover:text-ink'}`
  return (
    <div className="flex min-h-dvh flex-col sm:flex-row">
      <nav
        aria-label={t('label')}
        className="m-2.5 flex shrink-0 gap-1 overflow-x-auto glass p-1.5 sm:sticky sm:top-4 sm:my-4 sm:mr-0 sm:ml-4 sm:h-[calc(100dvh-32px)] sm:w-[76px] sm:flex-col sm:p-3 lg:w-[240px]"
      >
        <Link
          href="/studio"
          className="mb-4 hidden items-center gap-3 rounded-[12px] bg-chip p-3 sm:flex sm:justify-center lg:justify-start"
        >
          <LogoMark size={28} />
          <span className="hidden text-[19px] font-bold tracking-tight text-accent lg:inline">
            {t('studio')}
          </span>
        </Link>
        {NAV.filter(([href]) => canOpen(user, href)).map(([href, key, icon]) => (
          <Link
            key={href}
            href={href}
            title={t(key)}
            aria-current={href === active ? 'page' : undefined}
            className={item(href === active)}
          >
            {/* One marker for the whole menu: it slides to the page you open. */}
            {href === active && (
              <motion.span
                layoutId="studio-nav"
                transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                className="absolute inset-0 -z-10 rounded-[12px] bg-cta"
              />
            )}
            <Icon name={icon} />
            <span className="sm:hidden lg:inline">{t(key)}</span>
          </Link>
        ))}
        <Link href="/account" className={`${item(false)} sm:mt-auto`}>
          <Icon name="eye" />
          <span className="sm:hidden lg:inline">{t('studentView')}</span>
        </Link>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 px-4 pt-1 sm:px-8 sm:pt-5">
          <label className="flex min-w-0 items-center gap-2">
            <span className="sr-only">{t('switch')}</span>
            <select
              value={id ?? ''}
              onChange={(e) =>
                router.push(
                  e.target.value ? `/studio/courses/${e.target.value}` : '/studio/courses',
                )
              }
              className={`${inputClass()} w-40! py-[9px]! sm:w-60!`}
            >
              <option value="">{t('allCourses')}</option>
              {courses.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">
              <Tag color="bg-chip">{t(`role.${role}`)}</Tag>
            </span>
            {user && (
              <Link href="/studio/account" aria-label={t('account')}>
                <Avatar name={user.fullName} url={user.avatarUrl} size={38} />
              </Link>
            )}
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  )
}
