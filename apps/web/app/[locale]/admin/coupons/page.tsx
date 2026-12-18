'use client'

import { useCan } from '@/lib/auth/use-can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  adminCourses,
  adminCoupons,
  createAdminCoupon,
  updateAdminCoupon,
} from '@/lib/api/endpoints/admin'
import type { Coupon } from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { PageHeader } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField, TextField } from '@/components/ui/form'
import { Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { CouponForm, CouponTable } from '@/features/studio/coupon-form'

/** W3-13: all coupons; platform-wide or any-course coupons; pause / resume / raise limit. */
export default function AdminCouponsPage() {
  const t = useTranslations('admin.coupons')
  const k = useTranslations('coupons')
  const c = useTranslations('common')
  const { can } = useCan()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [filter, setFilter] = useState('')
  const [target, setTarget] = useState('')
  const [page, setPage] = useState(1)
  const [raise, setRaise] = useState<Coupon | null>(null)
  const [limit, setLimit] = useState('')
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
  })
  const q = useQuery({
    queryKey: ['admin', 'coupons', { filter, page }],
    queryFn: () => adminCoupons({ courseId: filter || undefined, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] })
  const titleOf = (id: string | null) =>
    id ? (courses.data?.items.find((x) => x.id === id)?.title ?? '…') : k('platformWide')
  const options = (courses.data?.items ?? []).map((x) => [x.id, x.title] as const)
  return (
    <>
      <PageHeader title={t('title')} />
      <SelectField
        wrap="w-64"
        label={k('course')}
        value={filter}
        onChange={(e) => (setFilter(e.target.value), setPage(1))}
        options={[['', c('all')], ['platform', k('platformWide')], ...options]}
      />
      <QueryView query={q}>
        {(p) => (
          <>
            <CouponTable
              coupons={p.items}
              extraColumn={{ header: k('course'), cell: (x) => titleOf(x.courseId) }}
              onToggle={
                can('admin.coupons.update')
                  ? (x) =>
                      updateAdminCoupon(x.id, { isActive: !x.isActive }).then(
                        () => (
                          toast.success(k(x.isActive ? 'pausedToast' : 'resumedToast')),
                          refresh()
                        ),
                        (e) => toast.error(errorMessage(e)),
                      )
                  : undefined
              }
              onRaise={
                can('admin.coupons.update')
                  ? (x) => (setRaise(x), setLimit(String((x.maxRedemptions ?? 0) + 10)))
                  : undefined
              }
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
      {can('admin.coupons.create') && (
        <>
          <SelectField
            wrap="w-64"
            label={t('createFor')}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            options={[['', k('platformWide')], ...options]}
          />
          <CouponForm
            onCreate={async (x) => (
              await createAdminCoupon({ ...x, courseId: target || null }),
              refresh()
            )}
          />
        </>
      )}
      <ConfirmDialog
        open={!!raise}
        onClose={() => setRaise(null)}
        title={t('raiseTitle', { code: raise?.code ?? '' })}
        onConfirm={async () => (
          await updateAdminCoupon(raise!.id, { maxRedemptions: Number(limit) }),
          refresh()
        )}
      >
        <TextField
          type="number"
          min={1}
          label={t('newLimit')}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
      </ConfirmDialog>
    </>
  )
}
