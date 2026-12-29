'use client'

import { Can } from '@/components/auth/can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import {
  adminCourses,
  adminOrders,
  enrollments,
  resetUserPassword,
  setUserStatus,
  user,
  userHistory,
} from '@/lib/api/endpoints/admin'
import { useSession } from '@/lib/auth/session'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Avatar, Banner, Card, Label, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { DataTable, Pager } from '@/components/ui/table'
import { Tabs } from '@/components/ui/tabs'
import { QueryView } from '@/components/ui/query-view'
import { GrantAccessDialog } from '@/features/admin/grant-access'
import { AuditList } from '@/features/studio/audit-list'

type Action = 'suspend' | 'reactivate' | 'deactivate'

/** W3-03: header + tabs Overview / Courses / Orders / Sign-ins / History; guarded actions with a reason. */
export default function UserPage() {
  const t = useTranslations('admin.user')
  const c = useTranslations('common')
  const tGrant = useTranslations('admin.enrollments')
  const f = useFormat()
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const me = useSession().user
  const [granting, setGranting] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const [temp, setTemp] = useState<string | null>(null)
  const [resetMode, setResetMode] = useState<'email' | 'temp' | null>(null)
  const q = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => user(id) })
  return (
    <QueryView query={q}>
      {(u) => (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={u.fullName} url={u.avatarUrl} size={64} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h1 className="text-2xl sm:text-3xl">{u.fullName}</h1>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>{u.email}</span>
                <StatusBadge status={u.role} />
                <StatusBadge status={u.status} />
              </div>
            </div>
            {/* Hierarchy: only the Super Admin acts on Admins; nobody acts on a Super Admin (as the API). */}
            {(u.role !== 'PLATFORM_ADMIN' || (me?.isSuperAdmin && !u.isSuperAdmin)) && (
              <div className="flex flex-wrap gap-2">
                {u.role === 'STUDENT' && u.status === 'ACTIVE' && (
                  <Can perm="admin.enrollments.grant">
                    <Button size="sm" onClick={() => setGranting(true)}>
                      {tGrant('grant')}
                    </Button>
                  </Can>
                )}
                {u.status === 'ACTIVE' && u.id !== me?.id && (
                  <Can perm="admin.users.suspend">
                    <Button size="sm" onClick={() => setAction('suspend')}>
                      {t('suspend')}
                    </Button>
                  </Can>
                )}
                {u.status !== 'ACTIVE' && (
                  <Can perm="admin.users.reactivate">
                    <Button size="sm" onClick={() => setAction('reactivate')}>
                      {t('reactivate')}
                    </Button>
                  </Can>
                )}
                {u.status !== 'DEACTIVATED' && u.id !== me?.id && (
                  <Can perm="admin.users.deactivate">
                    <Button size="sm" variant="danger" onClick={() => setAction('deactivate')}>
                      {t('deactivate')}
                    </Button>
                  </Can>
                )}
                <Can perm="admin.users.resetPassword">
                  <Button size="sm" onClick={() => setResetMode('email')}>
                    {t('resetEmail')}
                  </Button>
                </Can>
                {u.role !== 'STUDENT' && (
                  <Can perm="admin.users.resetPassword">
                    <Button size="sm" onClick={() => setResetMode('temp')}>
                      {t('resetTemp')}
                    </Button>
                  </Can>
                )}
              </div>
            )}
          </div>
          {u.statusReason && (
            <Banner tone="warning">{t('statusReason', { reason: u.statusReason })}</Banner>
          )}
          {u.lockedUntil && Date.parse(u.lockedUntil) > 0 && (
            <Banner tone="info">{t('locked', { until: f.dateTime(u.lockedUntil) })}</Banner>
          )}
          <Tabs
            label={u.fullName}
            tabs={[
              {
                id: 'overview',
                label: t('overview'),
                content: () => (
                  <Card>
                    {[
                      [t('joined'), f.dateTime(u.createdAt)],
                      [t('lastLogin'), u.lastLoginAt ? f.dateTime(u.lastLoginAt) : c('none')],
                      [t('verified'), u.emailVerifiedAt ? f.dateTime(u.emailVerifiedAt) : c('no')],
                      [t('language'), c(`languageName.${u.preferredLocale}`)],
                      [t('mustChange'), u.mustChangePassword ? c('yes') : c('no')],
                      [t('headline'), u.headline ?? c('none')],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between gap-3 border-b border-hairline pb-2 text-sm"
                      >
                        <Label>{k}</Label>
                        <span className="text-right">{v}</span>
                      </div>
                    ))}
                  </Card>
                ),
              },
              {
                id: 'courses',
                label: t('courses'),
                content: () => <UserCourses id={id} teaching={u.courseRoles} />,
              },
              { id: 'orders', label: t('orders'), content: () => <UserOrders email={u.email} /> },
              {
                id: 'signins',
                label: t('signIns'),
                content: () => (
                  <DataTable
                    rows={u.recentSignIns}
                    rowKey={(e) => `${e.createdAt}-${e.eventType}`}
                    columns={[
                      { key: 'w', header: t('when'), cell: (e) => f.dateTime(e.createdAt) },
                      { key: 'e', header: t('event'), cell: (e) => e.eventType },
                      {
                        key: 'o',
                        header: t('result'),
                        cell: (e) => <StatusBadge status={e.success ? 'OK' : 'FAILED'} />,
                      },
                      { key: 'r', header: t('reason'), cell: (e) => e.failureReason ?? c('none') },
                      { key: 'ip', header: 'IP', cell: (e) => e.ip ?? c('none') },
                    ]}
                  />
                ),
              },
              { id: 'history', label: t('history'), content: () => <UserHistory id={id} /> },
            ]}
          />
          <GrantAccessDialog open={granting} onClose={() => setGranting(false)} student={u} />
          <ConfirmDialog
            open={!!action}
            danger={action !== 'reactivate'}
            reason
            onClose={() => setAction(null)}
            title={action ? t(`${action}Title`, { name: u.fullName }) : ''}
            body={action ? t(`${action}Body`) : ''}
            onConfirm={async (reason) =>
              qc.setQueryData(['admin', 'user', id], await setUserStatus(id, action!, reason))
            }
          />
          <ConfirmDialog
            open={!!resetMode}
            onClose={() => setResetMode(null)}
            title={resetMode === 'temp' ? t('resetTemp') : t('resetEmail')}
            body={resetMode === 'temp' ? t('resetTempBody') : t('resetEmailBody')}
            onConfirm={async () => {
              const r = await resetUserPassword(id, resetMode!)
              if (r?.tempPassword) setTemp(r.tempPassword)
            }}
          />
          <Dialog
            open={!!temp}
            onClose={() => setTemp(null)}
            title={t('tempTitle')}
            actions={
              <Button variant="primary" onClick={() => setTemp(null)}>
                {c('close')}
              </Button>
            }
          >
            <p className="text-sm">{t('tempBody')}</p>
            <code className="rule bg-yellow px-3 py-2 font-mono text-lg">{temp}</code>
          </Dialog>
        </>
      )}
    </QueryView>
  )
}

function UserCourses({
  id,
  teaching,
}: {
  id: string
  teaching: { courseId: string; role: string }[]
}) {
  const t = useTranslations('admin.user')
  const f = useFormat()
  const q = useQuery({
    queryKey: ['admin', 'enrollments', { userId: id }],
    queryFn: () => enrollments({ userId: id, pageSize: 100 }),
  })
  // shortcut: titles from the first 100 courses (launch has a handful); page through when the catalog grows.
  const all = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
    enabled: teaching.length > 0,
  })
  const title = (cid: string) => all.data?.items.find((x) => x.id === cid)?.title ?? '…'
  return (
    <div className="flex flex-col gap-4">
      {teaching.length > 0 && (
        <p className="text-sm">
          {t('teaches', { n: teaching.length })}{' '}
          {teaching.map((r) => (
            <Link
              key={r.courseId}
              href={`/admin/courses/${r.courseId}`}
              className="mr-2 text-link underline"
            >
              {r.role === 'COURSE_ADMIN' ? '★ ' : ''}
              {title(r.courseId)}
            </Link>
          ))}
        </p>
      )}
      <QueryView query={q}>
        {(p) => (
          <DataTable
            rows={p.items}
            rowKey={(e) => e.id}
            columns={[
              {
                key: 'c',
                header: t('course'),
                cell: (e) => (
                  <Link href={`/admin/courses/${e.course.id}`} className="hover:underline">
                    {e.course.title}
                  </Link>
                ),
              },
              { key: 's', header: t('status'), cell: (e) => <StatusBadge status={e.status} /> },
              { key: 'src', header: t('source'), cell: (e) => <StatusBadge status={e.source} /> },
              { key: 'd', header: t('since'), cell: (e) => f.date(e.grantedAt) },
            ]}
          />
        )}
      </QueryView>
    </div>
  )
}

function UserOrders({ email }: { email: string }) {
  const t = useTranslations('admin.user')
  const f = useFormat()
  const q = useQuery({
    queryKey: ['admin', 'orders', { q: email }],
    queryFn: () => adminOrders({ q: email, pageSize: 50 }),
  })
  return (
    <QueryView query={q}>
      {(p) => (
        <DataTable
          rows={p.items}
          rowKey={(o) => o.id}
          href={(o) => `/admin/orders/${o.id}`}
          columns={[
            { key: 'n', header: t('order'), cell: (o) => <b>{o.orderNo}</b> },
            { key: 'c', header: t('course'), cell: (o) => o.courseTitle },
            { key: 'a', header: t('amount'), numeric: true, cell: (o) => f.money(o.totalAmount) },
            { key: 's', header: t('status'), cell: (o) => <StatusBadge status={o.status} /> },
            { key: 'd', header: t('since'), cell: (o) => f.date(o.createdAt) },
          ]}
        />
      )}
    </QueryView>
  )
}

function UserHistory({ id }: { id: string }) {
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['admin', 'userHistory', id, page],
    queryFn: () => userHistory(id, { page, pageSize: 20 }),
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
