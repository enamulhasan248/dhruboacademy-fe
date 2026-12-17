import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { sitePage } from '@/lib/api/public'
import { AboutBody } from '@/features/site/about-body'
import { DEFAULT_ABOUT } from '@/features/site/content'

export async function generateMetadata() {
  const t = await getTranslations('static.about')
  return { title: t('title') }
}

/** W1-27: text and images come from Admin → Site pages (W3-29); built-in text until first publish. */
export default async function AboutPage({ params }: PageProps<'/[locale]/about'>) {
  // The locale comes from the route (known at build time). The live content streams in; the
  // built-in text is the prerendered fallback (also what shows if the API was down at build).
  const { locale } = await params
  return (
    <Suspense fallback={<AboutBody c={DEFAULT_ABOUT} locale={locale} />}>
      <Live locale={locale} />
    </Suspense>
  )
}

async function Live({ locale }: { locale: string }) {
  return <AboutBody c={(await sitePage('about')) ?? DEFAULT_ABOUT} locale={locale} />
}
