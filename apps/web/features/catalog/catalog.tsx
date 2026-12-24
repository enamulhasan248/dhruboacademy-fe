'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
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
import { PageHead } from '@/components/kit/sections'
import { useStill } from '@/features/site/sky'
import { Subjects, type SubjectFilter } from './subjects'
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
  const still = useStill()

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

  return (
    <div className="flex flex-col gap-10">
      <PageHead title={`${t('titleA')} ${t('titleB')} ${t('titleC')}`} sub={t('sub')}>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            replace({ q: q.trim() || null })
          }}
          className="flex w-full max-w-[620px] items-center gap-2 rounded-full bg-glass py-2 pr-2 pl-6 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ring"
        >
          <Icon name="search" size={20} className="text-muted" />
          <label htmlFor="catalog-q" className="sr-only">
            {t('searchLabel')}
          </label>
          <input
            id="catalog-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-[17px] text-ink outline-none placeholder:text-muted focus-visible:shadow-none!"
          />
          <Button type="submit" variant="primary">
            {t('explore')}
          </Button>
        </form>
      </PageHead>
      <Subjects label={c('all')} value={chip} onChange={pick} free />
      {!!tags.data?.length && (
        <div
          role="group"
          aria-label={t('popularTags')}
          className="-mt-4 flex flex-wrap justify-center gap-2"
        >
          {tags.data.slice(0, 12).map(({ tag }) => (
            <button
              key={tag}
              type="button"
              aria-pressed={query.tag === tag}
              onClick={() => replace({ tag: query.tag === tag ? null : tag })}
              className={`rounded-full px-3.5 py-1.5 text-[15px] font-medium ${query.tag === tag ? 'bg-cta text-white' : 'bg-chip text-body hover:bg-glow hover:text-ink'}`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
      {query.tag && (
        <div className="flex animate-fade-in items-center justify-between gap-3 glass py-3 pr-4 pl-5">
          <span className="flex items-center gap-2 text-[16px]">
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
                  {/* On another subject the courses that stay slide to their new places, so it is clear what left. */}
                  <AnimatePresence mode="popLayout" initial={false}>
                    {list.map((x) => (
                      <motion.div
                        key={x.id}
                        layout={still ? false : 'position'}
                        initial={{ opacity: 0, scale: still ? 1 : 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        transition={{ type: 'spring', duration: 0.55, bounce: 0.12 }}
                        className="flex"
                      >
                        <CourseCard course={x} {...ownedProps(owned.get(x.id), x.slug)} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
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
              <p className="text-center text-[15px] text-muted" aria-live="polite">
                {t('showing', { n: list.length, total: page.total })}
              </p>
            </>
          )
        }}
      </QueryView>
    </div>
  )
}
