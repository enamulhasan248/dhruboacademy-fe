import { useTranslations } from 'next-intl'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { LanguageSwitcher } from '@/components/kit/language-switcher'
import { Logo, LogoMark } from '@/components/kit/course-bits'
import { PageTransition } from '@/components/kit/motion'
import { Footer } from '@/components/shells/public-header'
import { Link } from '@/i18n/navigation'
import { AuthSwitchLink } from '@/features/auth/auth-switch-link'

const TILES = [
  ['Aa', 'left-[9%] top-[14%] size-28 text-[49px]'],
  ['ক', 'left-[15%] bottom-[14%] size-24 text-[42px]'],
  ['Σ', 'right-[10%] top-[18%] size-[104px] text-[46px]'],
  ['S', 'right-[16%] bottom-[16%] size-[88px]'],
] as const

/** Prototype `E.sh.auth`: glass header, a centred glass card over floating letter tiles, footer. */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  const t = useTranslations('nav')
  return (
    <>
      <header className="mx-2.5 mt-2.5 sm:mx-6 sm:mt-3.5">
        <div className="mx-auto flex max-w-[1180px] items-center gap-2.5 glass px-[18px] py-2.5 sm:gap-[26px]">
          <Logo />
          <nav aria-label={t('main')} className="hidden gap-6 sm:flex">
            <Link href="/courses" className="text-sm font-medium text-body hover:text-cta">
              {t('courses')}
            </Link>
            <Link href="/teachers" className="text-sm font-medium text-body hover:text-cta">
              {t('teachers')}
            </Link>
          </nav>
          <div className="flex-1" />
          <LanguageSwitcher />
          <Suspense fallback={null}>
            <AuthSwitchLink />
          </Suspense>
        </div>
      </header>
      <div className="relative flex min-h-[560px] flex-1 items-center justify-center px-3.5 py-7 sm:px-6 sm:py-12">
        {TILES.map(([x, pos], i) => (
          <div
            key={x}
            aria-hidden
            className={`absolute hidden animate-float items-center justify-center glass rounded-[20%]! bg-[linear-gradient(145deg,rgb(255_255_255/.75),rgb(186_230_253/.45))]! font-bold text-cta lg:flex ${pos}`}
            style={{ animationDuration: `${5 + i}s`, animationDelay: `${i * 0.5}s` }}
          >
            {x === 'S' ? <LogoMark size={52} /> : x}
          </div>
        ))}
        <main
          id="main"
          className="relative flex w-full max-w-[440px] animate-fade-in flex-col gap-4 glass bg-white/72! p-6 shadow-[0_20px_60px_rgb(15_23_42/0.1)]! sm:p-[34px]"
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
