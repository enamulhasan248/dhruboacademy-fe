'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { courseStudents } from '@/lib/api/endpoints/studio'
import { useFormat } from '@/lib/format/use-format'
import { Avatar, Kpi, ProgressBar } from '@/components/ui/display'
import { TextField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-18: names only (Brief Q20), progress, completion. */
export default function StudentsPage() {
  const t = useTranslations('studio.students')
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useWorkspace()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const data = useQuery({
    queryKey: ['studio', 'students', id, page],
    queryFn: () => courseStudents(id, page),
  })
  return (
    <QueryView query={data}>
      {(d) => {
        const avg = d.items.length
          ? d.items.reduce((s, x) => s + x.progressPercent, 0) / d.items.length
          : 0
        const rows = d.items.filter((x) => x.studentName.toLowerCase().includes(q.toLowerCase()))
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-4">
              <Kpi label={t('enrolled')} value={f.number(d.summary.students)} />
              <Kpi label={t('avgProgress')} value={f.percent(avg)} />
              <Kpi label={t('finished')} value={f.number(d.summary.completed)} />
            </div>
            <TextField
              wrap="max-w-sm"
              type="search"
              label={t('search')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <DataTable
              rows={rows}
              rowKey={(x) => `${x.studentName}-${x.enrolledAt}`}
              empty={<p className="text-sm text-muted">{t('none')}</p>}
              columns={[
                {
                  key: 'name',
                  header: t('student'),
                  cell: (x) => (
                    <span className="flex items-center gap-2">
                      <Avatar name={x.studentName} size={30} />
                      {x.studentName}
                    </span>
                  ),
                },
                { key: 'enrolled', header: t('enrolledOn'), cell: (x) => f.date(x.enrolledAt) },
                {
                  key: 'progress',
                  header: t('progress'),
                  cell: (x) => (
                    <div className="w-40">
                      <ProgressBar
                        percent={x.progressPercent}
                        label={`${x.lessonsDone}/${x.lessonsTotal}`}
                      />
                    </div>
                  ),
                },
                {
                  key: 'last',
                  header: t('lastActivity'),
                  cell: (x) => (x.lastAccessedAt ? f.date(x.lastAccessedAt) : c('none')),
                },
                {
                  key: 'done',
                  header: t('finishedOn'),
                  cell: (x) => (x.completedAt ? f.date(x.completedAt) : c('none')),
                },
              ]}
            />
            <Pager page={d.page} pageSize={d.pageSize} total={d.total} onPage={setPage} />
          </div>
        )
      }}
    </QueryView>
  )
}
