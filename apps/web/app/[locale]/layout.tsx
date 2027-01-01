import type { Metadata } from 'next'
import { Anek_Bangla, Gabarito } from 'next/font/google'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MetaPixel } from '@/components/meta-pixel'
import { Providers } from '@/components/providers'
import { routing } from '@/i18n/routing'
import { facts, marketing } from '@/lib/api/public'
import { FactsProvider } from '@/lib/facts'
import '../globals.css'

/** Gabarito was drawn for a learning platform; Anek for Bangla. */
const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-gabarito' })
const anek = Anek_Bangla({ subsets: ['bengali'], variable: '--font-anek' })

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  const { origin, googleCode, domainCode } = await marketing()
  return {
    title: { default: t('brand'), template: `%s · ${t('brand')}` },
    description: t('tagline'),
    // Relative to each page: ad links with extra tags (utm, fbclid) count as the same page.
    ...(origin && {
      metadataBase: new URL(origin),
      alternates: { canonical: './' },
      openGraph: { type: 'website', siteName: t('brand'), images: ['/brand/share.png'] },
    }),
    verification: {
      google: googleCode || undefined,
      ...(domainCode && { other: { 'facebook-domain-verification': domainCode } }),
    },
  }
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  const t = await getTranslations('common')
  const [{ pixelId }, siteFacts] = await Promise.all([marketing(), facts()])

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
          <FactsProvider value={siteFacts}>
            <Providers>{children}</Providers>
          </FactsProvider>
          <Suspense fallback={null}>
            <MetaPixel id={pixelId} />
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
