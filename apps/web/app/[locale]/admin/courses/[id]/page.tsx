'use client'

import { useCan } from '@/lib/auth/use-can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import {
  adminCourse,
  type AdminCourse,
  adminCoupons,
  updateAdminCoupon,
  adminOrders,
  adminReviews,
  enrollments,
  hideReview,
  reassignAdmin,
  showReview,
} from '@/lib/api/endpoints/admin'
import {
  courseHistory,
  searchTeachers,
  unpublishCourse,
  type StudioCourse,
} from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Label, StatusBadge, Tag } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField, TextField } from '@/components/ui/form'
import { Link } from '@/i18n/navigation'
import { DataTable, Pager } from '@/components/ui/table'
import { Tabs } from '@/components/ui/tabs'
import { QueryView } from '@/components/ui/query-view'
import { CouponTable } from '@/features/studio/coupon-form'
import { PriceForm } from '@/features/studio/price-form'
import { PublicDetails, type PublicDetailsDraft } from '@/features/admin/public-details'
import { AuditList } from '@/features/studio/audit-list'

/** W3-06: course detail with Public details / Team / Students / Orders / Pricing and coupons / Reviews / History; change admin; unpublish. */
export default function AdminCoursePage() {
  const t = useTranslations('admin.course')
  const { can, canOpen } = useCan()
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const [reassign, setReassign] = useState(false)
  const [next, setNext] = useState('')
  const [search, setSearch] = useState('')
  const [unpub, setUnpub] = useState(false)
  const draft = useState<PublicDetailsDraft>(null)
  const q = useQuery({ queryKey: ['admin', 'course', id], queryFn: () => adminCourse(id) })
  const found = useQuery({
    queryKey: ['admin', 'teacherSearch', search],
    queryFn: () => searchTeachers(search),
    enabled: reassign,
    placeholderData: keepPreviousData,
  })
  /**
   * After a price, an unpublish or a new course admin. Each raises the version by one, or by none if it was
   * done already. So one step from the typed details to the answer is this change alone, and they move along;
   * more steps hold a change of somebody else, and saving them stays refused.
   */
  const changed = (x: StudioCourse) => {
    draft[1]((d) =>
      d?.id === x.id && x.lockVersion === d.lockVersion + 1
        ? { ...d, lockVersion: x.lockVersion }
        : d,
    )
    qc.setQueryData<AdminCourse>(['admin', 'course', id], (old) => old && { ...old, ...x })
    return qc.invalidateQueries({ queryKey: ['admin', 'course', id] })
  }
  return (
    <QueryView query={q}>
      {(course) => {
        const setsPrice = can('admin.courses.setPrice') && !course.deletedAt
        const team = (course.teachers ?? []).filter((x) => x.status === 'ACTIVE')
        return (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <h1 className="text-2xl sm:text-3xl">{course.title}</h1>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge status={course.deletedAt ? 'DELETED' : course.status} />
                  <span>{Number(course.price) ? f.money(course.price) : c('free')}</span>
                  <span className="text-muted">
                    · {t('adminIs', { name: course.courseAdmin.fullName })}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink size="sm" icon="eye" href={`/courses/${course.slug}`}>
                  {t('view')}
                </ButtonLink>
                {canOpen(`/studio/courses/${course.id}`) && (
                  <ButtonLink size="sm" href={`/studio/courses/${course.id}`}>
                    {t('studio')}
                  </ButtonLink>
                )}
                {can('admin.courses.changeAdmin') && (
                  <Button size="sm" onClick={() => setReassign(true)}>
                    {t('changeAdmin')}
                  </Button>
                )}
                {course.status === 'PUBLISHED' && can('admin.courses.unpublish') && (
                  <Button size="sm" variant="danger" onClick={() => setUnpub(true)}>
                    {t('unpublish')}
                  </Button>
                )}
              </div>
            </div>
            <Tabs
              label={course.title}
              tabs={[
                ...(can('admin.courses.editPublic') && !course.deletedAt
                  ? [
                      {
                        id: 'public',
                        label: t('publicDetails'),
                        content: () => (
                          <PublicDetails
                            course={course}
                            draft={draft}
                            onSaved={(x) => {
                              qc.setQueryData(['admin', 'course', id], x)
                              qc.invalidateQueries({ queryKey: ['admin', 'courses'] })
                              qc.invalidateQueries({ queryKey: ['admin', 'subjects'] })
                            }}
                          />
                        ),
                      },
                    ]
                  : []),
                {
                  id: 'team',
                  label: t('team'),
                  content: () => (
                    <DataTable
                      rows={team}
                      rowKey={(x) => x.userId}
                      columns={[
                        { key: 'n', header: t('teacher'), cell: (x) => x.fullName },
                        { key: 'e', header: t('email'), cell: (x) => x.email },
                        {
                          key: 'r',
                          header: t('role'),
                          cell: (x) =>
                            x.isCourseAdmin ? (
                              <Tag color="bg-yellow">★ {t('admin')}</Tag>
                            ) : (
                              t('teacherRole')
                            ),
                        },
                      ]}
                    />
                  ),
                },
                ...(can('admin.enrollments.view')
                  ? [
                      {
                        id: 'students',
                        label: t('students'),
                        content: () => <Students courseId={id} />,
                      },
                    ]
                  : []),
                ...(can('admin.orders.view')
                  ? [{ id: 'orders', label: t('orders'), content: () => <Orders courseId={id} /> }]
                  : []),
                ...(setsPrice || can('admin.coupons.view')
                  ? [
                      {
                        id: 'pricing',
                        label: t('pricing'),
                        content: () => (
                          <div className="flex flex-col gap-4">
                            {setsPrice && <PriceForm course={course} canEdit onSaved={changed} />}
                            {can('admin.coupons.view') && <Coupons courseId={id} />}
                          </div>
                        ),
                      },
                    ]
                  : []),
                ...(can('admin.reviews.view')
                  ? [
                      {
                        id: 'reviews',
                        label: t('reviews'),
                        content: () => <Reviews courseId={id} />,
                      },
                    ]
                  : []),
                { id: 'history', label: t('history'), content: () => <History courseId={id} /> },
              ]}
            />
            <ConfirmDialog
              open={reassign}
              reason
              onClose={() => (setReassign(false), setNext(''), setSearch(''))}
              title={t('changeAdmin')}
              body={t('changeAdminBody')}
              onConfirm={async (reason) => {
                if (!next) throw new Error('pick a teacher')
                changed(await reassignAdmin(id, next, reason))
              }}
            >
              <TextField
                type="search"
                label={t('searchTeacher')}
                value={search}
                onChange={(e) => (setSearch(e.target.value), setNext(''))}
              />
              <SelectField
                label={t('newAdmin')}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                options={[
                  ['', '—'],
                  ...(found.data ?? [])
                    .filter((x) => x.id !== course.courseAdmin.id)
                    .map((x) => [x.id, `${x.fullName} (${x.email})`] as const),
                ]}
                hint={t('newAdminHint')}
              />
            </ConfirmDialog>
            <ConfirmDialog
              open={unpub}
              danger
              reason
              onClose={() => setUnpub(false)}
              title={t('unpublish')}
              body={t('unpublishBody')}
              onConfirm={async (reason) => changed(await unpublishCourse(id, reason))}
            />
          </>
        )
      }}
    </QueryView>
  )
}

function Students({ courseId }: { courseId: string }) {
  const t = useTranslations('admin.course')
  const f = useFormat()
  const q = useQuery({
    queryKey: ['admin', 'enrollments', { courseId }],
    queryFn: () => enrollments({ courseId, pageSize: 100 }),
  })
  return (
    <QueryView query={q}>
      {(p) => (
        <DataTable
          rows={p.items}
          rowKey={(e) => e.id}
          href={(e) => `/admin/users/${e.user.id}`}
          columns={[
            {
              key: 'n',
              header: t('student'),
              cell: (e) => (
                <Link href={`/admin/users/${e.user.id}`} className="font-semibold hover:text-cta">
                  {e.user.fullName}
                </Link>
              ),
            },
            { key: 'm', header: t('email'), cell: (e) => e.user.email },
            { key: 's', header: t('status'), cell: (e) => <StatusBadge status={e.status} /> },
            { key: 'src', header: t('source'), cell: (e) => <StatusBadge status={e.source} /> },
            { key: 'd', header: t('since'), cell: (e) => f.date(e.grantedAt) },
          ]}
        />
      )}
    </QueryView>
  )
}

function Orders({ courseId }: { courseId: string }) {
  const t = useTranslations('admin.course')
  const f = useFormat()
  const q = useQuery({
    queryKey: ['admin', 'orders', { courseId }],
    queryFn: () => adminOrders({ courseId, pageSize: 50 }),
  })
  return (
    <QueryView query={q}>
      {(p) => (
        <DataTable
          rows={p.items}
          rowKey={(o) => o.id}
          href={(o) => `/admin/orders/${o.id}`}
          columns={[
            {
              key: 'n',
              header: t('order'),
              cell: (o) => (
                <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-cta">
                  {o.orderNo}
                </Link>
              ),
            },
            { key: 'u', header: t('student'), cell: (o) => o.user.fullName },
            { key: 'a', header: t('amount'), numeric: true, cell: (o) => f.money(o.totalAmount) },
            { key: 's', header: t('status'), cell: (o) => <StatusBadge status={o.status} /> },
            { key: 'd', header: t('since'), cell: (o) => f.date(o.createdAt) },
          ]}
        />
      )}
    </QueryView>
  )
}

function Coupons({ courseId }: { courseId: string }) {
  const c = useTranslations('common')
  const { can } = useCan()
  const q = useQuery({
    queryKey: ['admin', 'coupons', { courseId }],
    queryFn: () => adminCoupons({ courseId, pageSize: 100 }),
  })
  const t = useTranslations('admin.course')
  const qc = useQueryClient()
  return (
    <div className="flex flex-col gap-2">
      <QueryView query={q}>
        {(p) => (
          <CouponTable
            coupons={p.items}
            onToggle={
              can('admin.coupons.update')
                ? (x) =>
                    updateAdminCoupon(x.id, { isActive: !x.isActive }).then(() => {
                      toast.success(c('actionDone'))
                      return qc.invalidateQueries({ queryKey: ['admin', 'coupons'] })
                    })
                : undefined
            }
          />
        )}
      </QueryView>
      <p className="text-xs text-muted">{t('couponsNote')}</p>
    </div>
  )
}

function Reviews({ courseId }: { courseId: string }) {
  const c = useTranslations('common')
  const { can } = useCan()
  const t = useTranslations('admin.course')
  const f = useFormat()
  const qc = useQueryClient()
  const [hide, setHide] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['admin', 'reviews', courseId],
    queryFn: () => adminReviews({ courseId, pageSize: 100 }),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'reviews', courseId] })
  return (
    <QueryView query={q}>
      {(p) => (
        <>
          {p.items.length ? (
            p.items.map((r) => (
              <Card key={r.id} className={r.status === 'HIDDEN' ? 'opacity-70' : ''}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm">
                    <b>
                      {'★'.repeat(r.rating)}
                      {'☆'.repeat(5 - r.rating)}
                    </b>{' '}
                    · {r.author.fullName} · {f.date(r.createdAt)}
                  </span>
                  <span className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    {r.status === 'VISIBLE'
                      ? can('admin.reviews.hide') && (
                          <Button size="sm" onClick={() => setHide(r.id)}>
                            {t('hide')}
                          </Button>
                        )
                      : can('admin.reviews.show') && (
                          <Button
                            size="sm"
                            onClick={() =>
                              showReview(r.id).then(
                                () => (toast.success(c('actionDone')), refresh()),
                              )
                            }
                          >
                            {t('show')}
                          </Button>
                        )}
                  </span>
                </div>
                {r.body && <p className="text-sm">{r.body}</p>}
                {r.hiddenReason && <Label>{t('hiddenBecause', { reason: r.hiddenReason })}</Label>}
              </Card>
            ))
          ) : (
            <p className="text-sm text-muted">{t('noReviews')}</p>
          )}
          <ConfirmDialog
            open={!!hide}
            reason
            onClose={() => setHide(null)}
            title={t('hideTitle')}
            body={t('hideBody')}
            onConfirm={async (reason) => (await hideReview(hide!, reason), refresh())}
          />
        </>
      )}
    </QueryView>
  )
}

function History({ courseId }: { courseId: string }) {
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['admin', 'courseHistory', courseId, page],
    queryFn: () => courseHistory(courseId, { page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  return (
    <QueryView query={q}>
      {(p) => (
        <>
          <AuditList rows={p.items} />
          <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
        </>
      )}
    </QueryView>
  )
}
