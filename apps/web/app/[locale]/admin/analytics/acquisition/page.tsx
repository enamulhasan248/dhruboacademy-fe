'use client'

import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { acquisition, adSpend, addAdSpend, deleteAdSpend } from '@/lib/api/endpoints/admin'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card, PageHeader } from '@/components/ui/display'
import { SelectField, TextField, formValues } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { LineChart } from '@/components/kit/charts'
import { PeriodPicker, dhakaDay, usePeriod } from '@/features/admin/period'

const CHANNELS = [
  'FACEBOOK',
  'INSTAGRAM',
  'YOUTUBE',
  'TIKTOK',
  'GOOGLE_ADS',
  'LINKEDIN',
  'EMAIL',
  'REFERRAL',
  'ORGANIC_SEARCH',
  'DIRECT',
  'OTHER',
] as const

/** W3-18: #1 visits and signups by source, #5 cost per acquisition with ad spend entry. Untagged = Direct. */
export default function AcquisitionPage() {
  const t = useTranslations('admin.acquisition')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const p = usePeriod()
  const q = useQuery({
    queryKey: ['admin', 'acquisition', p.period],
    queryFn: () => acquisition(p.period),
  })
  const spend = useQuery({
    queryKey: ['admin', 'adSpend', p.period],
    queryFn: () => adSpend(p.period),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const add = useMutation({
    mutationFn: (v: Record<string, string>) =>
      addAdSpend({
        spendDate: v.spendDate,
        channel: v.channel,
        campaign: v.campaign || undefined,
        amount: Number(v.amount),
        note: v.note || undefined,
      }),
    onSuccess: () => (toast.success(t('saved')), refresh()),
  })
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <PeriodPicker p={p} />
      <QueryView query={q}>
        {(a) => (
          <>
            <LineChart
              label={t('visitsByDay')}
              points={a.byDay.map((d) => ({ x: d.day, y: d.visits }))}
              empty={t('noData')}
            />
            <DataTable
              rows={a.bySource}
              rowKey={(r) => `${r.channel}|${r.campaign}`}
              empty={<p className="text-sm text-muted">{t('noData')}</p>}
              columns={[
                { key: 'c', header: t('source'), cell: (r) => <b>{r.channel}</b> },
                { key: 'cp', header: t('campaign'), cell: (r) => r.campaign || '—' },
                { key: 'v', header: t('visits'), numeric: true, cell: (r) => f.number(r.visits) },
                { key: 's', header: t('signups'), numeric: true, cell: (r) => f.number(r.signups) },
                {
                  key: 'sr',
                  header: t('signupRate'),
                  numeric: true,
                  cell: (r) => f.percent(r.signupRate),
                },
                { key: 'p', header: t('paid'), numeric: true, cell: (r) => f.number(r.paidOrders) },
                {
                  key: 'rev',
                  header: t('revenue'),
                  numeric: true,
                  cell: (r) => f.money(r.revenue),
                },
                { key: 'sp', header: t('spend'), numeric: true, cell: (r) => f.money(r.adSpend) },
                {
                  key: 'cpa',
                  header: t('cpa'),
                  numeric: true,
                  cell: (r) => (r.costPerAcquisition ? f.money(r.costPerAcquisition) : '—'),
                },
              ]}
            />
          </>
        )}
      </QueryView>
      <Can perm="admin.acquisition.adSpend">
        <Card as="section">
          <h2 className="text-base">{t('spendTitle')}</h2>
          <form
            className="grid grid-cols-1 items-end gap-3 sm:grid-cols-5"
            onSubmit={(e) => {
              e.preventDefault()
              add.mutate(formValues(e))
            }}
          >
            <TextField
              name="spendDate"
              type="date"
              label={t('date')}
              defaultValue={dhakaDay(new Date())}
              required
            />
            <SelectField
              name="channel"
              label={t('source')}
              options={CHANNELS.map((x) => [x, x] as const)}
            />
            <TextField name="campaign" label={t('campaign')} maxLength={150} />
            <TextField
              name="amount"
              type="number"
              min={0}
              step="0.01"
              label={t('amount')}
              required
            />
            <Button type="submit" variant="primary" pending={add.isPending}>
              {t('add')}
            </Button>
          </form>
          {add.isError && <Banner tone="error">{errorMessage(add.error)}</Banner>}
          <QueryView query={spend}>
            {(rows) => (
              <DataTable
                rows={rows}
                rowKey={(r) => r.id}
                empty={<p className="text-sm text-muted">{t('noSpend')}</p>}
                columns={[
                  { key: 'd', header: t('date'), cell: (r) => r.spendDate },
                  { key: 'c', header: t('source'), cell: (r) => r.channel },
                  { key: 'cp', header: t('campaign'), cell: (r) => r.campaign || '—' },
                  { key: 'a', header: t('amount'), numeric: true, cell: (r) => f.money(r.amount) },
                  {
                    key: 'x',
                    header: '',
                    cell: (r) => (
                      <Can perm="admin.acquisition.adSpend">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            deleteAdSpend(r.id).then(() => (toast.success(t('removed')), refresh()))
                          }
                        >
                          {t('remove')}
                        </Button>
                      </Can>
                    ),
                  },
                ]}
              />
            )}
          </QueryView>
        </Card>
      </Can>
    </>
  )
}
