'use client'

import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  addTeacher,
  courseTeachers,
  removeTeacher,
  searchTeachers,
  type CourseTeacher,
} from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Avatar, Tag } from '@/components/ui/display'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { CourseAdminOnly } from '@/features/studio/admin-only'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-14: add / remove teachers; the course admin can't be removed (reassignment is a platform-admin action). */
export default function TeamPage() {
  return (
    <CourseAdminOnly>
      <Team />
    </CourseAdminOnly>
  )
}

function Team() {
  const t = useTranslations('studio.team')
  const s = useTranslations('status')
  const errorMessage = useErrorMessage()
  const { id } = useWorkspace()
  const qc = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [remove, setRemove] = useState<CourseTeacher | null>(null)
  const team = useQuery({ queryKey: ['studio', 'team', id], queryFn: () => courseTeachers(id) })
  const found = useQuery({
    queryKey: ['studio', 'teacherSearch', q],
    queryFn: () => searchTeachers(q),
    enabled: adding && q.trim().length >= 2,
  })
  const set = (rows: CourseTeacher[]) => qc.setQueryData(['studio', 'team', id], rows)
  const add = useMutation({
    mutationFn: (userId: string) => addTeacher(id, userId),
    onSuccess: (r) => (set(r), setAdding(false), setQ(''), toast.success(t('added'))),
    onError: (e) => toast.error(errorMessage(e)),
  })
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg sm:text-[20px]">{t('title')}</h2>
        <Can perm="studio.team.add">
          <Button size="sm" variant="primary" icon="plus" onClick={() => setAdding(true)}>
            {t('add')}
          </Button>
        </Can>
      </div>
      <QueryView query={team}>
        {(rows) => (
          <DataTable
            rows={rows.filter((r) => r.status === 'ACTIVE')}
            rowKey={(r) => r.userId}
            columns={[
              {
                key: 'name',
                header: t('teacher'),
                cell: (r) => (
                  <span className="flex items-center gap-2">
                    <Avatar name={r.fullName} size={32} />
                    {r.fullName}
                  </span>
                ),
              },
              { key: 'email', header: t('email'), cell: (r) => r.email },
              {
                key: 'role',
                header: t('role'),
                cell: (r) =>
                  r.isCourseAdmin ? <Tag color="bg-yellow">{s('COURSE_ADMIN')}</Tag> : s('TEACHER'),
              },
              {
                key: 'act',
                header: '',
                cell: (r) =>
                  !r.isCourseAdmin && (
                    <Can perm="studio.team.remove">
                      <Button size="sm" variant="ghost" onClick={() => setRemove(r)}>
                        {t('remove')}
                      </Button>
                    </Can>
                  ),
              },
            ]}
          />
        )}
      </QueryView>
      <p className="text-[12px] text-muted">{t('adminNote')}</p>
      <Dialog open={adding} onClose={() => (setAdding(false), setQ(''))} title={t('add')}>
        <p className="text-sm">{t('addBody')}</p>
        <TextField
          autoFocus
          type="search"
          label={t('search')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="flex max-h-64 flex-col overflow-y-auto">
          {found.data
            ?.filter((x) => !team.data?.some((m) => m.userId === x.id && m.status === 'ACTIVE'))
            .map((x) => (
              <li
                key={x.id}
                className="flex items-center justify-between gap-2 border-b border-hairline py-2 text-sm"
              >
                <span>
                  <b>{x.fullName}</b> <span className="text-muted">{x.email}</span>
                </span>
                <Button
                  size="sm"
                  pending={add.isPending && add.variables === x.id}
                  onClick={() => add.mutate(x.id)}
                >
                  {t('addThis')}
                </Button>
              </li>
            ))}
          {found.data?.length === 0 && <li className="text-sm text-muted">{t('noMatch')}</li>}
        </ul>
      </Dialog>
      <ConfirmDialog
        open={!!remove}
        danger
        onClose={() => setRemove(null)}
        title={t('removeTitle', { name: remove?.fullName ?? '' })}
        body={t('removeBody')}
        confirmLabel={t('remove')}
        onConfirm={async () => set(await removeTeacher(id, remove!.userId))}
      />
    </div>
  )
}
