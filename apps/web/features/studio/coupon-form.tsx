'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useState } from 'react'
import type { Coupon, CouponInput } from '@/lib/api/endpoints/studio'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card, StatusBadge } from '@/components/ui/display'
import { SelectField, TextField, formValues } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'

const num = (v: string) => (v.trim() === '' ? undefined : Number(v))
/** Local date (Asia/Dhaka in the browser) at midnight → ISO; the API stores UTC. */
const day = (v: string) => (v ? new Date(`${v}T00:00:00+06:00`).toISOString() : undefined)

/** Coupon form (CA-03, A-06 platform coupons). A used coupon can only be paused or given a higher limit. */
export function CouponForm({ onCreate }: { onCreate: (c: CouponInput) => Promise<unknown> }) {
  const t = useTranslations('coupons')
  const errorMessage = useErrorMessage()
  const [key, setKey] = useState(0)
  const m = useMutation({
    mutationFn: onCreate,
    onSuccess: () => (setKey((k) => k + 1), toast.success(t('createdToast'))),
  })
  const f = fieldErrors(m.error)
  const err = (k: string) => (f[k] ? t('invalid') : null)
  return (
    <Card as="section">
      <h2 className="text-base">{t('formTitle')}</h2>
      <form
        key={key}
        className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault()
          const v = formValues(e)
          m.mutate({
            code: v.code.trim().toUpperCase(),
            discountType: v.discountType as 'PERCENT' | 'FIXED',
            discountValue: Number(v.discountValue),
            maxDiscountAmount: num(v.maxDiscountAmount),
            minOrderAmount: num(v.minOrderAmount),
            maxRedemptions: num(v.maxRedemptions),
            perUserLimit: num(v.perUserLimit),
            startsAt: day(v.startsAt),
            endsAt: day(v.endsAt),
            description: v.description.trim() || undefined,
          })
        }}
      >
        <TextField
          name="code"
          label={t('code')}
          placeholder="SUMMER15"
          required
          pattern="[A-Za-z0-9_\-]{3,40}"
          error={err('code')}
        />
        <SelectField
          name="discountType"
          label={t('type')}
          options={[
            ['PERCENT', t('percent')],
            ['FIXED', t('fixed')],
          ]}
        />
        <TextField
          name="discountValue"
          type="number"
          min={0.01}
          step="0.01"
          label={t('value')}
          required
          error={err('discountValue')}
        />
        <TextField
          name="maxDiscountAmount"
          type="number"
          min={0.01}
          step="0.01"
          label={t('maxDiscount')}
        />
        <TextField name="minOrderAmount" type="number" min={0} step="0.01" label={t('minOrder')} />
        <TextField name="maxRedemptions" type="number" min={1} label={t('limit')} />
        <TextField
          name="perUserLimit"
          type="number"
          min={1}
          label={t('perStudent')}
          defaultValue={1}
        />
        <TextField name="startsAt" type="date" label={t('starts')} />
        <TextField name="endsAt" type="date" label={t('ends')} error={err('endsAt')} />
        <TextField wrap="sm:col-span-3" name="description" label={t('note')} maxLength={500} />
        <p className="text-xs text-muted sm:col-span-3">{t('gatewayNote')}</p>
        {m.isError && !Object.keys(f).length && (
          <div className="sm:col-span-3">
            <Banner tone="error">{errorMessage(m.error)}</Banner>
          </div>
        )}
        <div>
          <Button type="submit" size="sm" variant="primary" pending={m.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

export function CouponTable({
  coupons,
  onToggle,
  onRaise,
  extraColumn,
}: {
  coupons: Coupon[]
  /** Left out when the person may not change coupons: the actions column disappears. */
  onToggle?: (c: Coupon) => void
  onRaise?: (c: Coupon) => void
  extraColumn?: { header: string; cell: (c: Coupon) => React.ReactNode }
}) {
  const t = useTranslations('coupons')
  const c = useTranslations('common')
  const fm = useFormat()
  return (
    <DataTable
      rows={coupons}
      rowKey={(x) => x.id}
      empty={<p className="text-sm text-muted">{t('none')}</p>}
      columns={[
        { key: 'code', header: t('code'), cell: (x) => <b>{x.code}</b> },
        ...(extraColumn ? [{ key: 'extra', ...extraColumn }] : []),
        {
          key: 'disc',
          header: t('discount'),
          cell: (x) =>
            x.discountType === 'PERCENT'
              ? `${Number(x.discountValue)}%`
              : fm.money(x.discountValue),
        },
        {
          key: 'uses',
          header: t('uses'),
          cell: (x) => `${x.activeRedemptions} / ${x.maxRedemptions ?? '∞'}`,
        },
        { key: 'per', header: t('perStudent'), cell: (x) => x.perUserLimit },
        {
          key: 'min',
          header: t('minOrder'),
          cell: (x) => (x.minOrderAmount ? fm.money(x.minOrderAmount) : c('none')),
        },
        { key: 'ends', header: t('ends'), cell: (x) => (x.endsAt ? fm.date(x.endsAt) : c('none')) },
        {
          key: 'status',
          header: t('status'),
          cell: (x) => <StatusBadge status={x.isActive ? 'ACTIVE' : 'PAUSED'} />,
        },
        ...(!onToggle && !onRaise
          ? []
          : [
              {
                key: 'act',
                header: '',
                cell: (x: Coupon) => (
                  <span className="flex gap-1.5">
                    {onToggle && (
                      <Button size="sm" onClick={() => onToggle(x)}>
                        {x.isActive ? t('pause') : t('resume')}
                      </Button>
                    )}
                    {onRaise && x.maxRedemptions != null && (
                      <Button size="sm" variant="ghost" onClick={() => onRaise(x)}>
                        {t('raise')}
                      </Button>
                    )}
                  </span>
                ),
              },
            ]),
      ]}
    />
  )
}
