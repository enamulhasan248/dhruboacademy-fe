import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui/display'
import { Section } from '@/components/kit/sections'
import { SearchResults } from '@/features/catalog/search-results'

export async function generateMetadata() {
  const t = await getTranslations('search')
  return { title: t('title'), robots: { index: false } }
}

export default function SearchPage() {
  return (
    <Section>
      <Suspense fallback={<PageSkeleton />}>
        <SearchResults />
      </Suspense>
    </Section>
  )
}
