'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { listCourses } from '@/lib/api/endpoints/catalog'
import type { CourseQuery } from '@/lib/api/types'
import { usePathname, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Menu, menuItemClass } from '@/components/ui/menu'
import { Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { ownedProps, useOwned } from './use-owned'

const PAGE_SIZE = 12

/** W1-02: filter chips, sort menu and page live in the URL (shareable, back button works). */
export function Catalog() {
  const t = useTranslations('catalog')
  const c = useTranslations('common')
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const owned = useOwned()

  const query: CourseQuery = {
    language: (sp.get('language') as CourseQuery['language']) || undefined,
    price: (sp.get('price') as CourseQuery['price']) || undefined,
    teacherId: sp.get('teacher') || undefined,
    sort: sp.get('sort') === 'price_asc' ? 'price_asc' : 'newest',
    page: Number(sp.get('page')) || 1,
    pageSize: PAGE_SIZE,
  }
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(sp)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false })
  }
  const courses = useQuery({
    queryKey: ['catalog', 'courses', query],
    queryFn: () => listCourses(query),
    placeholderData: keepPreviousData,
  })
  const filtered = !!(query.language || query.price || query.teacherId)
  // Prototype CatC: one chip at a time — All / English / বাংলা / Free / Paid.
  const chips: [string, React.ReactNode, Record<string, string>][] = [
    ['all', c('all'), {}],
    ['en', c('languageName.en'), { language: 'en' }],
    ['bn', c('languageName.bn'), { language: 'bn' }],
    ['free', t('free'), { price: 'free' }],
    ['paid', t('paid'), { price: 'paid' }],
  ]
  const chip = query.language ?? query.price ?? (query.teacherId ? '' : 'all')
  const pick = (f: Record<string, string>) => {
    const next = new URLSearchParams(sp)
    for (const k of ['language', 'price', 'teacher', 'page']) next.delete(k)
    for (const [k, v] of Object.entries(f)) next.set(k, v)
    router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false })
  }
  const sorts = [
    ['newest', t('newest')],
    ['price_asc', t('priceLow')],
  ] as const

  return (
    <div className="flex flex-col gap-6">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-full border border-white/80 bg-white/65 p-1.5 shadow-glass backdrop-blur-xl max-sm:rounded-[18px]">
        <div role="group" aria-label={t('filterLabel')} className="flex flex-wrap gap-1">
          {chips.map(([id, label, f]) => (
            <button
              key={id}
              type="button"
              aria-pressed={chip === id}
              onClick={() => pick(f)}
              lang={id === 'bn' ? 'bn' : undefined}
              className={`rounded-full border px-4 py-[7px] text-[13px] font-semibold transition-colors duration-200 hover:shadow-[0_4px_12px_rgb(15_23_42/0.08)] ${chip === id ? 'border-transparent bg-cta text-white' : 'border-ink/8 bg-white/60 text-body'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <Menu
          label={t('sortBy')}
          align="right"
          width="w-[210px]"
          trigger={
            <span className="flex items-center gap-1.5 px-2 text-[13px] font-medium text-body">
              {query.sort === 'price_asc' ? t('priceLow') : t('sortBy')}
              <Icon name="down" size={14} />
            </span>
          }
        >
          {sorts.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={query.sort === v}
              onClick={() => set('sort', v === 'newest' ? '' : v)}
              className={`${menuItemClass} flex items-center justify-between ${query.sort === v ? 'bg-hover' : ''}`}
            >
              {label}
              {query.sort === v && <Icon name="check" size={14} />}
            </button>
          ))}
        </Menu>
      </div>
      <QueryView query={courses}>
        {(page) => (
          <>
            <p className="text-[13px] font-semibold text-body" aria-live="polite">
              {t('count', { n: page.total })}
            </p>
            {page.items.length ? (
              <CardGrid>
                {page.items.map((x, i) => (
                  <div
                    // Re-keyed per filter/sort/page so the cards replay their entrance.
                    key={`${chip}-${query.sort}-${query.page}-${x.id}`}
                    className="flex animate-fade-in"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <CourseCard course={x} {...ownedProps(owned.get(x.id), x.slug)} />
                  </div>
                ))}
              </CardGrid>
            ) : (
              <EmptyState
                title={filtered ? t('zeroTitle') : t('emptyTitle')}
                body={filtered ? t('zeroBody') : t('emptyBody')}
                action={
                  filtered && (
                    <Button variant="primary" size="sm" onClick={() => router.replace(pathname)}>
                      {c('clearFilters')}
                    </Button>
                  )
                }
              />
            )}
            <Pager
              page={page.page}
              pageSize={page.pageSize}
              total={page.total}
              onPage={(p) => set('page', String(p))}
            />
          </>
        )}
      </QueryView>
    </div>
  )
}
