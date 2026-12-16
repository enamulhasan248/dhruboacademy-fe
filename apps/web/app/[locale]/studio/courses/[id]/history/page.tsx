'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { courseHistory, courseTeachers } from '@/lib/api/endpoints/studio'
import { SelectField, TextField } from '@/components/ui/form'
import { Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { CourseAdminOnly } from '@/features/studio/admin-only'
import { AuditList } from '@/features/studio/audit-list'
import { useWorkspace } from '@/features/studio/use-workspace'

const TABLES = [
  'courses',
  'content_nodes',
  'content_revisions',
  'course_teachers',
  'coupons',
  'quizzes',
  'quiz_questions',
  'media_assets',
  'enrollments',
  'orders',
  'course_reviews',
]

/** W2-17: course change history (CA-04), filter by person, kind and date. */
export default function HistoryPage() {
  return (
    <CourseAdminOnly>
      <History />
    </CourseAdminOnly>
  )
}

function History() {
  const t = useTranslations('studio.history')
  const c = useTranslations('common')
  const a = useTranslations('audit.tables')
  const { id } = useWorkspace()
  const [page, setPage] = useState(1)
  const [actor, setActor] = useState('')
  const [table, setTable] = useState('')
  const [from, setFrom] = useState('')
  const team = useQuery({ queryKey: ['studio', 'team', id], queryFn: () => courseTeachers(id) })
  const q = useQuery({
    queryKey: ['studio', 'history', id, { page, actor, table, from }],
    queryFn: () =>
      courseHistory(id, {
        page,
        pageSize: 20,
        actor: actor || undefined,
        table: table || undefined,
        from: from ? new Date(`${from}T00:00:00+06:00`).toISOString() : undefined,
      }),
    placeholderData: keepPreviousData,
  })
  const reset = (fn: (v: string) => void) => (v: string) => (fn(v), setPage(1))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          wrap="w-48"
          label={t('person')}
          value={actor}
          onChange={(e) => reset(setActor)(e.target.value)}
          options={[
            ['', c('all')],
            ...(team.data ?? []).map((m) => [m.userId, m.fullName] as const),
          ]}
        />
        <SelectField
          wrap="w-52"
          label={t('kind')}
          value={table}
          onChange={(e) => reset(setTable)(e.target.value)}
          options={[
            ['', c('all')],
            ...TABLES.map((x) => [x, a.has(x as 'courses') ? a(x as 'courses') : x] as const),
          ]}
        />
        <TextField
          wrap="w-44"
          type="date"
          label={t('from')}
          value={from}
          onChange={(e) => reset(setFrom)(e.target.value)}
        />
      </div>
      <QueryView query={q}>
        {(p) => (
          <>
            <AuditList rows={p.items} />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </div>
  )
}
