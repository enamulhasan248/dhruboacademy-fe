'use client'

import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useRef, useState } from 'react'
import { newIdempotencyKey } from '@/lib/api/client'
import {
  adjustEarning,
  balances,
  cancelPayout,
  recordPayout,
  teacherMoney,
} from '@/lib/api/endpoints/admin'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card, Kpi, PageHeader, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField, TextField, formValues } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

const METHODS = ['BKASH', 'BANK_TRANSFER', 'NAGAD', 'ROCKET', 'CASH', 'OTHER'] as const

/** W3-15: teacher balances; per teacher: shares, earnings, payouts; record / cancel payout; adjustment. */
export default function PayoutsPage() {
  const t = useTranslations('admin.payouts')
  const f = useFormat()
  const [teacher, setTeacher] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['admin', 'balances'], queryFn: balances })
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <QueryView query={q}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(r) => r.teacherId}
            empty={<p className="text-sm text-muted">{t('none')}</p>}
            columns={[
              {
                key: 'n',
                header: t('teacher'),
                cell: (r) => (
                  <button
                    type="button"
                    className="font-bold text-link underline"
                    onClick={() => setTeacher(r.teacherId)}
                  >
                    {r.fullName}
                  </button>
                ),
              },
              { key: 'e', header: t('earned'), numeric: true, cell: (r) => f.money(r.earned) },
              { key: 'p', header: t('paidOut'), numeric: true, cell: (r) => f.money(r.paidOut) },
              {
                key: 'b',
                header: t('balance'),
                numeric: true,
                cell: (r) => <b>{f.money(r.balance)}</b>,
              },
            ]}
          />
        )}
      </QueryView>
      {teacher && <TeacherMoney key={teacher} id={teacher} />}
    </>
  )
}

function TeacherMoney({ id }: { id: string }) {
  const t = useTranslations('admin.payouts')
  const e = useTranslations('studio.earnings')
  const c = useTranslations('common')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const key = useRef<string | null>(null)
  const [cancel, setCancel] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['admin', 'teacherMoney', id], queryFn: () => teacherMoney(id) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const pay = useMutation({
    mutationFn: (v: Record<string, string>) => {
      key.current ??= newIdempotencyKey()
      return recordPayout(
        {
          teacherId: id,
          amount: Number(v.amount),
          method: v.method,
          reference: v.reference || undefined,
          note: v.note || undefined,
        },
        key.current,
      )
    },
    onSuccess: () => ((key.current = null), toast.success(t('recorded')), refresh()),
    onError: () => (key.current = null),
  })
  const adjust = useMutation({
    mutationFn: (v: Record<string, string>) =>
      adjustEarning({
        teacherId: id,
        courseId: v.courseId,
        amount: Number(v.amount),
        note: v.note,
      }),
    onSuccess: () => (toast.success(t('adjusted')), refresh()),
  })
  return (
    <QueryView query={q}>
      {(m) => (
        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            <Kpi label={t('earned')} value={f.money(m.earned)} />
            <Kpi label={t('paidOut')} value={f.money(m.paidOut)} />
            <Kpi label={t('balance')} value={f.money(m.balance)} />
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Can perm="admin.payouts.record">
              <Card as="section">
                <h2 className="text-base">{t('record')}</h2>
                <form
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    pay.mutate(formValues(ev))
                  }}
                >
                  <TextField
                    name="amount"
                    type="number"
                    min={0.01}
                    max={Number(m.balance)}
                    step="0.01"
                    label={t('amount')}
                    required
                  />
                  <SelectField
                    name="method"
                    label={t('method')}
                    options={METHODS.map((x) => [x, e(`methods.${x}`)] as const)}
                  />
                  <TextField name="reference" label={t('reference')} maxLength={150} />
                  <TextField name="note" label={t('note')} maxLength={500} />
                  {pay.isError && (
                    <div className="sm:col-span-2">
                      <Banner tone="error">{errorMessage(pay.error)}</Banner>
                    </div>
                  )}
                  <div>
                    <Button type="submit" variant="primary" pending={pay.isPending}>
                      {t('recordButton')}
                    </Button>
                  </div>
                </form>
              </Card>
            </Can>
            <Can perm="admin.payouts.adjust">
              <Card as="section">
                <h2 className="text-base">{t('adjust')}</h2>
                <form
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    adjust.mutate(formValues(ev))
                  }}
                >
                  <SelectField
                    name="courseId"
                    label={t('course')}
                    options={[
                      ...new Map(m.shares.map((s) => [s.courseId, s.courseTitle])).entries(),
                    ]}
                  />
                  <TextField
                    name="amount"
                    type="number"
                    step="0.01"
                    label={t('adjustAmount')}
                    hint={t('adjustHint')}
                    required
                  />
                  <TextField
                    wrap="sm:col-span-2"
                    name="note"
                    label={t('note')}
                    required
                    maxLength={500}
                  />
                  {adjust.isError && (
                    <div className="sm:col-span-2">
                      <Banner tone="error">{errorMessage(adjust.error)}</Banner>
                    </div>
                  )}
                  <div>
                    <Button type="submit" pending={adjust.isPending}>
                      {t('adjustButton')}
                    </Button>
                  </div>
                </form>
              </Card>
            </Can>
          </div>
          <h2 className="text-lg">{t('payouts')}</h2>
          <DataTable
            rows={m.payouts}
            rowKey={(p) => p.id}
            empty={<p className="text-sm text-muted">{e('noPayouts')}</p>}
            columns={[
              { key: 'd', header: e('date'), cell: (p) => f.date(p.paidAt) },
              { key: 'a', header: e('amount'), numeric: true, cell: (p) => f.money(p.amount) },
              { key: 'm', header: e('method'), cell: (p) => e(`methods.${p.method as 'CASH'}`) },
              { key: 'r', header: e('reference'), cell: (p) => p.reference ?? c('none') },
              { key: 's', header: e('status'), cell: (p) => <StatusBadge status={p.status} /> },
              {
                key: 'x',
                header: '',
                cell: (p) =>
                  p.status === 'PAID' && (
                    <Can perm="admin.payouts.cancel">
                      <Button size="sm" variant="ghost" onClick={() => setCancel(p.id)}>
                        {c('cancel')}
                      </Button>
                    </Can>
                  ),
              },
            ]}
          />
          <ConfirmDialog
            open={!!cancel}
            danger
            reason
            onClose={() => setCancel(null)}
            title={t('cancelTitle')}
            onConfirm={async (reason) => (await cancelPayout(cancel!, reason), refresh())}
          />
        </section>
      )}
    </QueryView>
  )
}
