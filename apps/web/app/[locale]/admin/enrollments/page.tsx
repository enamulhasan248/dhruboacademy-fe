'use client'

import { Can } from '@/components/auth/can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import {
  adminCourses,
  enrollments,
  revokeAccess,
  type EnrollmentRow,
} from '@/lib/api/endpoints/admin'
import { useCan } from '@/lib/auth/use-can'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { GrantAccessDialog } from '@/features/admin/grant-access'

/** W3-08: enrollments; Grant (reason) and Revoke (reason). */
export default function EnrollmentsPage() {
  const t = useTranslations('admin.enrollments')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const qc = useQueryClient()
  const { can, canOpen } = useCan()
  const seesCourses = can('admin.courses.view')
  const [courseId, setCourseId] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [grant, setGrant] = useState(false)
  const [revoke, setRevoke] = useState<EnrollmentRow | null>(null)
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
    enabled: seesCourses,
  })
  const list = useQuery({
    queryKey: ['admin', 'enrollments', { courseId, status, page }],
    queryFn: () =>
      enrollments({
        courseId: courseId || undefined,
        status: status || undefined,
        page,
        pageSize: 20,
      }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'enrollments'] })
  const courseOptions = (courses.data?.items ?? []).map((x) => [x.id, x.title] as const)
  return (
    <>
      <PageHeader
        title={t('title')}
        actions={
          <Can perm="admin.enrollments.grant">
            <Button variant="primary" icon="plus" onClick={() => setGrant(true)}>
              {t('grant')}
            </Button>
          </Can>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        {seesCourses && (
          <SelectField
            wrap="w-64"
            label={t('course')}
            value={courseId}
            onChange={(e) => (setCourseId(e.target.value), setPage(1))}
            options={[['', c('all')], ...courseOptions]}
          />
        )}
        <SelectField
          wrap="w-40"
          label={t('status')}
          value={status}
          onChange={(e) => (setStatus(e.target.value), setPage(1))}
          options={[
            ['', c('all')],
            ['ACTIVE', s('ACTIVE')],
            ['REVOKED', s('REVOKED')],
          ]}
        />
      </div>
      <QueryView query={list}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(e) => e.id}
              columns={[
                {
                  key: 'u',
                  header: t('student'),
                  cell: (e) =>
                    canOpen('/admin/users') ? (
                      <Link
                        href={`/admin/users/${e.user.id}`}
                        className="font-bold hover:underline"
                      >
                        {e.user.fullName}
                      </Link>
                    ) : (
                      <span className="font-bold">{e.user.fullName}</span>
                    ),
                },
                { key: 'c', header: t('course'), cell: (e) => e.course.title },
                { key: 's', header: t('status'), cell: (e) => <StatusBadge status={e.status} /> },
                { key: 'src', header: t('source'), cell: (e) => <StatusBadge status={e.source} /> },
                { key: 'd', header: t('since'), cell: (e) => f.date(e.grantedAt) },
                {
                  key: 'r',
                  header: t('reason'),
                  cell: (e) => e.revokeReason ?? e.grantReason ?? c('none'),
                },
                {
                  key: 'a',
                  header: '',
                  cell: (e) =>
                    e.status === 'ACTIVE' && (
                      <Can perm="admin.enrollments.revoke">
                        <Button size="sm" variant="ghost" onClick={() => setRevoke(e)}>
                          {t('revoke')}
                        </Button>
                      </Can>
                    ),
                },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
      <GrantAccessDialog open={grant} onClose={() => setGrant(false)} />
      <ConfirmDialog
        open={!!revoke}
        danger
        reason
        onClose={() => setRevoke(null)}
        title={t('revokeTitle', {
          name: revoke?.user.fullName ?? '',
          course: revoke?.course.title ?? '',
        })}
        body={t('revokeBody')}
        confirmLabel={t('revoke')}
        onConfirm={async (reason) => (await revokeAccess(revoke!.id, reason), refresh())}
      />
    </>
  )
}
