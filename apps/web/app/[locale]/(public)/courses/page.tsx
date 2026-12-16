import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { Section } from '@/components/kit/sections'
import { Catalog } from '@/features/catalog/catalog'

export async function generateMetadata() {
  const t = await getTranslations('catalog')
  return { title: t('title') }
}

export default async function CoursesPage() {
  const t = await getTranslations('catalog')
  return (
    <Section>
      <h1 className="text-[32px] sm:text-[40px]">{t('title')}</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Catalog />
      </Suspense>
    </Section>
  )
}
