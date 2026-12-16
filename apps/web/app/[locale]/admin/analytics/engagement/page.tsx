'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { engagement } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Card, PageHeader, Tag } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { LineChart } from '@/components/kit/charts'
import { PeriodPicker, usePeriod } from '@/features/admin/period'

/** W3-21: #9 weekly active students, #11 teacher activity, #12 search terms (zero-result first = missing courses). */
export default function EngagementPage() {
  const t = useTranslations('admin.engagement')
  const a = useTranslations('audit')
  const f = useFormat()
  const p = usePeriod()
  const q = useQuery({
    queryKey: ['admin', 'engagement', p.period],
    queryFn: () => engagement(p.period),
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <PeriodPicker p={p} />
      <QueryView query={q}>
        {(e) => (
          <>
            <Card>
              <h2 className="text-base">{t('weekly')}</h2>
              <LineChart
                label={t('weekly')}
                points={e.weeklyActiveStudents.map((w) => ({ x: w.weekStarting, y: w.students }))}
                empty={t('noData')}
              />
            </Card>
            <h2 className="text-lg">{t('teachers')}</h2>
            <DataTable
              rows={e.teacherActivity}
              rowKey={(x) => x.teacherId}
              empty={<p className="text-sm text-muted">{t('noData')}</p>}
              columns={[
                { key: 'n', header: t('teacher'), cell: (x) => x.fullName ?? x.teacherId },
                {
                  key: 'a',
                  header: t('actions'),
                  cell: (x) => (
                    <span className="flex flex-wrap gap-1.5">
                      {Object.entries(x.actions).map(([k, n]) => (
                        <Tag
                          key={k}
                        >{`${a.has(k as 'COURSE_CREATED') ? a(k as 'COURSE_CREATED') : k}: ${n}`}</Tag>
                      ))}
                    </span>
                  ),
                },
              ]}
            />
            <h2 className="text-lg">{t('search')}</h2>
            <DataTable
              rows={e.searchTerms}
              rowKey={(x) => x.term}
              empty={<p className="text-sm text-muted">{t('noData')}</p>}
              columns={[
                { key: 't', header: t('term'), cell: (x) => <b>{x.term}</b> },
                {
                  key: 's',
                  header: t('searches'),
                  numeric: true,
                  cell: (x) => f.number(x.searches),
                },
                {
                  key: 'z',
                  header: t('zero'),
                  numeric: true,
                  cell: (x) =>
                    x.zeroResultSearches ? <Tag color="bg-orange">{x.zeroResultSearches}</Tag> : 0,
                },
                { key: 'r', header: t('avgResults'), numeric: true, cell: (x) => x.avgResults },
              ]}
            />
          </>
        )}
      </QueryView>
    </>
  )
}
