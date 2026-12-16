import { getTranslations } from 'next-intl/server'
import { StaticPage } from '@/features/static/static-page'
import { ButtonLink } from '@/components/ui/button'

export async function generateMetadata() {
  const t = await getTranslations('static.about')
  return { title: t('title') }
}

export default function AboutPage() {
  return (
    <StaticPage page="about">
      <AboutLinks />
    </StaticPage>
  )
}

async function AboutLinks() {
  const t = await getTranslations('static.about')
  return (
    <div className="flex flex-wrap gap-2.5">
      <ButtonLink href="/teachers" trailing="arrow">
        {t('meet')}
      </ButtonLink>
      <ButtonLink href="/contact" variant="ghost">
        {t('contact')}
      </ButtonLink>
    </div>
  )
}
