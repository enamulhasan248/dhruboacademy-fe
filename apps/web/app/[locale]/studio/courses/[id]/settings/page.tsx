'use client'

import { Can } from '@/components/auth/can'
import { useCan } from '@/lib/auth/use-can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  courseStudents,
  deleteCourse,
  publishCourse,
  unpublishCourse,
} from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { CourseAdminOnly } from '@/features/studio/admin-only'
import { Checklist, usePublishChecklist } from '@/features/studio/checklist'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-16: publish checklist, unpublish (students keep access), delete (type the name; blocked while students have access). */
export default function SettingsPage() {
  return (
    <CourseAdminOnly>
      <Settings />
    </CourseAdminOnly>
  )
}

function Settings() {
  const t = useTranslations('studio.settings')
  const { can } = useCan()
  const errorMessage = useErrorMessage()
  const { id, course } = useWorkspace()
  const qc = useQueryClient()
  const router = useRouter()
  const check = usePublishChecklist(course!)
  const [unpub, setUnpub] = useState(false)
  const [name, setName] = useState('')
  const [del, setDel] = useState(false)
  const done = () => qc.invalidateQueries({ queryKey: ['studio'] })
  const publish = useMutation({
    mutationFn: () => publishCourse(id),
    onSuccess: () => (toast.success(t('publishedToast')), done()),
  })
  const enrolled = useQuery({
    queryKey: ['studio', 'students', id, 1],
    queryFn: () => courseStudents(id, 1),
  })
  const students = enrolled.data?.summary.students ?? 0
  return (
    <div className="flex max-w-[820px] flex-col gap-4">
      <Card as="section">
        <h2 className="text-lg sm:text-[20px]">{t('publishTitle')}</h2>
        <Checklist items={check.items} />
        {publish.isError && <Banner tone="error">{errorMessage(publish.error)}</Banner>}
        {course!.status === 'PUBLISHED' ? (
          <p className="text-sm">{t('isLive')}</p>
        ) : (
          <div>
            <Can perm="studio.courses.publish">
              <Button
                variant="primary"
                disabled={!check.ready}
                pending={publish.isPending}
                onClick={() => publish.mutate()}
              >
                {t('publish')}
              </Button>
            </Can>
          </div>
        )}
      </Card>
      {course!.status === 'PUBLISHED' && can('studio.courses.unpublish') && (
        <Card as="section">
          <h2 className="text-lg sm:text-[20px]">{t('unpublishTitle')}</h2>
          <p className="text-sm">{t('unpublishBody')}</p>
          <div>
            <Button onClick={() => setUnpub(true)}>{t('unpublish')}</Button>
          </div>
        </Card>
      )}
      <Can perm="studio.courses.delete">
        <section className="flex flex-col gap-3 border-2 border-error bg-red p-5">
          <h2 className="text-lg text-error sm:text-[20px]">{t('deleteTitle')}</h2>
          {students > 0 ? (
            <p className="text-sm">{t('deleteBlocked', { n: students })}</p>
          ) : (
            <>
              <p className="text-sm">{t('deleteBody')}</p>
              <TextField
                label={t('typeName', { title: course!.title })}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </>
          )}
          <div>
            <Button
              variant="danger"
              disabled={!enrolled.data || students > 0 || name.trim() !== course!.title}
              onClick={() => setDel(true)}
            >
              {t('delete')}
            </Button>
          </div>
        </section>
      </Can>
      <ConfirmDialog
        open={unpub}
        reason
        onClose={() => setUnpub(false)}
        title={t('unpublishConfirm')}
        body={t('unpublishBody')}
        confirmLabel={t('unpublish')}
        onConfirm={async (reason) => {
          await unpublishCourse(id, reason)
          await done()
        }}
      />
      <ConfirmDialog
        open={del}
        danger
        reason
        onClose={() => setDel(false)}
        title={t('deleteConfirm', { title: course!.title })}
        confirmLabel={t('delete')}
        onConfirm={async (reason) => {
          await deleteCourse(id, reason)
          await done()
          router.replace('/studio/courses')
        }}
      />
    </div>
  )
}
