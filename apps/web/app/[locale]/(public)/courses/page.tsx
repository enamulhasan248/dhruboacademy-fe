import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { Section } from '@/components/kit/sections'
import { Catalog } from '@/features/catalog/catalog'

export async function generateMetadata() {
  const t = await getTranslations('catalog')
  return { title: t('title') }
}

export default function CoursesPage() {
  return (
    <Section>
      <Suspense fallback={<PageSkeleton />}>
        <Catalog />
      </Suspense>
    </Section>
  )
}
