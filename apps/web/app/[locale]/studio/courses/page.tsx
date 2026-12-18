'use client'

import { canOpen } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { myStudioCourses } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader, StatusBadge } from '@/components/ui/display'
import { SelectField, TextField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { PageBody } from '@/components/kit/sections'

/** W2-03: my courses with status, my role, students, last edited; search + filters. */
export default function StudioCoursesPage() {
  const { user } = useSession()
  const t = useTranslations('studio')
  const c = useTranslations('common')
  const s = useTranslations('status')
  const f = useFormat()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [role, setRole] = useState('')
  const courses = useQuery({ queryKey: ['studio', 'courses'], queryFn: myStudioCourses })
  return (
    <PageBody>
      <PageHeader
        title={t('myCourses')}
        actions={
          <ButtonLink
            variant="primary"
            icon="plus"
            hidden={!canOpen(user, '/studio/courses/new')}
            href="/studio/courses/new"
          >
            {t('createCourse')}
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          wrap="flex-[1_1_220px]"
          type="search"
          label={c('search')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <SelectField
          wrap="w-40"
          label={t('status')}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            ['', c('all')],
            ...(['DRAFT', 'PUBLISHED', 'UNPUBLISHED'] as const).map((x) => [x, s(x)] as const),
          ]}
        />
        <SelectField
          wrap="w-44"
          label={t('myRole')}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          options={[
            ['', c('all')],
            ['COURSE_ADMIN', s('COURSE_ADMIN')],
            ['TEACHER', s('TEACHER')],
          ]}
        />
      </div>
      <QueryView query={courses}>
        {(list) => {
          const rows = list.filter(
            (x) =>
              (!q || x.title.toLowerCase().includes(q.toLowerCase())) &&
              (!status || x.status === status) &&
              (!role || x.myRole === role),
          )
          return (
            <DataTable
              rows={rows}
              rowKey={(x) => x.id}
              href={(x) => `/studio/courses/${x.id}`}
              empty={
                <EmptyState
                  title={list.length ? t('noMatch') : t('firstTitle')}
                  action={
                    list.length ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => (setQ(''), setStatus(''), setRole(''))}
                      >
                        {c('clearFilters')}
                      </Button>
                    ) : (
                      <ButtonLink
                        variant="primary"
                        hidden={!canOpen(user, '/studio/courses/new')}
                        href="/studio/courses/new"
                      >
                        {t('firstAction')}
                      </ButtonLink>
                    )
                  }
                />
              }
              columns={[
                {
                  key: 'title',
                  header: t('course'),
                  cell: (x) => (
                    <Link href={`/studio/courses/${x.id}`} className="font-bold hover:underline">
                      {x.title}
                    </Link>
                  ),
                },
                {
                  key: 'lang',
                  header: t('language'),
                  cell: (x) => c(`languageName.${x.language}`),
                },
                {
                  key: 'status',
                  header: t('status'),
                  cell: (x) => <StatusBadge status={x.status} />,
                },
                {
                  key: 'role',
                  header: t('myRole'),
                  cell: (x) => (x.myRole ? s(x.myRole) : c('none')),
                },
                {
                  key: 'students',
                  header: t('studentsCol'),
                  numeric: true,
                  cell: (x) => f.number(x.students ?? 0),
                },
                { key: 'edited', header: t('lastEdited'), cell: (x) => f.date(x.updatedAt) },
              ]}
            />
          )
        }}
      </QueryView>
    </PageBody>
  )
}
