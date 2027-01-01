'use client'

import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useState } from 'react'
import { adminCourse, adminCourses, setShare, shares } from '@/lib/api/endpoints/admin'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Button } from '@/components/ui/button'
import { Banner, Card, PageHeader, StatusBadge } from '@/components/ui/display'
import { SelectField, TextField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-14: teacher share per course with history; a new rate closes the previous one; total ≤ 100 % (DB). */
export default function RevenueSharesPage() {
  const t = useTranslations('admin.shares')
  const c = useTranslations('common')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [courseId, setCourseId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [percent, setPercent] = useState('')
  const courses = useQuery({
    queryKey: ['admin', 'courses', 'titles'],
    queryFn: () => adminCourses({ pageSize: 100 }),
  })
  const team = useQuery({
    queryKey: ['admin', 'course', courseId],
    queryFn: () => adminCourse(courseId),
    enabled: !!courseId,
  })
  const list = useQuery({
    queryKey: ['admin', 'shares', courseId],
    queryFn: () => shares(courseId || undefined),
  })
  const m = useMutation({
    mutationFn: () => setShare({ courseId, teacherId, sharePercent: Number(percent) }),
    onSuccess: () => (
      setPercent(''),
      toast.success(t('saved')),
      qc.invalidateQueries({ queryKey: ['admin', 'shares'] })
    ),
  })
  const currentTotal = (list.data ?? [])
    .filter((s) => s.current && s.courseId === courseId && s.teacherId !== teacherId)
    .reduce((a, s) => a + Number(s.sharePercent), 0)
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <SelectField
        wrap="w-72"
        label={t('course')}
        value={courseId}
        onChange={(e) => (setCourseId(e.target.value), setTeacherId(''))}
        options={[
          ['', c('all')],
          ...(courses.data?.items ?? []).map((x) => [x.id, x.title] as const),
        ]}
      />
      <QueryView query={list}>
        {(rows) => (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={<p className="text-sm text-muted">{t('none')}</p>}
            columns={[
              { key: 'c', header: t('course'), cell: (r) => r.courseTitle },
              { key: 't', header: t('teacher'), cell: (r) => r.teacherName },
              {
                key: 'p',
                header: t('share'),
                numeric: true,
                cell: (r) => `${Number(r.sharePercent)}%`,
              },
              { key: 'f', header: t('from'), cell: (r) => f.date(r.effectiveFrom) },
              {
                key: 'to',
                header: t('to'),
                cell: (r) => (r.effectiveTo ? f.date(r.effectiveTo) : c('none')),
              },
              { key: 's', header: '', cell: (r) => r.current && <StatusBadge status="ACTIVE" /> },
            ]}
          />
        )}
      </QueryView>
      {courseId && (
        <Can perm="admin.shares.create">
          <Card as="section">
            <h2 className="text-base">{t('setTitle')}</h2>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                m.mutate()
              }}
            >
              <SelectField
                wrap="w-60"
                label={t('teacher')}
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                required
                options={[
                  ['', '—'],
                  ...(team.data?.teachers ?? [])
                    .filter((x) => x.status === 'ACTIVE')
                    .map((x) => [x.userId, x.fullName] as const),
                ]}
              />
              <TextField
                wrap="w-36"
                type="number"
                min={0}
                max={100}
                step="0.01"
                label={t('share')}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" pending={m.isPending}>
                {t('save')}
              </Button>
            </form>
            <p className="text-xs text-muted">{t('totalNote', { n: currentTotal })}</p>
            {m.isError && <Banner tone="error">{errorMessage(m.error)}</Banner>}
          </Card>
        </Can>
      )}
    </>
  )
}
