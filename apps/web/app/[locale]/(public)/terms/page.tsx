import { getTranslations } from 'next-intl/server'
import { StaticPage } from '@/features/static/static-page'

export async function generateMetadata() {
  const t = await getTranslations('static.terms')
  return { title: t('title') }
}

export default function TermsPage() {
  return <StaticPage page="terms" />
}
