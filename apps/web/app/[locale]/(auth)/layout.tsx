import { useTranslations } from 'next-intl'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { LanguageSwitcher } from '@/components/kit/language-switcher'
import { Logo } from '@/components/kit/course-bits'
import { Equations, PageTransition } from '@/components/kit/motion'
import { ThemeToggle } from '@/components/kit/theme-toggle'
import { Footer } from '@/components/shells/public-header'
import { Link } from '@/i18n/navigation'
import { AuthSwitchLink } from '@/features/auth/auth-switch-link'

const EQUATIONS = [
  ['E = mc²', 'left-[12%] top-[16%]'],
  ['F = ma', 'left-[8%] top-[62%]'],
  ['a² + b² = c²', 'left-[76%] top-[20%]'],
  ['∫ f(x)dx', 'left-[80%] top-[66%]'],
] as const

/** Prototype `E.sh.auth`: glass header, a centred glass card over floating equations, footer. */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  const t = useTranslations('nav')
  return (
    <>
      <header className="mx-2.5 mt-2.5 sm:mx-6 sm:mt-3.5">
        <div className="mx-auto flex max-w-[1180px] items-center gap-2.5 glass px-[18px] py-2.5 sm:gap-[26px]">
          <Logo />
          <div className="flex-1" />
          <nav aria-label={t('main')} className="hidden gap-1 md:flex">
            {(
              [
                ['/courses', t('courses')],
                ['/teachers', t('teachers')],
                ['/about', t('about')],
                ['/contact', t('contact')],
              ] as const
            ).map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-body hover:text-ink"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex-1" />
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <ThemeToggle />
          <Suspense fallback={null}>
            <AuthSwitchLink />
          </Suspense>
        </div>
      </header>
      <div className="relative flex min-h-[560px] flex-1 items-center justify-center px-3.5 py-7 sm:px-6 sm:py-12">
        <Equations items={EQUATIONS} className="text-[26px]" />
        <main
          id="main"
          className="relative flex w-full max-w-[440px] animate-fade-in flex-col gap-4 glass bg-glass-hover! p-6 shadow-[0_20px_60px_rgb(15_23_42/0.14)]! sm:p-[34px]"
        >
          <PageTransition>
            <div className="flex flex-col gap-4">
              <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
            </div>
          </PageTransition>
        </main>
      </div>
      <Footer />
    </>
  )
}
