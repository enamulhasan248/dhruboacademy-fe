'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { listCourses, listHashtags } from '@/lib/api/endpoints/catalog'
import type { CourseQuery } from '@/lib/api/types'
import { subjectOf, SUBJECTS, type SubjectId } from '@/lib/subjects'
import { usePathname, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { Kicker } from '@/components/kit/sections'
import { SubjectChips, type SubjectFilter } from './subject-chips'
import { ownedProps, useOwned } from './use-owned'

// shortcut: subject is filtered in the browser over one page (launch catalog ≤ 100 courses); move it
// to the API query when courses get a subject column.
const PAGE_SIZE = 100

/** W1-02 Courses board: search, subject chips and page live in the URL (shareable, back button works). */
export function Catalog() {
  const t = useTranslations('catalog')
  const c = useTranslations('common')
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const owned = useOwned()

  const subjectParam = sp.get('subject')
  const subject = SUBJECTS.some((s) => s.id === subjectParam) ? (subjectParam as SubjectId) : null
  const query: CourseQuery = {
    q: sp.get('q') || undefined,
    price: sp.get('price') === 'free' ? 'free' : undefined,
    teacherId: sp.get('teacher') || undefined,
    tag: sp.get('tag') || undefined,
    page: Number(sp.get('page')) || 1,
    pageSize: PAGE_SIZE,
  }
  const [q, setQ] = useState(query.q ?? '')
  const replace = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false })
  }
  const chip: SubjectFilter = query.price === 'free' ? 'free' : (subject ?? 'all')
  const pick = (f: SubjectFilter) =>
    replace(
      f === 'free'
        ? { price: 'free', subject: null }
        : { price: null, subject: f === 'all' ? null : f },
    )
  const courses = useQuery({
    queryKey: ['catalog', 'courses', query],
    queryFn: () => listCourses(query),
    placeholderData: keepPreviousData,
  })
  const tags = useQuery({
    queryKey: ['catalog', 'hashtags'],
    queryFn: listHashtags,
    staleTime: 300_000,
  })
  const filtered = !!(query.q || query.price || query.teacherId || query.tag || subject)

  const search = (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        replace({ q: q.trim() || null })
      }}
      className="flex w-full max-w-[560px] items-center gap-2 glass rounded-[14px]! py-[5px] pr-[5px] pl-4 dark:max-w-[380px] dark:rounded-[10px]! dark:py-1 dark:pl-3.5"
    >
      <Icon name="search" size={18} className="text-muted" />
      <label htmlFor="catalog-q" className="sr-only">
        {t('searchLabel')}
      </label>
      <input
        id="catalog-q"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('searchPlaceholder')}
        className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-[14px] text-ink outline-none placeholder:text-muted focus-visible:shadow-none!"
      />
      <Button type="submit" size="sm" className="rounded-[10px]! dark:hidden">
        {t('explore')}
      </Button>
    </form>
  )

  return (
    <div className="flex flex-col gap-6">
      {/* Light: centred hub heading over the search. Dark: kicker + heading left, search right. */}
      <div className="flex flex-col items-center gap-3.5 text-center dark:hidden">
        <span className="rounded-full border border-glass-edge bg-chip px-3 py-[5px] text-xs font-medium">
          {t('hub')}
        </span>
        <h1 className="text-[30px] sm:text-[44px]">
          {t('titleA')}{' '}
          <span className="bg-[linear-gradient(90deg,#4f46e5,#8b5cf6)] bg-clip-text text-transparent">
            {t('titleB')}
          </span>{' '}
          {t('titleC')}
        </h1>
        <p className="text-base text-body">{t('sub')}</p>
        {search}
      </div>
      <div className="hidden flex-wrap items-end justify-between gap-5 dark:flex">
        <div className="flex flex-col gap-3">
          <Kicker>{t('kicker')}</Kicker>
          <h1 className="text-[30px] sm:text-[42px]">
            {t('titleA')} {t('titleB')} <span className="text-highlight">{t('titleC')}</span>
          </h1>
        </div>
        {search}
      </div>
      <SubjectChips
        value={chip}
        onChange={pick}
        icons
        free
        className="dark:justify-start dark:[&_svg]:hidden"
      />
      {!!tags.data?.length && (
        <div className="flex flex-wrap items-center justify-center gap-2 dark:justify-start">
          <span className="text-xs font-semibold text-muted">{t('popularTags')}</span>
          {tags.data.slice(0, 12).map(({ tag }) => (
            <button
              key={tag}
              type="button"
              aria-pressed={query.tag === tag}
              onClick={() => replace({ tag: query.tag === tag ? null : tag })}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${query.tag === tag ? 'border-transparent bg-cta text-white' : 'border-line bg-chip text-accent hover:bg-hover'}`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
      {query.tag && (
        <div className="flex animate-fade-in items-center justify-between gap-3 glass rounded-[14px]! py-2.5 pr-3 pl-4 shadow-none!">
          <span className="flex items-center gap-2 text-[13px]">
            <Icon name="search" size={16} />
            {t.rich('taggedWith', { tag: query.tag, b: (x) => <b>#{x}</b> })}
          </span>
          <Button size="sm" variant="ghost" onClick={() => replace({ tag: null })}>
            {t('clearTag')}
          </Button>
        </div>
      )}
      <QueryView query={courses}>
        {(page) => {
          const list = subject
            ? page.items.filter((x) => subjectOf(x.title) === subject)
            : page.items
          return (
            <>
              {list.length ? (
                <CardGrid>
                  {list.map((x, i) => (
                    <div
                      // Re-keyed per filter so the cards replay their entrance.
                      key={`${chip}-${query.q}-${query.tag}-${query.page}-${x.id}`}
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
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setQ('')
                          router.replace(pathname)
                        }}
                      >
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
                onPage={(p) => replace({ page: String(p) })}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-2">
                <span
                  className="rounded-full border border-glass-edge bg-chip px-2.5 py-[3px] text-xs font-medium"
                  aria-live="polite"
                >
                  {t('showing', { n: list.length, total: page.total })}
                </span>
                <span className="text-xs text-muted">{t('footnote')}</span>
              </div>
            </>
          )
        }}
      </QueryView>
    </div>
  )
}
