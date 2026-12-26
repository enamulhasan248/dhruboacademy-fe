'use client'

import { useTranslations } from 'next-intl'
import { useInView } from 'motion/react'
import { Fragment, useRef, type CSSProperties, type ReactNode } from 'react'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { switcherViews } from '@/lib/auth/permissions'
import { DEFAULT_CONTACT } from '@/features/site/content'
import { copyLine, DEFAULT_FOOTER, type FooterSection } from '@/features/site/home-page'
import { useSession } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui/button'
import { Avatar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { Logo } from '@/components/kit/course-bits'
import { ScribbleNav } from './scribble-nav'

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
          <ScribbleNav
            links={links}
            current={links.findIndex((l) => pathname.startsWith(l.href))}
            label={t('main')}
          />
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

const LEGAL: readonly string[] = ['/privacy', '/terms', '/refund-policy']
/** Its place in the order the footer comes in (sky.css). */
const at = (i: number) => ({ '--i': i }) as CSSProperties

/**
 * Public footer (W3-36: text and links set in the home page builder; the built-in ones until it is published).
 * It rises over the page as a lit horizon; the mark, the headline and the rest then come in once.
 */
export function Footer({
  content = DEFAULT_FOOTER,
  email = DEFAULT_CONTACT.email,
}: {
  content?: FooterSection
  /** As published on the Contact page. */
  email?: string
}) {
  const t = useTranslations('footer')
  const tc = useTranslations('common')
  const ref = useRef<HTMLDivElement>(null)
  // In px: more than that is always below its top, so it is reached on any screen.
  const seen = useInView(ref, { once: true, margin: '0px 0px -260px 0px' })
  const links = content.links.filter((l) => l.on)
  const pages = links.filter((l) => !LEGAL.includes(l.page))
  const legal = links.filter((l) => LEGAL.includes(l.page))
  return (
    <footer data-seen={seen || undefined} className="footer print:hidden">
      <div className="footer-ground" aria-hidden />
      <div className="mx-auto max-w-page">
        <div ref={ref} className="footer-top">
          <p className="footer-title">
            {content.tagline
              .trim()
              .split(/\s+/)
              .map((word, i) => (
                <Fragment key={i}>
                  <span className="rise" style={at(i)}>
                    {word}
                  </span>{' '}
                </Fragment>
              ))}
          </p>
          <div className="flex flex-col items-start gap-8">
            <nav aria-label={t('pages')} className="flex flex-col items-start gap-3">
              {pages.map((l, i) => (
                <Link
                  key={l.page}
                  href={l.page}
                  className="rise text-lg text-body hover:text-ink"
                  style={at(i + 4)}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <span className="rise" style={at(pages.length + 5)}>
              <ButtonLink href="/courses" variant="primary" trailing="arrow">
                {tc('browseCourses')}
              </ButtonLink>
            </span>
          </div>
          <div className="footer-mark" aria-hidden>
            <i />
          </div>
        </div>
        <div className="rise footer-end" style={at(11)}>
          <div className="flex flex-col items-start gap-1">
            <span className="text-sm text-body">{t('contactUs')}</span>
            <a
              href={`mailto:${email}`}
              className="text-lg break-all underline decoration-glow underline-offset-4 hover:decoration-current"
            >
              {email}
            </a>
          </div>
          {content.pay && (
            <div className="flex flex-col gap-1.5 lg:items-center">
              <div className="flex gap-1.5">
                {PAYMENT_PARTNERS.map((x) => (
                  <span
                    key={x}
                    className="rounded-md bg-chip px-[9px] py-1 text-sm font-bold text-ink"
                  >
                    {x}
                  </span>
                ))}
              </div>
              {content.payNote && <p className="text-sm text-body">{content.payNote}</p>}
            </div>
          )}
          <div className="flex flex-col gap-1.5 text-sm text-body lg:col-start-3 lg:items-end lg:text-right">
            {legal.length > 0 && (
              <nav aria-label={t('legal')} className="flex flex-wrap gap-x-5 gap-y-1">
                {legal.map((l) => (
                  <Link key={l.page} href={l.page} className="hover:text-ink">
                    {l.label}
                  </Link>
                ))}
              </nav>
            )}
            <p>
              {copyLine(content.copy)} {t('rights')}{' '}
              <a
                href="https://trevio-it-2-0.vercel.app/"
                target="_blank"
                rel="noopener"
                className="font-bold text-ink underline-offset-4 hover:underline"
              >
                Trevio<span className="text-trevio">IT</span>
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
