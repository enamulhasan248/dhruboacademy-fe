'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { switcherViews } from '@/lib/auth/permissions'
import { DEFAULT_FOOTER, type FooterSection } from '@/features/site/home-page'
import { useSession } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui/button'
import { Avatar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { Logo } from '@/components/kit/course-bits'

const VIEW_HREF = { admin: '/admin', studio: '/studio', student: '/account' } as const

/** Prototype `AvMenuC`: 3 variants (student / teacher / admin) via the view switcher. */
export function AvatarMenu() {
  const t = useTranslations('nav')
  const { user, logout } = useSession()
  const router = useRouter()
  if (!user) return null
  return (
    <Menu
      label={t('accountMenu')}
      trigger={
        <>
          <Avatar name={user.fullName} url={user.avatarUrl} size={36} />
        </>
      }
    >
      <div className="mb-1 border-b border-line px-3 pt-2.5 pb-3">
        <div className="text-sm font-semibold">{user.fullName}</div>
        <div className="text-xs text-muted">{t(`role.${user.role}`)}</div>
      </div>
      {switcherViews(user).map((v) => (
        <Link key={v} href={VIEW_HREF[v]} className={`${menuItemClass} bg-hover font-semibold`}>
          {t(`view.${v}`)}
        </Link>
      ))}
      <Link href="/account" className={menuItemClass}>
        {t('myLearning')}
      </Link>
      <Link href="/account/orders" className={menuItemClass}>
        {t('orders')}
      </Link>
      <Link href="/account/profile" className={menuItemClass}>
        {t('profile')}
      </Link>
      <button
        type="button"
        className={menuItemClass}
        onClick={async () => {
          await logout()
          router.push('/')
        }}
      >
        {t('logout')}
      </button>
    </Menu>
  )
}

/** Header of every public page. The logo stands in the middle: it is the star the sky turns round (site/sky.tsx). */
export function PublicHeader({ action }: { action?: ReactNode }) {
  const t = useTranslations('nav')
  const { status } = useSession()
  const pathname = usePathname()
  const links = [
    { href: '/courses', label: t('courses') },
    { href: '/teachers', label: t('teachers') },
    { href: '/about', label: t('about') },
    { href: '/contact', label: t('contact') },
    ...(status === 'authenticated' ? [{ href: '/account', label: t('myLearning') }] : []),
  ]
  return (
    <header className="bar sticky top-0 z-30 h-(--bar) px-5 print:hidden">
      <div className="mx-auto grid h-full max-w-page grid-cols-[1fr_auto_1fr] items-center">
        <div>
          <nav aria-label={t('main')} className="-ml-3.5 hidden items-center lg:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={pathname.startsWith(l.href) ? 'page' : undefined}
                className="px-3.5 py-2 text-[16px] font-medium whitespace-nowrap text-body underline-offset-[7px] hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="lg:hidden">
            <Menu
              label={t('menu')}
              trigger={<Icon name="menu" size={22} />}
              width="w-[230px]"
              align="left"
            >
              {[
                ...links,
                { href: '/search', label: t('search') },
                ...(status === 'anonymous' ? [{ href: '/login', label: t('login') }] : []),
              ].map((l) => (
                <Link key={l.href} href={l.href} className={`${menuItemClass} font-semibold`}>
                  {l.label}
                </Link>
              ))}
            </Menu>
          </div>
        </div>
        {/* Puts the middle of the 34px mark on the pole. */}
        <div className="self-start pt-[calc(var(--pole)-17px)]">
          <Logo stacked />
        </div>
        <div className="flex items-center gap-2 justify-self-end whitespace-nowrap">
          {action ??
            (status === 'authenticated' ? (
              <AvatarMenu />
            ) : (
              status === 'anonymous' && (
                <>
                  {/* On phones “Log in” is in the menu. */}
                  <ButtonLink
                    size="sm"
                    href={{ pathname: '/login', query: { returnTo: pathname } }}
                    className="max-sm:hidden"
                  >
                    {t('login')}
                  </ButtonLink>
                  <ButtonLink size="sm" variant="primary" href="/register">
                    {t('signup')}
                  </ButtonLink>
                </>
              )
            ))}
        </div>
      </div>
    </header>
  )
}

const PAYMENT_PARTNERS = ['bKash', 'Nagad', 'SSLCommerz'] as const

/** Public footer (W3-36: text and links set in the home page builder; the built-in ones until it is published). */
export function Footer({ content = DEFAULT_FOOTER }: { content?: FooterSection }) {
  const t = useTranslations('footer')
  const links = content.links.filter((l) => l.on)
  return (
    <footer className="relative mt-auto bg-[linear-gradient(transparent,var(--night)_70px)] px-5 pt-[90px] pb-8 print:hidden">
      <div className="mx-auto flex max-w-page flex-col gap-[22px] border-t border-line pt-[26px]">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex max-w-[260px] flex-col gap-2.5">
            <Logo />
            <p className="text-[15px] text-muted">{content.tagline}</p>
          </div>
          <nav aria-label={t('legal')} className="flex flex-wrap gap-x-[22px] gap-y-2 pt-1.5">
            {links.map((l, i) => (
              <Link
                key={`${l.page}${i}`}
                href={l.page}
                className="text-[15px] text-body hover:text-ink"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          {content.pay && (
            <div className="flex flex-col gap-1.5 sm:items-end">
              <div className="flex gap-1.5">
                {PAYMENT_PARTNERS.map((x) => (
                  <span
                    key={x}
                    className="rounded-md bg-chip px-[9px] py-1 text-[13px] font-bold text-ink"
                  >
                    {x}
                  </span>
                ))}
              </div>
              {content.payNote && <p className="text-[15px] text-muted">{content.payNote}</p>}
            </div>
          )}
        </div>
        <p className="text-center text-[15px] text-muted">{content.copy}</p>
      </div>
    </footer>
  )
}
