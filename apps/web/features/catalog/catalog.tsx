'use client'

import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useId, useRef, useState } from 'react'
import { listCourses } from '@/lib/api/endpoints/catalog'
import type { CourseSummary } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/display'
import { SelectField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard } from '@/components/kit/course-bits'
import { PageHead } from '@/components/kit/sections'
import { useStill } from '@/features/site/sky'
import {
  filterCourses,
  knownFilters,
  NO_FILTERS,
  optionsFor,
  parseFilters,
  withFilters,
  type Filters,
  type Sort,
} from './course-filters'
import { FilterChips, FilterPanel, SearchBox } from './filter-panel'
import { ownedProps, useOwned } from './use-owned'

// shortcut: every course is loaded and filtered in the browser; move to the API past a few hundred courses.
async function allCourses(): Promise<CourseSummary[]> {
  const pageSize = 100
  const first = await listCourses({ pageSize })
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.total / pageSize) - 1 }, (_, i) =>
      listCourses({ page: i + 2, pageSize }),
    ),
  )
  return [first, ...rest].flatMap((p) => p.items)
}

/** W1-02 Courses: filters beside the courses (a sheet on phones). They live in the address, so a link keeps them. */
export function Catalog() {
  const t = useTranslations('catalog')
  const courses = useQuery({ queryKey: ['catalog', 'courses', 'all'], queryFn: allCourses })
  return (
    <div className="flex flex-col gap-10">
      <PageHead title={`${t('titleA')} ${t('titleB')} ${t('titleC')}`} sub={t('sub')} />
      <QueryView query={courses}>
        {(all) =>
          all.length ? (
            <Board all={all} />
          ) : (
            <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
          )
        }
      </QueryView>
    </div>
  )
}

/**
 * The filters in the address. A change shows at once and the address follows: drawn with the router it would run the
 * page fade of a navigation, on phones over the open sheet.
 */
function useFilters() {
  const address = useSearchParams().toString()
  // What the router showed at the first change, then every address written since, until it shows the last one.
  // Any other address came from a link and wins.
  const [ahead, setAhead] = useState<string[]>([])
  if (ahead.length && (address === ahead.at(-1) || !ahead.includes(address))) setAhead([])
  const set = (patch: Partial<Filters>) => {
    // From the address itself: a second change can come before the first one is drawn.
    const next = withFilters(new URLSearchParams(window.location.search), patch)
    setAhead((a) => [...(a.length ? a : [address]), next.slice(1)])
    window.history.replaceState(null, '', window.location.pathname + next)
  }
  return [parseFilters(new URLSearchParams(ahead.at(-1) ?? address)), set] as const
}

function Board({ all }: { all: CourseSummary[] }) {
  const t = useTranslations('catalog')
  const c = useTranslations('common')
  const owned = useOwned()
  const still = useStill()
  const [asked, setFilters] = useFilters()
  const filters = knownFilters(asked, all)
  const list = filterCourses(all, filters)
  const options = optionsFor(all, filters)
  const active =
    filters.subject.length +
    filters.teacher.length +
    filters.has.length +
    filters.tag.length +
    (filters.price ? 1 : 0)
  const heading = useId()
  const [sheet, setSheet] = useState(false)
  const results = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLParagraphElement>(null)

  const change = (patch: Partial<Filters>) => {
    setFilters(patch)
    const el = results.current!
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView()
  }
  /** For buttons that disappear once used: focus moves to the new count instead of getting lost. */
  const remove = (patch: Partial<Filters>) => {
    change(patch)
    count.current!.focus({ preventScroll: true })
  }
  const sorts: [Sort, string][] = [
    ['newest', t('newest')],
    ['price_asc', t('priceLow')],
    ['price_desc', t('priceHigh')],
    ['students', t('students')],
  ]

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
      <aside
        aria-labelledby={heading}
        className="sticky top-[calc(var(--bar)+8px)] hidden max-h-[calc(100dvh-var(--bar)-24px)] flex-col gap-6 overflow-y-auto overscroll-contain glass p-6 lg:flex"
      >
        <h2 id={heading} className="text-xl">
          {t('filters')}
        </h2>
        <SearchBox value={filters.q} onChange={(q) => change({ q })} />
        <FilterPanel filters={filters} options={options} onChange={change} />
      </aside>
      <div ref={results} className="flex min-w-0 scroll-mt-[calc(var(--bar)+8px)] flex-col gap-6">
        <div className="flex items-center gap-3 lg:hidden">
          <SearchBox value={filters.q} onChange={(q) => change({ q })} />
          <Button onClick={() => setSheet(true)} className="shrink-0">
            {t('filters')}
            {active > 0 && ` (${active})`}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p ref={count} role="status" tabIndex={-1} className="text-lg font-semibold">
            {t('count', { n: list.length })}
          </p>
          <SelectField
            aria-label={t('sortBy')}
            value={filters.sort}
            onChange={(e) => change({ sort: e.target.value as Sort })}
            options={sorts}
          />
        </div>
        <FilterChips filters={filters} options={options} onChange={remove} />
        {list.length ? (
          <CardGrid panel>
            {/* The courses that stay slide to their new places, so it is clear what left. */}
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
            title={t('zeroTitle')}
            body={t('zeroBody')}
            action={
              <Button variant="primary" size="sm" onClick={() => remove(NO_FILTERS)}>
                {c('clearFilters')}
              </Button>
            }
          />
        )}
      </div>
      <Dialog
        sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title={t('filters')}
        actions={
          <>
            <Button variant="primary" onClick={() => setSheet(false)}>
              {/* The count on the page is out of reach while the sheet is open. */}
              <span aria-live="polite">{t('showCourses', { n: list.length })}</span>
            </Button>
            <Button variant="ghost" onClick={() => change({ ...NO_FILTERS, q: filters.q })}>
              {t('clearAll')}
            </Button>
          </>
        }
      >
        <FilterPanel filters={filters} options={options} onChange={change} />
      </Dialog>
    </div>
  )
}
