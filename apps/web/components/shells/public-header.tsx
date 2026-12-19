'use client'

import { useTranslations } from 'next-intl'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { switcherViews } from '@/lib/auth/permissions'
import { DEFAULT_FOOTER, type FooterSection } from '@/features/site/home-page'
import { useSession } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui/button'
import { Avatar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { Logo } from '@/components/kit/course-bits'
import { ThemeToggle } from '@/components/kit/theme-toggle'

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

export function PublicHeader() {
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
    <header className="sticky top-2.5 z-30 mx-2.5 mt-2.5 print:hidden sm:top-3 sm:mx-7 sm:mt-4">
      <div className="mx-auto flex max-w-page items-center gap-2.5 glass rounded-[18px]! px-3 py-2 sm:gap-4 sm:rounded-[22px]! sm:py-[9px] sm:pr-3 sm:pl-5">
        <Logo />
        <div className="flex-1" />
        <nav aria-label={t('main')} className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname.startsWith(l.href) ? 'page' : undefined}
              className="rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap text-body hover:text-ink aria-[current=page]:bg-accent/7 aria-[current=page]:font-semibold aria-[current=page]:text-ink dark:aria-[current=page]:bg-accent/12 dark:aria-[current=page]:text-accent"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <div className="hidden lg:block"></div>
        <ThemeToggle className="max-sm:hidden" />
        {status === 'authenticated' ? (
          <AvatarMenu />
        ) : status === 'anonymous' ? (
          <div className="flex items-center gap-2">
            <ButtonLink
              size="sm"
              href={{ pathname: '/login', query: { returnTo: pathname } }}
              className="hidden rounded-full! sm:inline-flex"
            >
              {t('login')}
            </ButtonLink>
            <ButtonLink
              size="sm"
              variant="primary"
              href="/register"
              trailing="ne"
              className="rounded-full!"
            >
              {t('signup')}
            </ButtonLink>
          </div>
        ) : (
          <div className="h-9 w-[70px]" aria-hidden />
        )}
        <div className="lg:hidden">
          <Menu label={t('menu')} trigger={<Icon name="menu" size={22} />} width="w-[230px]">
            {[
              ...links,
              { href: '/search', label: t('search') },
              ...(status === 'anonymous' ? [{ href: '/login', label: t('login') }] : []),
            ].map((l) => (
              <Link key={l.href} href={l.href} className={`${menuItemClass} font-semibold`}>
                {l.label}
              </Link>
            ))}
            <div className="flex items-center gap-2 px-3 py-2">
              <ThemeToggle className="sm:hidden" />
            </div>
          </Menu>
        </div>
      </div>
    </header>
  )
}

const PAYMENT_PARTNERS = ['bKash', 'Nagad', 'SSLCommerz'] as const

/** Prototype `foot`: brand + tagline, site links, payment partners, copyright. */
/** Public footer (W3-36: text and links set in the home page builder; the built-in ones until it is published). */
export function Footer({ content = DEFAULT_FOOTER }: { content?: FooterSection }) {
  const t = useTranslations('footer')
  const links = content.links.filter((l) => l.on)
  return (
    <footer className="relative mt-auto px-4 pt-7 pb-7 print:hidden sm:px-8 sm:pt-9 sm:pb-8">
      <div className="mx-auto flex max-w-page flex-col gap-[22px] border-t border-line pt-[26px]">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex max-w-[260px] flex-col gap-2.5">
            <Logo />
            <p className="text-[12px] text-muted">{content.tagline}</p>
          </div>
          <nav aria-label={t('legal')} className="flex flex-wrap gap-x-[22px] gap-y-2 pt-1.5">
            {links.map((l, i) => (
              <Link
                key={`${l.page}${i}`}
                href={l.page}
                className="text-[12px] text-body hover:text-ink"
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
                    className="rounded-md border border-line bg-chip px-[9px] py-1 text-[11px] font-bold text-ink"
                  >
                    {x}
                  </span>
                ))}
              </div>
              {content.payNote && <p className="text-[11px] text-muted">{content.payNote}</p>}
            </div>
          )}
        </div>
        <p className="text-center text-xs text-muted">{content.copy}</p>
      </div>
    </footer>
  )
}
