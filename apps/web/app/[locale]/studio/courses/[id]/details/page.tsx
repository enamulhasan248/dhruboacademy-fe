'use client'

import { Can } from '@/components/auth/can'
import { useCan } from '@/lib/auth/use-can'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { publicImage, updateCourse, type StudioCourse } from '@/lib/api/endpoints/studio'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { RichText } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { RichEditor } from '@/components/kit/rich-editor'
import { Thumb } from '@/components/kit/course-bits'
import { HashtagInput } from '@/features/studio/hashtag-input'
import { SubjectSelect, useSubjects } from '@/features/studio/subject-select'
import { ThumbnailUpload } from '@/features/studio/thumbnail-upload'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-06: title, subtitle, overview, subject, hashtags, 16:9 thumbnail, slug (old link keeps redirecting). */
export default function DetailsPage() {
  const { course } = useWorkspace()
  return <Details key={course!.lockVersion} course={course!} />
}

function Details({ course }: { course: StudioCourse }) {
  const t = useTranslations('studio.details')
  // Without the edit permission the details are shown read-only.
  const { can } = useCan()
  const canEdit = can('studio.courses.update')
  const c = useTranslations('common')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [title, setTitle] = useState(course.title)
  const [subtitle, setSubtitle] = useState(course.subtitle ?? '')
  const [slug, setSlug] = useState(course.slug)
  const [overview, setOverview] = useState<RichText | null>(course.overview)
  const [subjectId, setSubjectId] = useState(course.subjectId)
  const { subjectOf } = useSubjects()
  const [hashtags, setHashtags] = useState<string[]>(course.hashtags ?? [])
  const save = useMutation({
    mutationFn: (extra: { thumbnailMediaId?: string } = {}) =>
      updateCourse(course.id, {
        lockVersion: course.lockVersion,
        ...(extra.thumbnailMediaId
          ? extra
          : {
              title: title.trim(),
              subtitle: subtitle.trim(),
              overview: overview ?? undefined,
              ...(slug !== course.slug && { slug }),
              subjectId,
              hashtags,
            }),
      }),
    onSuccess: (c) => {
      qc.setQueryData(['studio', 'course', course.id], c)
      qc.invalidateQueries({ queryKey: ['studio', 'courses'] })
      toast.success(t('saved'))
    },
  })
  const stale = isApiError(save.error) && save.error.code === 'STALE_WRITE'
  const f = fieldErrors(save.error)
  return (
    <form
      className="flex max-w-[820px] flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate({})
      }}
    >
      {!canEdit && <Banner tone="info">{c('readOnly')}</Banner>}
      <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-4">
        <TextField
          label={t('title')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={255}
          error={f.title === 'TAKEN' ? t('titleTaken') : null}
        />
        <TextField
          label={t('subtitle')}
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          maxLength={500}
        />
        <RichEditor
          label={t('overview')}
          value={overview}
          onChange={setOverview}
          readOnly={!canEdit}
        />
        <SubjectSelect
          current={course.subjectId}
          value={subjectId}
          onChange={setSubjectId}
          refused={!!f.subjectId}
        />
        <HashtagInput value={hashtags} onChange={setHashtags} />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold">{t('thumbnail')}</span>
          <div className="flex flex-wrap items-start gap-4">
            <div className="w-56 rule">
              <Thumb
                course={{
                  id: course.id,
                  subject: subjectOf(subjectId),
                  thumbnailUrl: publicImage(course.thumbnailMediaId),
                }}
              />
            </div>
            <div className="min-w-64 flex-1">
              <Can perm="studio.media.upload">
                <ThumbnailUpload
                  courseId={course.id}
                  onDone={(a) => save.mutate({ thumbnailMediaId: a.id })}
                />
              </Can>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={t('slug')}
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
            hint={t('slugHint')}
            error={
              isApiError(save.error) && save.error.code === 'SLUG_TAKEN'
                ? errorMessage(save.error)
                : f.slug && t('slugInvalid')
            }
          />
        </div>
        {save.isError &&
          !stale &&
          !f.slug &&
          !f.subjectId &&
          f.title !== 'TAKEN' &&
          !(isApiError(save.error) && save.error.code === 'SLUG_TAKEN') && (
            <Banner tone="error">{errorMessage(save.error)}</Banner>
          )}
        <div>
          <Can perm="studio.courses.update">
            <Button type="submit" variant="primary" pending={save.isPending}>
              {t('save')}
            </Button>
          </Can>
        </div>
        <Dialog
          open={stale}
          onClose={() => save.reset()}
          title={t('staleTitle')}
          actions={
            <Button variant="primary" onClick={() => location.reload()}>
              {t('reload')}
            </Button>
          }
        >
          <p className="text-sm">{t('staleBody')}</p>
        </Dialog>
      </fieldset>
    </form>
  )
}
