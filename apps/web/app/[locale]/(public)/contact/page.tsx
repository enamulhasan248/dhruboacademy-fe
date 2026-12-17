import { getLocale, getTranslations } from 'next-intl/server'
import { sitePage } from '@/lib/api/public'
import { ContactBody } from '@/features/site/contact-body'
import { DEFAULT_CONTACT } from '@/features/site/content'

export async function generateMetadata() {
  const t = await getTranslations('static.contact')
  return { title: t('title') }
}

/** W1-28: header text and contact details come from Admin → Site pages (W3-30); the form is fixed. */
export default async function ContactPage() {
  const [content, locale] = await Promise.all([sitePage('contact'), getLocale()])
  return <ContactBody c={content ?? DEFAULT_CONTACT} locale={locale} />
}
