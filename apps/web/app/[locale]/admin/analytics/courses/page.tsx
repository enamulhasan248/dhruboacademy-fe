'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { adminCourses, courseReport } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Card, PageHeader } from '@/components/ui/display'
import { SelectField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { Bars } from '@/components/kit/charts'
import { plainText } from '@/components/kit/rich-text'
import { PeriodPicker, usePeriod } from '@/features/admin/period'
import type { RichText } from '@/lib/api/types'

/** W3-19: #2 time on course page, #3 funnel view → paid, #7 completion by chapter, #8 quiz pass rate + most failed. */
export default function CoursePerformancePage() {
  const t = useTranslations('admin.coursePerf')
  const c = useTranslations('common')
  const f = useFormat()
  const p = usePeriod()
  const [courseId, setCourseId] = useState('')
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
  })
  const q = useQuery({
    queryKey: ['admin', 'courseReport', p.period, courseId],
    queryFn: () => courseReport({ ...p.period, courseId: courseId || undefined }),
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="flex flex-wrap items-end gap-4">
        <PeriodPicker p={p} />
        <SelectField
          wrap="w-72"
          label={t('course')}
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          options={[
            ['', c('all')],
            ...(courses.data?.items ?? []).map((x) => [x.id, x.title] as const),
          ]}
        />
      </div>
      <QueryView query={q}>
        {(r) => (
          <>
            <DataTable
              rows={r.courses}
              rowKey={(x) => x.courseId}
              empty={<p className="text-sm text-muted">{t('noData')}</p>}
              columns={[
                { key: 't', header: t('course'), cell: (x) => x.title ?? x.courseId },
                {
                  key: 'pv',
                  header: t('pageViews'),
                  numeric: true,
                  cell: (x) => f.number(x.timeOnPage.pageViews),
                },
                {
                  key: 'tm',
                  header: t('avgTime'),
                  numeric: true,
                  cell: (x) => f.duration(x.timeOnPage.avgEngagedSeconds),
                },
                {
                  key: 'v',
                  header: t('views'),
                  numeric: true,
                  cell: (x) => f.number(x.funnel.views),
                },
                {
                  key: 's',
                  header: t('signups'),
                  numeric: true,
                  cell: (x) => f.number(x.funnel.signups),
                },
                {
                  key: 'c',
                  header: t('checkouts'),
                  numeric: true,
                  cell: (x) => f.number(x.funnel.checkouts),
                },
                {
                  key: 'p',
                  header: t('paid'),
                  numeric: true,
                  cell: (x) => f.number(x.funnel.paid),
                },
                {
                  key: 'r',
                  header: t('viewToPaid'),
                  numeric: true,
                  cell: (x) => f.percent(x.funnel.viewToPaidRate),
                },
              ]}
            />
            {r.chapters && (
              <Card>
                <h2 className="text-base">{t('chapters')}</h2>
                <Bars
                  empty={t('noData')}
                  max={100}
                  items={r.chapters.map((ch) => ({
                    label: ch.title,
                    value: ch.completionRate,
                    display: t('chapterLine', {
                      done: f.percent(ch.completionRate),
                      drop: f.percent(ch.dropOffRate),
                    }),
                  }))}
                />
              </Card>
            )}
            {r.quiz && (
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                <Card>
                  <h2 className="text-base">{t('quizzes')}</h2>
                  <Bars
                    empty={t('noData')}
                    max={100}
                    items={r.quiz.quizzes.map((x) => ({
                      label: x.title,
                      value: x.passRate,
                      display: `${f.percent(x.passRate)} · ${x.attempts}`,
                    }))}
                  />
                </Card>
                <Card>
                  <h2 className="text-base">{t('failed')}</h2>
                  <Bars
                    empty={t('noData')}
                    max={100}
                    items={r.quiz.mostFailedQuestions.map((x) => ({
                      label: plainText(x.prompt as RichText),
                      value: x.wrongRate,
                      display: `${f.percent(x.wrongRate)} · ${x.answered}`,
                    }))}
                  />
                </Card>
              </div>
            )}
            {!courseId && <p className="text-[13px] text-muted">{t('pickCourse')}</p>}
          </>
        )}
      </QueryView>
    </>
  )
}
