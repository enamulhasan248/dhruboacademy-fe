import { getLocale, getTranslations } from 'next-intl/server'
import { sitePage } from '@/lib/api/public'
import { AboutBody } from '@/features/site/about-body'
import { DEFAULT_ABOUT } from '@/features/site/content'

export async function generateMetadata() {
  const t = await getTranslations('static.about')
  return { title: t('title') }
}

/** W1-27: text and images come from Admin → Site pages (W3-29); built-in text until first publish. */
export default async function AboutPage() {
  const [content, locale] = await Promise.all([sitePage('about'), getLocale()])
  return <AboutBody c={content ?? DEFAULT_ABOUT} locale={locale} />
}
