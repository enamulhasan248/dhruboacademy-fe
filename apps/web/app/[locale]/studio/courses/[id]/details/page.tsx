'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { publicImage, updateCourse, type StudioCourse } from '@/lib/api/endpoints/studio'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { Locale, RichText } from '@/lib/api/types'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { Segmented, TextField } from '@/components/ui/form'
import { RichEditor } from '@/components/kit/rich-editor'
import { Thumb } from '@/components/kit/course-bits'
import { MediaUpload } from '@/features/studio/media-upload'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-06: title, subtitle, overview, thumbnail, language, slug (old link keeps redirecting). */
export default function DetailsPage() {
  const { course } = useWorkspace()
  return <Details key={course!.lockVersion} course={course!} />
}

function Details({ course }: { course: StudioCourse }) {
  const t = useTranslations('studio.details')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [title, setTitle] = useState(course.title)
  const [subtitle, setSubtitle] = useState(course.subtitle ?? '')
  const [slug, setSlug] = useState(course.slug)
  const [language, setLanguage] = useState<Locale>(course.language)
  const [overview, setOverview] = useState<RichText | null>(course.overview)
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
              ...(language !== course.language && { language }),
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
      <TextField
        label={t('title')}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
        maxLength={255}
      />
      <TextField
        label={t('subtitle')}
        value={subtitle}
        onChange={(e) => setSubtitle(e.target.value)}
        maxLength={500}
      />
      <RichEditor label={t('overview')} value={overview} onChange={setOverview} />
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-bold">{t('thumbnail')}</span>
        <div className="flex flex-wrap items-start gap-4">
          <div className="w-40 rule">
            <Thumb
              course={{ ...course, thumbnailUrl: publicImage(course.thumbnailMediaId) }}
              height={90}
              showLanguage={false}
            />
          </div>
          <div className="min-w-64 flex-1">
            <MediaUpload
              compact
              courseId={course.id}
              kind="IMAGE"
              onDone={(a) => save.mutate({ thumbnailMediaId: a.id })}
            />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">{t('language')}</span>
          <Segmented
            label={t('language')}
            value={language}
            onChange={setLanguage}
            options={[
              ['en', 'English'],
              ['bn', 'বাংলা'],
            ]}
          />
          <span className="text-xs text-muted">{t('languageHint')}</span>
        </div>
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
        !(isApiError(save.error) && save.error.code === 'SLUG_TAKEN') && (
          <Banner tone="error">{errorMessage(save.error)}</Banner>
        )}
      <div>
        <Button type="submit" variant="primary" pending={save.isPending}>
          {t('save')}
        </Button>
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
    </form>
  )
}
