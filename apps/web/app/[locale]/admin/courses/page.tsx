'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { adminCourses } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { Checkbox, SelectField, TextField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-05: every course with status, admin, students; deleted courses on request. */
export default function AdminCoursesPage() {
  const t = useTranslations('admin.courses')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [deleted, setDeleted] = useState(false)
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: ['admin', 'courses', { q, status, deleted, page }],
    queryFn: () =>
      adminCourses({
        q: q || undefined,
        status: status || undefined,
        deleted: deleted || undefined,
        page,
        pageSize: 20,
      }),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          wrap="flex-[1_1_220px]"
          type="search"
          label={c('search')}
          value={q}
          onChange={(e) => (setQ(e.target.value), setPage(1))}
        />
        <SelectField
          wrap="w-40"
          label={t('status')}
          value={status}
          onChange={(e) => (setStatus(e.target.value), setPage(1))}
          options={[
            ['', c('all')],
            ...(['DRAFT', 'PUBLISHED', 'UNPUBLISHED'] as const).map((x) => [x, s(x)] as const),
          ]}
        />
        <Checkbox
          label={t('deletedOnly')}
          checked={deleted}
          onChange={(e) => (setDeleted(e.target.checked), setPage(1))}
        />
      </div>
      <QueryView query={list}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(x) => x.id}
              href={(x) => `/admin/courses/${x.id}`}
              columns={[
                {
                  key: 't',
                  header: t('course'),
                  cell: (x) => (
                    <Link href={`/admin/courses/${x.id}`} className="font-bold hover:underline">
                      {x.title}
                    </Link>
                  ),
                },
                {
                  key: 's',
                  header: t('status'),
                  cell: (x) => <StatusBadge status={x.deletedAt ? 'DELETED' : x.status} />,
                },
                { key: 'a', header: t('admin'), cell: (x) => x.courseAdmin.fullName },
                {
                  key: 'p',
                  header: t('price'),
                  numeric: true,
                  cell: (x) => (Number(x.price) ? f.money(x.price) : c('free')),
                },
                {
                  key: 'n',
                  header: t('students'),
                  numeric: true,
                  cell: (x) => f.number(x.students ?? 0),
                },
                { key: 'u', header: t('updated'), cell: (x) => f.date(x.updatedAt) },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </>
  )
}
