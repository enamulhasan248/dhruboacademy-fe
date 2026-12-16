'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { myEarnings } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Kpi, PageHeader, StatusBadge } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { PageBody } from '@/components/kit/sections'

/** W2-19 (NEW): shares per course, earned, paid out, balance, payouts (manual, by the platform). */
export default function EarningsPage() {
  const t = useTranslations('studio.earnings')
  const c = useTranslations('common')
  const f = useFormat()
  const q = useQuery({ queryKey: ['studio', 'earnings'], queryFn: myEarnings })
  return (
    <PageBody>
      <PageHeader title={t('title')} sub={t('sub')} />
      <QueryView query={q}>
        {(e) => {
          const byCourse = new Map<string, { title: string; earned: number; share: string }>()
          for (const s of e.shares.filter((x) => !x.effectiveTo))
            // the current rate per course
            byCourse.set(s.courseId, { title: s.courseTitle, earned: 0, share: s.sharePercent })
          for (const x of e.earnings) {
            const row = byCourse.get(x.courseId) ?? {
              title: x.courseTitle,
              earned: 0,
              share: x.sharePercent ?? '—',
            }
            row.earned += Number(x.amount)
            byCourse.set(x.courseId, row)
          }
          return (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Kpi label={t('earned')} value={f.money(e.earned)} />
                <Kpi label={t('paidOut')} value={f.money(e.paidOut)} />
                <Kpi label={t('balance')} value={f.money(e.balance)} />
              </div>
              <h2 className="text-lg sm:text-[22px]">{t('perCourse')}</h2>
              <DataTable
                rows={[...byCourse.entries()]}
                rowKey={([k]) => k}
                empty={<p className="text-sm text-muted">{t('noShares')}</p>}
                columns={[
                  { key: 'c', header: t('course'), cell: ([, v]) => v.title },
                  {
                    key: 's',
                    header: t('share'),
                    numeric: true,
                    cell: ([, v]) => (v.share === '—' ? v.share : `${Number(v.share)}%`),
                  },
                  {
                    key: 'e',
                    header: t('earned'),
                    numeric: true,
                    cell: ([, v]) => f.money(v.earned),
                  },
                ]}
              />
              <h2 className="text-lg sm:text-[22px]">{t('payouts')}</h2>
              <DataTable
                rows={e.payouts}
                rowKey={(p) => p.id}
                empty={<p className="text-sm text-muted">{t('noPayouts')}</p>}
                columns={[
                  { key: 'd', header: t('date'), cell: (p) => f.date(p.paidAt) },
                  { key: 'a', header: t('amount'), numeric: true, cell: (p) => f.money(p.amount) },
                  {
                    key: 'm',
                    header: t('method'),
                    cell: (p) => t(`methods.${p.method}` as 'methods.CASH'),
                  },
                  { key: 'r', header: t('reference'), cell: (p) => p.reference ?? c('none') },
                  { key: 's', header: t('status'), cell: (p) => <StatusBadge status={p.status} /> },
                ]}
              />
              <h2 className="text-lg sm:text-[22px]">{t('entries')}</h2>
              <DataTable
                rows={e.earnings.slice(0, 50)}
                rowKey={(x) => x.id}
                empty={<p className="text-sm text-muted">{t('noEntries')}</p>}
                columns={[
                  { key: 'd', header: t('date'), cell: (x) => f.date(x.createdAt) },
                  { key: 'c', header: t('course'), cell: (x) => x.courseTitle },
                  {
                    key: 't',
                    header: t('type'),
                    cell: (x) => t(`types.${x.entryType}` as 'types.SALE'),
                  },
                  { key: 'a', header: t('amount'), numeric: true, cell: (x) => f.money(x.amount) },
                ]}
              />
            </>
          )
        }}
      </QueryView>
    </PageBody>
  )
}
