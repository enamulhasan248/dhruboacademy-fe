import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { sitePage } from '@/lib/api/public'
import { ContactBody } from '@/features/site/contact-body'
import { DEFAULT_CONTACT } from '@/features/site/content'

export async function generateMetadata() {
  const t = await getTranslations('static.contact')
  return { title: t('title') }
}

/** W1-28: header text and contact details come from Admin → Site pages (W3-30); the form is fixed. */
export default async function ContactPage({ params }: PageProps<'/[locale]/contact'>) {
  // The locale comes from the route (known at build time). The live content streams in; the
  // built-in text is the prerendered fallback (also what shows if the API was down at build).
  const { locale } = await params
  return (
    <Suspense fallback={<ContactBody c={DEFAULT_CONTACT} locale={locale} />}>
      <Live locale={locale} />
    </Suspense>
  )
}

async function Live({ locale }: { locale: string }) {
  return <ContactBody c={(await sitePage('contact')) ?? DEFAULT_CONTACT} locale={locale} />
}
