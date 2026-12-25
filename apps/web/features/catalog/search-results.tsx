'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { listCourses, searchCourses } from '@/lib/api/endpoints/catalog'
import { TextLink } from '@/components/ui/button'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { PageHead } from '@/components/kit/sections'
import { HeroSearch } from './hero-search'
import { ownedProps, useOwned } from './use-owned'

/** W1-03: results are logged server-side (#12); zero results show the whole catalog and a contact link. */
export function SearchResults() {
  const t = useTranslations('search')
  const q = useSearchParams().get('q')?.trim() ?? ''
  const owned = useOwned()
  const results = useQuery({
    queryKey: ['catalog', 'search', q],
    queryFn: () => searchCourses(q, { pageSize: 50 }),
    enabled: !!q,
  })
  const all = useQuery({
    queryKey: ['catalog', 'courses', { pageSize: 50 }],
    queryFn: () => listCourses({ pageSize: 50 }),
    enabled: !q || results.data?.total === 0,
  })
  const grid = (items: NonNullable<typeof all.data>['items']) => (
    <CardGrid>
      {items.map((x) => (
        <CourseCard key={x.id} course={x} {...ownedProps(owned.get(x.id), x.slug)} />
      ))}
    </CardGrid>
  )
  return (
    <div className="flex flex-col gap-10">
      <PageHead title={t('title')}>
        <HeroSearch key={q} initial={q} />
      </PageHead>
      {!q ? (
        <QueryView query={all}>{(p) => grid(p.items)}</QueryView>
      ) : (
        <QueryView query={results}>
          {(p) => (
            <>
              <p className="text-center text-[17px] text-body" aria-live="polite">
                {t('count', { n: p.total, q })}
              </p>
              {p.total ? (
                grid(p.items)
              ) : (
                <>
                  <div className="flex flex-col gap-2 glass p-7">
                    <h2 className="text-[28px]">{t('zeroTitle')}</h2>
                    <p className="text-body">{t('zeroBody')}</p>
                    <TextLink href="/contact">{t('tellUs')}</TextLink>
                  </div>
                  <h2 className="text-[28px]">{t('fullCatalog')}</h2>
                  <QueryView query={all}>{(all) => grid(all.items)}</QueryView>
                </>
              )}
            </>
          )}
        </QueryView>
      )}
    </div>
  )
}
