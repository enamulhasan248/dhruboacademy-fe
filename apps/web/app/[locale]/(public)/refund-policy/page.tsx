import { getTranslations } from 'next-intl/server'
import { StaticPage } from '@/features/static/static-page'

export async function generateMetadata() {
  const t = await getTranslations('static.refund')
  return { title: t('title') }
}

export default function RefundPage() {
  return <StaticPage page="refund" />
}
