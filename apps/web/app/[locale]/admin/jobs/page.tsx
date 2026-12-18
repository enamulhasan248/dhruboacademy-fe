'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { jobs, retryJob } from '@/lib/api/endpoints/admin'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card, Kpi, PageHeader } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-24: queue health, failed jobs + Retry, outbox backlog, last backup and ledger check. */
export default function JobsPage() {
  const t = useTranslations('admin.jobs')
  const c = useTranslations('common')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'jobs'], queryFn: jobs, refetchInterval: 30_000 })
  const show = (v: Record<string, unknown> | null) =>
    v
      ? Object.entries(v)
          .map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : String(x)}`)
          .join(' · ')
      : c('none')
  return (
    <>
      <PageHeader title={t('title')} />
      <QueryView query={q}>
        {(j) => (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi label={t('outboxPending')} value={f.number(j.outbox.pending)} />
              <Kpi label={t('backlog')} value={f.duration(j.outbox.backlogSeconds)} />
              <Kpi label={t('outboxFailed')} value={f.number(j.outbox.failed)} />
              <Kpi label={t('deadLetter')} value={f.number(j.deadLetter.length)} />
            </div>
            {j.outbox.backlogSeconds > 300 && <Banner tone="warning">{t('backlogWarn')}</Banner>}
            <DataTable
              rows={j.queues}
              rowKey={(x) => x.name}
              columns={[
                { key: 'n', header: t('queue'), cell: (x) => <b>{x.name}</b> },
                ...(['waiting', 'active', 'delayed', 'failed', 'completed'] as const).map((k) => ({
                  key: k,
                  header: t(`counts.${k}`),
                  numeric: true,
                  cell: (x: (typeof j.queues)[number]) => (
                    <span className={k === 'failed' && x.counts[k] ? 'font-bold text-error' : ''}>
                      {x.counts[k] ?? 0}
                    </span>
                  ),
                })),
              ]}
            />
            <h2 className="text-lg">{t('failedJobs')}</h2>
            <DataTable
              rows={j.deadLetter}
              rowKey={(x) => `${x.queue}-${x.id}`}
              empty={<p className="text-sm text-muted">{t('noFailed')}</p>}
              columns={[
                { key: 'q', header: t('queue'), cell: (x) => x.queue },
                { key: 'n', header: t('job'), cell: (x) => x.name },
                {
                  key: 'r',
                  header: t('reason'),
                  cell: (x) => <span className="text-xs">{x.failedReason}</span>,
                },
                { key: 'a', header: t('attempts'), numeric: true, cell: (x) => x.attemptsMade },
                {
                  key: 'w',
                  header: t('when'),
                  cell: (x) => (x.finishedOn ? f.dateTime(x.finishedOn) : c('none')),
                },
                {
                  key: 'x',
                  header: '',
                  cell: (x) => (
                    <Can perm="admin.jobs.retry">
                      <Button
                        size="sm"
                        onClick={() =>
                          retryJob(x.queue, x.id).then(
                            () => (
                              toast.success(t('retried')),
                              qc.invalidateQueries({ queryKey: ['admin', 'jobs'] })
                            ),
                            (e) => toast.error(errorMessage(e)),
                          )
                        }
                      >
                        {t('retry')}
                      </Button>
                    </Can>
                  ),
                },
              ]}
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <h2 className="text-base">{t('backup')}</h2>
                <p className="text-sm break-all">{show(j.lastBackup)}</p>
              </Card>
              <Card>
                <h2 className="text-base">{t('ledgerCheck')}</h2>
                <p className="text-sm break-all">{show(j.lastLedgerCheck)}</p>
              </Card>
            </div>
          </>
        )}
      </QueryView>
    </>
  )
}
