import type { Metadata } from 'next'
import { Anek_Bangla, Gabarito } from 'next/font/google'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Providers } from '@/components/providers'
import { routing } from '@/i18n/routing'
import '../globals.css'

/** Gabarito was drawn for a learning platform; Anek for Bangla. */
const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-gabarito' })
const anek = Anek_Bangla({ subsets: ['bengali'], variable: '--font-anek' })

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  return {
    title: { default: t('brand'), template: `%s · ${t('brand')}` },
    description: t('tagline'),
  }
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  const t = await getTranslations('common')

  return (
    <html lang={locale} className={`${gabarito.variable} ${anek.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only rounded-lg bg-cta px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
        >
          {t('skipToContent')}
        </a>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
