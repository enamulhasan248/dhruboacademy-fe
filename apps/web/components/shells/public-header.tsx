'use client'

import { useTranslations } from 'next-intl'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { switcherViews } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui/button'
import { Avatar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { inputClass } from '@/components/ui/form'
import { LanguageSwitcher } from '@/components/kit/language-switcher'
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

export function SearchBox({ className }: { className?: string }) {
  const t = useTranslations('nav')
  const router = useRouter()
  return (
    <form
      role="search"
      className={`relative ${className ?? ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        const q = new FormData(e.currentTarget).get('q')?.toString().trim()
        if (q) router.push({ pathname: '/search', query: { q } })
      }}
    >
      <label htmlFor="site-search" className="sr-only">
        {t('search')}
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        placeholder={t('searchPlaceholder')}
        className={`${inputClass()} rounded-full! border-white/90! bg-white/70! py-[9px] pl-[38px] shadow-[inset_0_1px_2px_rgb(15_23_42/0.04)]`}
      />
      <Icon name="search" size={16} className="absolute top-[11px] left-3.5 text-muted" />
    </form>
  )
}

export function PublicHeader() {
  const t = useTranslations('nav')
  const { status } = useSession()
  const pathname = usePathname()
  const links = [
    ...(status === 'authenticated' ? [{ href: '/account', label: t('myLearning') }] : []),
    { href: '/courses', label: t('courses') },
    { href: '/teachers', label: t('teachers') },
  ]
  return (
    <header className="sticky top-2.5 z-30 mx-2.5 mt-2.5 print:hidden sm:top-3.5 sm:mx-6 sm:mt-3.5">
      <div className="mx-auto flex max-w-[1180px] items-center gap-2.5 glass px-3.5 py-2.5 sm:gap-[26px] sm:px-[18px]">
        <Logo />
        <nav aria-label={t('main')} className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname.startsWith(l.href) ? 'page' : undefined}
              className="group relative px-0.5 py-1.5 text-sm font-medium whitespace-nowrap text-body hover:text-cta aria-[current=page]:font-semibold aria-[current=page]:text-ink"
            >
              {l.label}
              <span
                aria-hidden
                className="absolute -bottom-1.5 left-1/2 -ml-2 h-[3px] w-4 scale-x-0 rounded-[3px] bg-cta opacity-0 transition-[transform,opacity] duration-300 ease-out-soft group-aria-[current=page]:scale-x-100 group-aria-[current=page]:opacity-100"
              />
            </Link>
          ))}
        </nav>
        <SearchBox className="hidden flex-[0_1_300px] lg:block" />
        <div className="flex-1" />
        <div className="hidden sm:block">
          <LanguageSwitcher />
        </div>
        {status === 'authenticated' ? (
          <AvatarMenu />
        ) : status === 'anonymous' ? (
          <div className="flex items-center gap-2.5">
            <ButtonLink
              size="sm"
              variant="ghost"
              href={{ pathname: '/login', query: { returnTo: pathname } }}
              className="hidden font-medium text-ink! sm:inline-flex"
            >
              {t('login')}
            </ButtonLink>
            <ButtonLink size="sm" variant="primary" href="/register">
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
              { href: '/about', label: t('about') },
              ...(status === 'anonymous' ? [{ href: '/login', label: t('login') }] : []),
            ].map((l) => (
              <Link key={l.href} href={l.href} className={`${menuItemClass} font-semibold`}>
                {l.label}
              </Link>
            ))}
            <div className="px-3 py-2 sm:hidden">
              <LanguageSwitcher />
            </div>
          </Menu>
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  const t = useTranslations('footer')
  const links = [
    ['/about', t('about')],
    ['/contact', t('contact')],
    ['/privacy', t('privacy')],
    ['/terms', t('terms')],
    ['/refund-policy', t('refund')],
  ] as const
  return (
    <footer className="mt-auto px-4 pt-6 pb-7 print:hidden sm:px-8 sm:pt-7 sm:pb-8">
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <span className="text-[13px] text-body">{t('copyright')}</span>
        <nav aria-label={t('legal')} className="flex flex-wrap gap-x-[22px] gap-y-2">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="text-[13px] text-body hover:text-cta">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
