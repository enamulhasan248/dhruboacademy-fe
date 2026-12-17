'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { listCourses, searchCourses } from '@/lib/api/endpoints/catalog'
import { TextLink } from '@/components/ui/button'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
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
      {items.map((x, i) => (
        <div key={x.id} className="flex animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
          <CourseCard course={x} {...ownedProps(owned.get(x.id), x.slug)} />
        </div>
      ))}
    </CardGrid>
  )
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">{t('title')}</h1>
      <HeroSearch key={q} initial={q} large />
      {!q ? (
        <QueryView query={all}>{(p) => grid(p.items)}</QueryView>
      ) : (
        <QueryView query={results}>
          {(p) => (
            <>
              <p className="text-[13px] font-semibold text-muted" aria-live="polite">
                {t('count', { n: p.total, q })}
              </p>
              {p.total ? (
                grid(p.items)
              ) : (
                <>
                  <div className="flex animate-fade-in flex-col gap-2 glass bg-[linear-gradient(100deg,rgb(255_255_255/.75),rgb(254_240_199/.6))]! dark:bg-[linear-gradient(100deg,rgb(14_22_20/.8),rgb(251_191_36/.12))]! p-[22px]">
                    <h2 className="text-[21px]">{t('zeroTitle')}</h2>
                    <p className="text-body">{t('zeroBody')}</p>
                    <TextLink href="/contact">{t('tellUs')}</TextLink>
                  </div>
                  <h2 className="text-[21px]">{t('fullCatalog')}</h2>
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
