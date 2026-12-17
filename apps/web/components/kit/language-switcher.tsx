'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

const LABELS = { en: 'EN', bn: 'বাংলা' } as const

export function LanguageSwitcher() {
  const t = useTranslations('common')
  const current = useLocale()
  const pathname = usePathname()
  const router = useRouter()

  return (
    <nav
      aria-label={t('language')}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-chip p-[3px] text-[12.5px]"
    >
      {routing.locales.map((locale) => {
        const active = locale === current
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-current={active ? 'true' : undefined}
            // Keep the query (e.g. /search?q=) without useSearchParams, so the switcher prerenders.
            onClick={(e) => {
              if (!window.location.search) return
              e.preventDefault()
              const query = Object.fromEntries(new URLSearchParams(window.location.search))
              router.replace({ pathname, query }, { locale })
            }}
            className={`rounded-full px-2.5 py-1 hover:text-ink ${active ? 'bg-glass-hover font-bold text-ink shadow-[0_1px_3px_rgb(15_23_42/0.12)]' : 'font-medium text-muted'}`}
          >
            {LABELS[locale]}
          </Link>
        )
      })}
    </nav>
  )
}
