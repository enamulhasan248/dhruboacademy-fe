'use client'

import { canOpen } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { users } from '@/lib/api/endpoints/admin'
import type { UserRole } from '@/lib/api/types'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { ButtonLink } from '@/components/ui/button'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { Segmented, SelectField, TextField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-02: students / teachers / admins; search by email or name; status filter. */
export default function UsersPage() {
  const { user } = useSession()
  const t = useTranslations('admin.users')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const [role, setRole] = useState<UserRole>('STUDENT')
  const [q, setQ] = useState(useSearchParams().get('q') ?? '')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: ['admin', 'users', { role, q, status, page }],
    queryFn: () =>
      users({
        role: q ? undefined : role,
        q: q || undefined,
        status: status || undefined,
        page,
        pageSize: 20,
      }),
    placeholderData: keepPreviousData,
  })
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => (fn(v), setPage(1))
  return (
    <>
      <PageHeader
        title={t('title')}
        actions={
          <ButtonLink
            variant="primary"
            icon="plus"
            hidden={!canOpen(user, '/admin/teachers/new')}
            href="/admin/teachers/new"
          >
            {t('createTeacher')}
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <Segmented
          label={t('role')}
          value={role}
          onChange={reset(setRole)}
          options={[
            ['STUDENT', t('students')],
            ['TEACHER', t('teachers')],
            ['PLATFORM_ADMIN', t('admins')],
          ]}
        />
        <TextField
          wrap="flex-[1_1_220px]"
          type="search"
          label={t('search')}
          value={q}
          onChange={(e) => reset(setQ)(e.target.value)}
          hint={q ? t('allRoles') : undefined}
        />
        <SelectField
          wrap="w-40"
          label={t('status')}
          value={status}
          onChange={(e) => reset(setStatus)(e.target.value)}
          options={[
            ['', c('all')],
            ...(['ACTIVE', 'SUSPENDED', 'DEACTIVATED'] as const).map((x) => [x, s(x)] as const),
          ]}
        />
      </div>
      <QueryView query={list}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(u) => u.id}
              href={(u) => `/admin/users/${u.id}`}
              columns={[
                {
                  key: 'name',
                  header: t('name'),
                  cell: (u) => (
                    <Link href={`/admin/users/${u.id}`} className="font-bold hover:underline">
                      {u.fullName}
                    </Link>
                  ),
                },
                { key: 'email', header: t('email'), cell: (u) => u.email },
                { key: 'role', header: t('role'), cell: (u) => <StatusBadge status={u.role} /> },
                {
                  key: 'status',
                  header: t('status'),
                  cell: (u) => <StatusBadge status={u.status} />,
                },
                {
                  key: 'verified',
                  header: t('verified'),
                  cell: (u) => (u.emailVerifiedAt ? c('yes') : c('no')),
                },
                {
                  key: 'last',
                  header: t('lastLogin'),
                  cell: (u) => (u.lastLoginAt ? f.dateTime(u.lastLoginAt) : c('none')),
                },
                { key: 'joined', header: t('joined'), cell: (u) => f.date(u.createdAt) },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </>
  )
}
